import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WALKTHROUGH, buildWalkthrough, DISCOVERY, HELP_API, FAQS, COMPANY, CONVERSATION } from '../components/poppy/support-demo.mjs';
const step = id => WALKTHROUGH.find(item => item.id === id);
const exchanges = WALKTHROUGH.flatMap(item => item.exchanges);
const posts = exchanges.filter(item => item.request.method === 'POST');
const reads = exchanges.filter(item => item.request.method === 'GET' && item.request.url.includes('/events?'));

test('discovery offers the actual FAQ API and conversation endpoint used later', () => {
  assert.equal(step('faqs').exchanges[0].request.url, DISCOVERY.apis[0].url);
  assert.equal(step('faqs').exchanges[1].request.url, COMPANY + Object.keys(HELP_API.paths)[0]);
  assert.equal(posts[0].request.url, DISCOVERY.agent.protocols[0].endpoint);
  assert.equal(HELP_API.paths['/help/faqs'].get.operationId, 'readDeliveryFAQs');
  assert.deepEqual(HELP_API.paths['/help/faqs'].get.security, []);
  assert.ok(FAQS.faqs.some(faq => faq.answer.includes('cannot issue refunds')));
  assert.ok(!('faqs' in DISCOVERY));
});

test('public FAQs do not need customer permission; account access follows consent', () => {
  assert.equal(step('faqs').exchanges[1].request.headers.Authorization, undefined);
  for (const id of ['request', 'discovery', 'faqs', 'introduce', 'consent']) assert.deepEqual(step(id).scopes, []);
  const challenge = step('introduce').exchanges[1].response.body.events.find(e => e.type === 'authorization');
  assert.equal(challenge.error, 'insufficient_scope');
  assert.equal(challenge.scope, 'orders:read support:write');
  assert.deepEqual(step('details').scopes, ['orders:read', 'support:write']);
  assert.ok(step('details').exchanges[1].request.headers.Authorization);
  assert.equal(posts[0].request.headers.Authorization, undefined);
  assert.ok(step('introduce').messages.some(message => message.kind === 'private' && message.text.includes('sign-in link')));
});

test('the personal agent identifies itself and never labels its prose as human-authored', () => {
  for (const { request } of posts.filter(item => item.request.body.message)) {
    assert.equal(request.body.message.author.type, 'agent');
    assert.ok(request.headers['Poppy-Session']);
    assert.equal(request.body.message.role, undefined);
  }
  assert.match(posts[0].request.body.message.text, /Nicolas’s personal agent/);
  assert.match(step('review').exchanges[0].request.body.message.text, /Nicolas’s personal agent/);
});

test('photo availability is unknown until the user supplies the answer', () => {
  assert.equal(step('request').localPayload.photo_available, null);
  assert.ok(step('details').messages.some(m => m.kind === 'private' && m.text.includes('Did you take a photo')));
  assert.ok(!step('details').messages.some(m => m.text.includes('did not take a photo')));
  const answer = step('waiting').messages.find(m => m.kind === 'you' && m.text.includes('cleared it up'));
  assert.ok(answer);
  assert.match(step('waiting').exchanges[0].request.body.message.text, /did not take a photo/);
});

test('an empty poll keeps the cursor and pending handoff without reporting a refund', () => {
  const [send, handoff, empty] = step('waiting').exchanges;
  assert.ok(send.request.url.endsWith('/messages'));
  assert.deepEqual(empty.response.body.events, []);
  assert.equal(empty.response.body.cursor, handoff.response.body.cursor);
  assert.equal(empty.response.body.handoff, 'pending');
  assert.equal(empty.response.body.responder, 'agent');
  assert.equal(empty.response.body.working, false);
  assert.equal(step('waiting').outcome, null);
});

test('human handoff has explicit state and human messages carry no AI-only sequencing fields', () => {
  const response = step('human').exchanges[0].response.body;
  assert.equal(response.handoff, 'none');
  assert.equal(response.responder, 'human');
  assert.ok(response.events.some(e => e.type === 'state' && e.responder === 'human' && !e.closed));
  const humanMessages = reads.flatMap(read => read.response.body.events).filter(e => e.message?.author.type === 'human');
  assert.ok(humanMessages.length >= 3);
  for (const { message } of humanMessages) {
    assert.equal(message.role, 'company');
    assert.equal(message.as_of_request, undefined);
    assert.equal(message.as_of_cursor, undefined);
  }
});

