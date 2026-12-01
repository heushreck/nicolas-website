// A deterministic teaching simulation. No HTTP, credentials, or model calls.
export const COMPANY = 'https://borough-delivery.example';
export const SPEC = 'https://personalagentprotocol.org/docs/1.0/spec';
export const SCENARIOS = {
  late: {
    label: 'Review a late delivery', title: 'Follow up on a delivery',
    prompt: 'Last night’s order arrived at 19:55, much later than the 19:10 estimate. Please ask Borough Delivery to review it. You can accept a goodwill credit; check with me if they need anything you don’t know.',
    scopes: ['orders:read', 'support:write'], order: 'BD-1042',
    facts: ['Order BD-1042 · 17 August', 'Delivery estimate: 19:10', 'Actual arrival: 19:55 (you told your agent)', 'Whether all items arrived: not yet known'],
    intro: 'I’m Nicolas’s personal agent. He would like a review of a late delivery and has authorized me to discuss a goodwill credit on his behalf.',
  },
  receipt: {
    label: 'Get a receipt', title: 'Get an order receipt',
    prompt: 'Please ask Borough Delivery for the itemized receipt for last night’s order. I need the VAT breakdown for my expenses.',
    scopes: ['orders:read'], order: 'BD-1042',
    facts: ['Order BD-1042 · 17 August', 'Order total: £24.80', 'Requested: itemized receipt with VAT'],
    intro: 'I’m Nicolas’s personal agent. He needs an itemized receipt with the VAT breakdown for his last order.',
  },
  instructions: {
    label: 'Update delivery instructions', title: 'Pass on a delivery note',
    prompt: 'For my current order, please ask Borough Delivery to have the courier ring the bell when they arrive. Don’t leave the bag outside.',
    scopes: ['orders:read', 'delivery:write'], order: 'BD-1043',
    facts: ['Current order: BD-1043', 'Ring the bell on arrival', 'Hand over the bag; don’t leave it outside'],
    intro: 'I’m Nicolas’s personal agent. He would like to update the delivery instructions on his current order.',
  },
};
const copy = value => JSON.parse(JSON.stringify(value));
export function createSupportDemo(task = 'late', connected = false) {
  return { task, connected, phase: 'idle', step: 0, scopes: [], messages: [], transcript: [], exchanges: [], selectedExchange: 0,
    conversationId: null, requestNumber: 0, eventNumber: 0, now: Date.parse('2026-08-18T09:00:00Z'), events: [], cursor: null,
    working: false, handoff: 'none', responder: 'agent', closed: false, itemAnswer: null, outcome: null, lastRequest: null };
}
export function scenarioFor(state) { return SCENARIOS[state.task]; }
export const DISCOVERY = {
  protocol_version: '1.0', organization: { name: 'Borough Delivery', domain: 'borough-delivery.example' },
  auth: { scopes: { 'orders:read': 'Read your order details and receipts', 'support:write': 'Discuss support cases on your behalf', 'delivery:write': 'Update delivery instructions' } },
  agent: { protocols: [{ type: 'poppy', endpoint: `${COMPANY}/poppy/conversations`, description: 'Talk to our support agent about orders, receipts, delivery instructions, and support cases.' }] },
};
function youSee(state, who, text) { state.messages.push({ who, text }); }
function trace(state, title, explanation, request, response, section = '8-conversations') {
  state.exchanges.push(copy({ title, explanation, request, response, section }));
  state.selectedExchange = state.exchanges.length - 1;
}
function request(state, method, path, body) {
  return { method, url: COMPANY + path, headers: {
    'Poppy-Version': '1.0', 'Poppy-Session': '<signed JWT bound to this HTTP method and URL>',
    ...(state.scopes.length ? { Authorization: 'Bearer <scoped demo access token>' } : {}),
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  }, ...(body ? { body } : {}) };
}
function record(state, type, fields) {
  const event = { id: `evt_${++state.eventNumber}`, type, created_at: new Date(state.now).toISOString(), ...fields };
  state.events.push(event);
  return event;
}
function changeState(state, changes) {
  if (!Object.entries(changes).some(([key, value]) => state[key] !== value)) return;
  Object.assign(state, changes);
  record(state, 'state', { handoff: state.handoff, responder: state.responder, closed: state.closed });
}
function companySays(state, text, data) {
  record(state, 'message', { message: { id: `company_${state.eventNumber + 1}`, role: 'company',
    author: state.responder === 'human' ? { type: 'human', id: 'rep_alex', name: 'Alex' } : { type: 'agent' },
    as_of_request: state.lastRequest, text, ...(data ? { data } : {}) } });
  state.working = false;
}
function send(state, text, start = false) {
  const id = `request_${++state.requestNumber}`;
  const body = { id, message: { author: { type: 'agent' }, text,
    ...(state.cursor ? { as_of_cursor: state.cursor } : {}),
    context: { locale: 'en-GB', time_zone: 'Europe/London', user_available: true } } };
  const path = start ? '/poppy/conversations' : `/poppy/conversations/${state.conversationId}/messages`;
  state.conversationId ||= 'cnv_support';
  state.lastRequest = id;
  state.working = true;
  record(state, 'message', { message: { ...body.message, id, role: 'user' } });
  trace(state, start ? 'Start the conversation' : 'Your agent replies',
    'The message is written by the personal agent, so author.type is agent. HTTP acceptance is not a completed support outcome.',
    request(state, 'POST', path, body), { status: start ? 201 : 202, body: { conversation_id: state.conversationId } }, '83-sending-messages');
}
function read(state, title, explanation, wait = 30) {
  const after = state.cursor ? state.events.findIndex(event => event.id === state.cursor) + 1 : 0;
  const events = state.events.slice(after);
  const query = `${state.cursor ? `cursor=${state.cursor}&` : ''}wait=${wait}`;
  const cursor = events.at(-1)?.id || state.cursor;
  const body = { conversation_id: state.conversationId, events, cursor, has_more: false, working: state.working,
    handoff: state.handoff, responder: state.responder, closed: state.closed };
  trace(state, title, explanation, request(state, 'GET', `/poppy/conversations/${state.conversationId}/events?${query}`), { status: 200, body }, '85-reading-events');
  for (const event of events) {
    if (event.type === 'message') state.transcript.push({ id: event.id, ...copy(event.message) });
    if (event.type === 'state') state.transcript.push({ id: event.id, notice: event.responder === 'human' && !event.closed ? 'Alex joined · human support' : event.handoff === 'pending' ? 'Waiting for a support colleague' : event.closed ? 'Conversation closed' : 'The automated support agent is handling the conversation' });
  }
  state.cursor = cursor;
}
function firstQuestion(state) {
  companySays(state, state.task === 'instructions' ? 'Which order should I update?' : 'Which order is this about?');
  read(state, 'Support asks a follow-up', 'Account access allows the support agent to discuss the order. The conversation keeps the same ID after sign-in.');
  state.phase = 'conversation';
}
export function startDemo(state) {
  if (state.phase !== 'idle') return;
  const scenario = scenarioFor(state);
  youSee(state, 'you', scenario.prompt);
  trace(state, 'Find the company agent', 'The company advertises a conversation endpoint. This demo uses that endpoint throughout; there is no separate refund or ordering API.',
    { method: 'GET', url: `${COMPANY}/.well-known/poppy.json`, headers: {} }, { status: 200, body: DISCOVERY }, '3-discovery');
  if (state.connected) state.scopes = [...scenario.scopes];
  send(state, scenario.intro, true);
  if (state.connected) {
    youSee(state, 'agent', 'Your delivery account is already connected with the access this task needs. I’ll handle the conversation and ask you if anything is missing.');
    firstQuestion(state);
  } else {
    companySays(state, 'Please authorize account access so I can look into the order.');
    record(state, 'authorization', { error: 'insufficient_scope', scope: scenario.scopes.join(' ') });
    read(state, 'Support requests account access', 'The message was accepted. An authorization event asks for scopes; after consent, the agent continues this conversation without resending the accepted message.');
    state.phase = 'consent';
    youSee(state, 'agent', 'Borough Delivery needs your permission to discuss your account. You can approve the requested access on its sign-in page.');
  }
}
export function grantAccess(state) {
  if (state.phase !== 'consent') return;
  state.scopes = [...scenarioFor(state).scopes];
  trace(state, 'You allow support access', 'Simulated OAuth consent. In a real flow you approve scopes on the company’s page. Your agent receives tokens, not a password to put into chat. Grant lifetime is separate from conversation lifetime.',
    { simulation: 'User approves the requested scopes on Borough Delivery’s sign-in page', scope: state.scopes.join(' ') },
    { simulation: 'Agent receives an access token and refresh token', access_token: '<demo access token>', refresh_token: '<demo refresh token>', scope: state.scopes.join(' ') }, '42-direct-sign-in');
  send(state, 'Account access has been granted. Please continue with the support request.');
  youSee(state, 'agent', 'Access is connected. I’ll take it from here and bring you back if support needs something I don’t know.');
  firstQuestion(state);
}
export function declineAccess(state) {
  if (state.phase !== 'consent') return;
  state.phase = 'declined';
  youSee(state, 'agent', 'I haven’t accessed your order. We can leave this here until you decide to connect the account.');
}
function finish(state, summary, outcome) {
  state.outcome = outcome;
  youSee(state, 'agent', summary);
  const id = `request_${++state.requestNumber}`;
  trace(state, 'Close after the confirmed result', 'The agent closes only after reading the company’s result. Closing the conversation does not revoke the OAuth grant.',
    request(state, 'POST', `/poppy/conversations/${state.conversationId}/close`, { id }), { status: 202, body: { conversation_id: state.conversationId } }, '812-closing');
  changeState(state, { closed: true, handoff: 'none' });
  state.working = false;
  read(state, 'Conversation closed', 'The final state confirms closure. Account access has its own expiry and revocation rules.');
  state.phase = 'done';
}
export function advance(state) {
  if (state.phase !== 'conversation') return;
  if (state.step === 0) {
    send(state, `Order ${scenarioFor(state).order}${state.task === 'instructions' ? ', the current delivery.' : ', from 17 August.'}`);
    companySays(state, state.task === 'late' ? 'What time was it expected, and when did it arrive?' : state.task === 'receipt' ? 'Do you need the order summary or the itemized receipt with VAT?' : 'What should the courier do when they arrive?');
  } else if (state.task === 'receipt') {
    send(state, 'The itemized receipt with VAT, please.');
    companySays(state, 'Receipt R-1042 is ready: total £24.80, including £2.10 VAT. I’ve made it available in the account’s receipts section.', { receipt_id: 'R-1042', total: { amount: '24.80', currency: 'GBP' }, vat: { amount: '2.10', currency: 'GBP' } });
    read(state, 'Support confirms the receipt', 'These receipt fields are fictional business data, carried in a company message.');
    finish(state, 'The itemized receipt is ready in your account: R-1042, £24.80 including £2.10 VAT.', 'receipt');
    return;
  } else if (state.task === 'instructions') {
    send(state, 'Please ring the bell and hand the bag to Nicolas. Do not leave it outside.');
    companySays(state, 'I’ve saved that note to order BD-1043 and sent it to the courier. I can confirm it was passed on, but not that the courier has followed it yet.', { order_id: 'BD-1043', delivery_note_status: 'sent_to_courier' });
    read(state, 'Support confirms the update', 'The agent reports the confirmed change, without turning a sent delivery note into a guarantee of courier behavior.');
    finish(state, 'Support saved your note and sent it to the courier: ring the bell and hand over the bag. The courier hasn’t confirmed following it yet.', 'instructions');
    return;
  } else if (state.step === 1) {
    send(state, 'The estimate was 19:10 and Nicolas says it arrived at 19:55, 45 minutes later.');
    companySays(state, 'Did all the ordered items arrive?');
    read(state, 'A fact your agent doesn’t know', 'The order reference and timings came from the example context. Item completeness did not, so the personal agent asks its user instead of inventing an answer.');
    youSee(state, 'agent', 'Support is asking whether all the items arrived. I don’t have that detail. Was the order complete?');
    state.phase = 'user-question';
    state.step += 1;
    return;
  }
  state.step += 1;
  read(state, 'The agents exchange details', 'The personal agent answers from the task context, while the company agent asks the next relevant question.');
}
export function answerQuestion(state, complete) {
  if (state.phase !== 'user-question') return;
  state.itemAnswer = complete ? 'complete' : 'unknown';
  youSee(state, 'you', complete ? 'Yes, everything arrived.' : 'I’m not sure. Please just ask about the delay.');
  send(state, complete ? 'Nicolas confirms all the items arrived. The request is about the delay.' : 'Nicolas isn’t sure whether every item arrived. Please review the delay only; I’m not making a claim about missing items.');
  companySays(state, 'Thanks. A support colleague needs to review discretionary credit under our policy. I’ll ask someone to join this conversation.');
  changeState(state, { handoff: 'pending' });
  read(state, 'The company starts a handoff', 'handoff is pending, but responder is still agent. Requiring a person for goodwill credit is this fictional company’s policy, not a Poppy rule.');
  youSee(state, 'agent', 'The support agent has passed the case to a colleague. I’ll wait here and continue when someone joins.');
  state.phase = 'waiting';
}
export function waitForSupport(state) {
  if (state.phase !== 'waiting') return;
  state.now += 30000;
  read(state, 'No new reply yet', 'A simulated 30-second long poll returns no events. working:false does not mean the case is resolved: handoff is still pending.');
  state.phase = 'queued';
}
export function joinHuman(state) {
  if (state.phase !== 'queued') return;
  state.now += 150000;
  changeState(state, { handoff: 'none', responder: 'human' });
  companySays(state, 'Hi, I’m Alex from support. I’ve read the conversation. Could you confirm what Nicolas would like me to review?');
  read(state, 'A human joins the same conversation', 'The state now says responder:human, and Alex’s own message says author.type:human. The personal agent doesn’t guess from the wording.', 180);
  state.phase = 'human';
}
export function recapForHuman(state) {
  if (state.phase !== 'human') return;
  send(state, `Hi Alex, I’m Nicolas’s personal agent. Please review a goodwill credit for order BD-1042: estimated 19:10, arrived at 19:55. ${state.itemAnswer === 'complete' ? 'Nicolas confirmed the order was complete.' : 'He isn’t certain about item completeness, so this request concerns the delay only.'} He has authorized me to discuss and accept a credit for him.`);
  companySays(state, 'I’ll check the delivery record and the credit options now.');
  state.working = true;
  read(state, 'Your agent briefs Alex', 'The history stays in the same conversation. This short recap makes the request clear and identifies the personal agent; it is still an agent-authored message.');
  state.phase = 'human-review';
}
export function confirmCredit(state) {
  if (state.phase !== 'human-review') return;
  companySays(state, 'I’ve reviewed the delay and added a £5 goodwill credit to Nicolas’s account. It is valid for 90 days. Reference CR-1042.', { case_id: 'CS-1042', credit_id: 'CR-1042', credit: { amount: '5.00', currency: 'GBP', valid_for_days: 90 }, status: 'applied' });
  read(state, 'Alex confirms the credit', 'The company confirms an applied credit. The personal agent reports that outcome only now; an earlier accepted request or pending handoff was not a resolution.');
  finish(state, 'Alex from Borough Delivery reviewed the delay and confirmed a £5 credit on your account, valid for 90 days. Reference CR-1042.', 'credit');
}
export function noHumanAvailable(state) {
  if (!['waiting', 'queued'].includes(state.phase)) return;
  changeState(state, { handoff: 'none' });
  companySays(state, 'No support colleague is available right now. Please try again later; no credit has been applied.');
  read(state, 'No colleague available', 'The handoff ends without a human joining. responder remains agent, and the personal agent must not report a credit.');
  youSee(state, 'agent', 'No support colleague is available, so this is still unresolved. No credit has been applied.');
  state.phase = 'unresolved';
}
export function formatWire(part) {
  if (part.simulation) return JSON.stringify(part, null, 2);
  return [part.method ? `${part.method} ${part.url}` : `HTTP ${part.status}`, ...Object.entries(part.headers || {}).map(([key, value]) => `${key}: ${value}`), ...(part.body ? ['', JSON.stringify(part.body, null, 2)] : [])].join('\n');
}
