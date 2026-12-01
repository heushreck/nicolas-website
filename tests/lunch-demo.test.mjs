import test from 'node:test';
import assert from 'node:assert/strict';
import { createLunchDemo, startDemo, grantAccess, decline, changePrice, expireOffer, revokeAccess, approve } from '../components/poppy/lunch-demo.mjs';

const last = state => state.exchanges.at(-1);
function offer() {
  const state = createLunchDemo();
  startDemo(state);
  grantAccess(state);
  return state;
}

test('public menu needs no account token and performs no order', () => {
  const state = createLunchDemo();
  state.task = 'menu';
  startDemo(state);
  assert.equal(state.phase, 'menu');
  assert.equal(state.orderCount, 0);
  assert.ok(state.exchanges.every(e => !e.request.headers.Authorization));
  assert.deepEqual(state.exchanges[0].request.headers, {});
  assert.ok(last(state).request.headers['Poppy-Session']);
});

test('a budget below menu prices stops before asking for account access', () => {
  const state = createLunchDemo();
  state.budget = 1200;
  startDemo(state);
  assert.equal(state.phase, 'over-budget');
  assert.ok(state.exchanges.every(e => e.request.method === 'GET'));
  assert.equal(state.orderCount, 0);
});

test('account consent and exact order approval are separate gates', () => {
  const state = createLunchDemo();
  startDemo(state);
  assert.equal(last(state).response.status, 401);
  approve(state);
  assert.equal(state.orderCount, 0);
  grantAccess(state);
  assert.equal(last(state).response.status, 403);
  assert.equal(last(state).response.body.error, 'approval_required');
  assert.equal(state.orderCount, 0);
  approve(state);
  assert.equal(state.phase, 'done');
  assert.equal(state.orderCount, 1);
  assert.equal(state.receipt.total.amount, '12.50');
  assert.match(last(state).request.headers['Poppy-Approval'], /revision="rev_1"/);
});

test('changed price refuses the old approval and requires the new revision', () => {
  const state = offer();
  changePrice(state);
  assert.equal(state.offered.terms.total.amount, '12.50');
  approve(state);
  assert.equal(state.orderCount, 0);
  assert.equal(last(state).response.status, 403);
  assert.equal(state.offered.terms.total.amount, '14.50');
  assert.equal(state.offered.revision, 'rev_2');
  assert.match(last(state).request.headers['Poppy-Approval'], /revision="rev_1"/);
  approve(state);
  assert.equal(state.orderCount, 1);
  assert.equal(state.receipt.total.amount, '14.50');
});

test('expired offer cannot execute until renewed terms are approved', () => {
  const state = offer();
  expireOffer(state);
  approve(state);
  assert.equal(state.orderCount, 0);
  assert.equal(state.offered.revision, 'rev_1_renewed');
  assert.ok(Date.parse(state.offered.expires_at) > state.now);
  approve(state);
  assert.equal(state.orderCount, 1);
});

test('revoked access cannot be replaced by an approval', () => {
  const state = offer();
  revokeAccess(state);
  approve(state);
  assert.equal(state.phase, 'revoked');
  assert.equal(last(state).response.status, 401);
  assert.equal(state.orderCount, 0);
});

test('retries and repeated approve clicks do not duplicate an order', () => {
  const state = offer();
  approve(state);
  const receipt = structuredClone(state.receipt);
  approve(state);
  approve(state, true);
  approve(state, true);
  assert.equal(state.orderCount, 1);
  assert.deepEqual(last(state).response.body, receipt);
  assert.match(last(state).request.headers['Poppy-Approval'], /revision="rev_1"/);
});

test('account authorization is checked before returning an already performed order', () => {
  const state = offer();
  approve(state);
  revokeAccess(state);
  approve(state, true);
  assert.equal(last(state).response.status, 401);
  assert.equal(state.orderCount, 1);
});

test('declining either consent or an offer never creates an order', () => {
  for (const connect of [false, true]) {
    const state = createLunchDemo();
    startDemo(state);
    if (connect) grantAccess(state);
    decline(state);
    approve(state);
    assert.equal(state.phase, 'declined');
    assert.equal(state.orderCount, 0);
  }
});

test('a question uses the conversation protocol without ordering or account access', () => {
  const state = createLunchDemo();
  state.task = 'question';
  startDemo(state);
  const sent = state.exchanges.find(e => e.request.method === 'POST');
  assert.equal(sent.request.body.message.author.type, 'agent');
  assert.equal(sent.response.status, 201);
  assert.equal(last(state).response.body.events[0].message.role, 'company');
  assert.equal(state.phase, 'answer');
  assert.equal(state.orderCount, 0);
  assert.deepEqual(state.scopes, []);
});
