import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupportDemo, SCENARIOS, startDemo, grantAccess, declineAccess, advance, answerQuestion, waitForSupport, joinHuman, recapForHuman, confirmCredit, noHumanAvailable } from '../components/poppy/support-demo.mjs';

const reads = state => state.exchanges.filter(item => item.request.method === 'GET' && item.request.url.includes('/events?'));
const posts = state => state.exchanges.filter(item => item.request.method === 'POST');
function connected(task = 'late', existing = false) {
  const state = createSupportDemo(task, existing);
  startDemo(state);
  if (!existing) grantAccess(state);
  return state;
}
function waiting(complete = true) {
  const state = connected();
  advance(state);
  advance(state);
  answerQuestion(state, complete);
  return state;
}

test('account details wait for consent, then the same conversation continues', () => {
  const state = createSupportDemo();
  startDemo(state);
  const conversation = state.conversationId;
  assert.equal(state.phase, 'consent');
  assert.deepEqual(state.scopes, []);
  assert.equal(posts(state)[0].response.status, 201);
  assert.deepEqual(posts(state)[0].response.body, { conversation_id: conversation });
  const auth = reads(state).at(-1).response.body.events.find(e => e.type === 'authorization');
  assert.equal(auth.error, 'insufficient_scope');
  assert.equal(auth.scope, SCENARIOS.late.scopes.join(' '));
  advance(state);
  assert.equal(state.phase, 'consent');
  grantAccess(state);
  assert.equal(state.conversationId, conversation);
  assert.equal(posts(state).filter(e => e.request.url.endsWith('/poppy/conversations')).length, 1);
  assert.ok(posts(state).at(-1).request.headers.Authorization);
  assert.equal(state.phase, 'conversation');
});

test('declining access never advances into account support', () => {
  const state = createSupportDemo();
  startDemo(state);
  declineAccess(state);
  grantAccess(state);
  advance(state);
  assert.equal(state.phase, 'declined');
  assert.deepEqual(state.scopes, []);
  assert.equal(state.outcome, null);
  assert.equal(posts(state).length, 1);
});

test('an existing appropriate grant skips consent for every scenario', () => {
  for (const task of Object.keys(SCENARIOS)) {
    const state = connected(task, true);
    assert.equal(state.phase, 'conversation');
    assert.deepEqual(state.scopes, SCENARIOS[task].scopes);
    assert.ok(posts(state)[0].request.headers.Authorization);
    assert.ok(!state.events.some(e => e.type === 'authorization'));
  }
});

test('the personal agent asks the user before answering an unknown fact', () => {
  const state = connected();
  advance(state);
  advance(state);
  assert.equal(state.phase, 'user-question');
  assert.equal(state.itemAnswer, null);
  assert.ok(!posts(state).some(e => /confirms all the items/.test(e.request.body.message?.text || '')));
  advance(state);
  assert.equal(state.phase, 'user-question');
  answerQuestion(state, true);
  assert.equal(state.phase, 'waiting');
  assert.match(posts(state).at(-1).request.body.message.text, /confirms all the items/);
  assert.equal(posts(state).at(-1).request.body.message.author.type, 'agent');
});

test('an uncertain user answer stays uncertain when briefing a human', () => {
  const state = waiting(false);
  waitForSupport(state);
  joinHuman(state);
  recapForHuman(state);
  const text = posts(state).at(-1).request.body.message.text;
  assert.match(text, /isn’t certain/);
  assert.doesNotMatch(text, /confirmed the order was complete/);
});

test('an empty poll preserves the cursor and pending handoff, without a result', () => {
  const state = waiting();
  const cursor = state.cursor;
  waitForSupport(state);
  const poll = reads(state).at(-1);
  assert.deepEqual(poll.response.body.events, []);
  assert.equal(poll.response.body.cursor, cursor);
  assert.match(poll.request.url, /\/events\?cursor=evt_\d+&wait=30$/);
  assert.equal(poll.response.body.working, false);
  assert.equal(poll.response.body.handoff, 'pending');
  assert.equal(poll.response.body.responder, 'agent');
  assert.equal(state.outcome, null);
});

test('human handoff changes state and message authorship in the existing conversation', () => {
  const state = waiting();
  const conversation = state.conversationId;
  waitForSupport(state);
  joinHuman(state);
  const reply = reads(state).at(-1).response.body;
  assert.equal(state.conversationId, conversation);
  assert.equal(reply.responder, 'human');
  assert.equal(reply.handoff, 'none');
  assert.ok(reply.events.some(e => e.type === 'state' && e.responder === 'human' && e.closed === false));
  assert.ok(reply.events.some(e => e.type === 'message' && e.message.author.type === 'human' && e.message.role === 'company'));
  recapForHuman(state);
  assert.equal(posts(state).at(-1).request.body.message.author.type, 'agent');
  assert.match(posts(state).at(-1).request.body.message.text, /Nicolas’s personal agent/);
  assert.equal(state.outcome, null);
});

test('credit is reported only after the human confirms it; closing retains the grant', () => {
  const state = waiting();
  confirmCredit(state);
  assert.equal(state.outcome, null);
  waitForSupport(state);
  joinHuman(state);
  recapForHuman(state);
  assert.equal(state.outcome, null);
  confirmCredit(state);
  assert.equal(state.outcome, 'credit');
  assert.equal(state.phase, 'done');
  assert.equal(state.closed, true);
  assert.deepEqual(state.scopes, SCENARIOS.late.scopes);
  const result = state.events.find(e => e.message?.data?.credit_id === 'CR-1042');
  assert.equal(result.message.author.type, 'human');
  assert.equal(result.message.data.status, 'applied');
  const count = state.events.length;
  confirmCredit(state);
  assert.equal(state.events.length, count);
});

test('a failed handoff is unresolved, never a fictional credit', () => {
  const state = waiting();
  noHumanAvailable(state);
  joinHuman(state);
  confirmCredit(state);
  assert.equal(state.phase, 'unresolved');
  assert.equal(state.responder, 'agent');
  assert.equal(state.handoff, 'none');
  assert.equal(state.outcome, null);
  assert.ok(!state.events.some(e => e.message?.data?.credit));
});

test('receipt and instruction tasks finish with automated support', () => {
  for (const task of ['receipt', 'instructions']) {
    const state = connected(task);
    advance(state);
    advance(state);
    assert.equal(state.phase, 'done');
    assert.equal(state.outcome, task);
    assert.equal(state.responder, 'agent');
    assert.equal(state.closed, true);
    assert.ok(!state.events.some(e => e.type === 'state' && e.handoff === 'pending'));
  }
});

test('conversation requests have unique IDs and complete, incremental event reads', () => {
  const state = waiting();
  waitForSupport(state);
  joinHuman(state);
  recapForHuman(state);
  confirmCredit(state);
  const ids = posts(state).map(e => e.request.body.id);
  assert.equal(new Set(ids).size, ids.length);
  const observed = [];
  for (const exchange of reads(state)) {
    for (const field of ['conversation_id', 'events', 'cursor', 'has_more', 'working', 'handoff', 'responder', 'closed']) assert.ok(field in exchange.response.body);
    observed.push(...exchange.response.body.events.map(e => e.id));
  }
  assert.equal(new Set(observed).size, observed.length);
  assert.deepEqual(observed, state.events.map(e => e.id));
  assert.equal(new Set(state.transcript.map(e => e.id)).size, state.transcript.length);
  assert.equal(reads(state)[0].response.body.responder, 'agent');
});