test('only the final step reports an issued refund, without claiming bank settlement', () => {
  for (const item of WALKTHROUGH.slice(0, -1)) assert.equal(item.outcome, null);
  const final = step('refund');
  assert.deepEqual(final.outcome, { status: 'issued', amount: '18.90', currency: 'GBP' });
  const result = final.exchanges[0].response.body.events.find(e => e.message?.data?.refund_id);
  assert.equal(result.message.data.status, 'issued');
  assert.equal(result.message.data.destination, 'original_payment_method');
  assert.match(final.messages.at(-1).text, /should arrive in 3–5 business days/);
  assert.equal(final.closed, true);
  assert.deepEqual(final.scopes, step('details').scopes);
  assert.equal(final.exchanges[0].response.body.working, false);
});

test('events are incremental and complete, and every request uses the same conversation', () => {
  const ids = posts.map(item => item.request.body.id);
  assert.equal(new Set(ids).size, ids.length);
  const seen = new Set();
  for (const { response } of reads) {
    assert.equal(response.body.conversation_id, 'cnv_pho');
    for (const field of ['events', 'cursor', 'has_more', 'working', 'handoff', 'responder', 'closed']) assert.ok(field in response.body);
    for (const event of response.body.events) {
      assert.ok(!seen.has(event.id));
      seen.add(event.id);
      if (event.type === 'state') for (const field of ['handoff', 'responder', 'closed']) assert.ok(field in event);
    }
  }
  assert.equal(posts.filter(item => item.response.status === 201).length, 1);
  for (const { response } of posts) assert.equal(response.body.conversation_id, 'cnv_pho');
});

test('steps are independent snapshots so revisiting discovery does not reveal later outcomes', () => {
  const fresh = buildWalkthrough();
  fresh.at(-1).messages[0].text = 'changed';
  fresh.at(-1).scopes.push('extra');
  assert.notEqual(fresh[0].messages[0].text, 'changed');
  assert.deepEqual(fresh[0].scopes, []);
  assert.notEqual(WALKTHROUGH.at(-1).messages[0].text, 'changed');
  assert.equal(new Set(fresh.map(item => item.id)).size, fresh.length);
});

test('four conversation scenes preserve consent, user input, handoff and outcome boundaries', () => {
  assert.deepEqual(CONVERSATION.map(scene => scene.id), ['connect', 'question', 'review', 'result']);
  assert.deepEqual(CONVERSATION[0].scopes, []);
  assert.ok(CONVERSATION[1].scopes.includes('orders:read'));
  assert.ok(CONVERSATION[1].messages.some(message => message.kind === 'private'));
  assert.ok(CONVERSATION[2].messages.some(message => message.kind === 'human'));
  for (const scene of CONVERSATION.slice(0, -1)) assert.equal(scene.outcome, null);
  assert.equal(CONVERSATION.at(-1).outcome.status, 'issued');
  assert.equal(CONVERSATION.at(-1).closed, true);
  for (const scene of CONVERSATION) assert.ok(scene.exchanges[scene.featuredExchange]);
  const expected = WALKTHROUGH.at(-1).messages.slice(1);
  assert.deepEqual(CONVERSATION.flatMap(scene => scene.messages), expected);
});

test('the article’s Markdown discovery example matches the demo and uses only example hosts', () => {
  const article = readFileSync(new URL('../docs/blog/personal-agent-protocol.md', import.meta.url), 'utf8');
  const discovery = article.match(/```json\n([\s\S]*?)\n```/)[1];
  assert.deepEqual(JSON.parse(discovery), DISCOVERY);
  const urls = [COMPANY, ...DISCOVERY.apis.map(api => api.url), ...DISCOVERY.agent.protocols.map(agent => agent.endpoint)];
  for (const url of urls) assert.ok(new URL(url).hostname.endsWith('.example'));
  assert.equal(DISCOVERY.apis.length, 2);
});

test('only account consent and the missing photo require the customer to act', () => {
  assert.deepEqual(CONVERSATION.filter(scene => scene.actor === 'human').map(scene => scene.id), ['connect', 'question']);
  assert.equal(CONVERSATION.find(scene => scene.id === 'review').actor, 'agent');
  assert.equal(CONVERSATION.at(-1).actor, 'done');
});
