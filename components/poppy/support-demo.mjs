// A scripted, local walkthrough. No HTTP, credentials, or model calls.
export const COMPANY = 'https://borough-delivery.example';
export const SPEC = 'https://personalagentprotocol.org/docs/1.0/spec';
export const DISCOVERY = {
  protocol_version: '1.0',
  organization: { name: 'Borough Delivery', domain: 'borough-delivery.example' },
  auth: { scopes: { 'orders:read': 'Read your order details', 'support:write': 'Discuss a support case and request a refund' } },
  apis: [{ type: 'openapi', url: `${COMPANY}/help/openapi.json`, description: 'Public delivery FAQs and refund guidance. No account access needed.' }],
  agent: { protocols: [{ type: 'poppy', endpoint: `${COMPANY}/poppy/conversations`, description: 'Order support, including review of damaged-food refund requests. Account access is required to review an order.' }] },
};
export const HELP_API = {
  openapi: '3.0.3', info: { title: 'Borough Delivery help', version: '1.0.0' }, servers: [{ url: COMPANY }],
  paths: { '/help/faqs': { get: { operationId: 'readDeliveryFAQs', summary: 'Read public delivery and refund guidance', security: [], responses: { 200: { description: 'Delivery FAQs', content: { 'application/json': { schema: { type: 'object', properties: { faqs: { type: 'array', items: { type: 'object', properties: { question: { type: 'string' }, answer: { type: 'string' } }, required: ['question', 'answer'] } } }, required: ['faqs'] } } } } } } } },
};
export const FAQS = { faqs: [
  { question: 'My food arrived damaged. Can I request a refund?', answer: 'Contact our support agent to review the order. Include the order reference, the affected item and what happened. This help API cannot issue refunds.' },
  { question: 'Do I need a photo?', answer: 'A photo helps. If you did not take one, explain that to support; a colleague can review the case.' },
  { question: 'Where does a refund go?', answer: 'Approved refunds go to the original payment method. Support confirms the amount and expected timing.' },
] };
const clone = value => JSON.parse(JSON.stringify(value));
export function formatWire(part) {
  if (part.simulation) return JSON.stringify(part, null, 2);
  return [part.method ? `${part.method} ${part.url}` : `HTTP ${part.status}`, ...Object.entries(part.headers || {}).map(([key, value]) => `${key}: ${value}`), ...(part.body ? ['', typeof part.body === 'string' ? part.body : JSON.stringify(part.body, null, 2)] : [])].join('\n');
}

export function buildWalkthrough() {
  const steps = [];
  const state = { scopes: [], events: [], messages: [], cursor: null, requestNumber: 0, lastRequest: null,
    conversationId: 'cnv_pho', working: false, handoff: 'none', responder: 'agent', closed: false, outcome: null,
    time: Date.parse('2026-08-18T19:30:00Z') };
  let exchanges = [];
  const show = (speaker, text, kind = 'agent') => state.messages.push({ speaker, text, kind });
  const trace = (label, note, request, response, section = '8-conversations') => exchanges.push({ label, note, request, response, section });
  function request(method, path, body) {
    return { method, url: COMPANY + path, headers: { 'Poppy-Version': '1.0', 'Poppy-Session': '<signed JWT for this request>',
      ...(state.scopes.length ? { Authorization: 'Bearer <approved access token>' } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body } : {}) };
  }
  function record(type, fields) {
    state.events.push({ id: `evt_${state.events.length + 1}`, type, created_at: new Date(state.time).toISOString(), ...fields });
  }
  function company(text, data) {
    const human = state.responder === 'human';
    const message = { id: `company_${state.events.length + 1}`, role: 'company', author: human ? { type: 'human', name: 'Alex', id: 'rep_alex' } : { type: 'agent' },
      ...(!human ? { as_of_request: state.lastRequest } : {}), text, ...(data ? { data } : {}) };
    record('message', { message });
    show(human ? 'Alex · human support' : 'Borough · support agent', text, human ? 'human' : 'company');
    state.working = false;
  }
  function change(values) {
    Object.assign(state, values);
    record('state', { handoff: state.handoff, responder: state.responder, closed: state.closed });
  }
  function send(text, start = false) {
    const id = `request_${++state.requestNumber}`;
    const message = { author: { type: 'agent' }, text, ...(state.cursor ? { as_of_cursor: state.cursor } : {}),
      ...(start ? { context: { locale: 'en-GB', time_zone: 'Europe/London', user_available: true } } : {}) };
    state.lastRequest = id;
    record('message', { message: { ...message, id, role: 'user' } });
    show('My personal agent', text);
    state.working = true;
    trace(start ? 'Introduce the agent' : 'Send a message', 'Agent-written text is labelled author.type:agent. The acknowledgement accepts the message; it does not promise a refund.',
      request('POST', start ? '/poppy/conversations' : `/poppy/conversations/${state.conversationId}/messages`, { id, message }),
      { status: start ? 201 : 202, body: { conversation_id: state.conversationId } }, '83-sending-messages');
  }
  function read(label, note, wait = 30) {
    const offset = state.cursor ? state.events.findIndex(e => e.id === state.cursor) + 1 : 0;
    const events = state.events.slice(offset);
    const cursor = events.at(-1)?.id || state.cursor;
    trace(label, note, request('GET', `/poppy/conversations/${state.conversationId}/events?${state.cursor ? `cursor=${state.cursor}&` : ''}wait=${wait}`),
      { status: 200, body: { conversation_id: state.conversationId, events, cursor, has_more: false, working: state.working, handoff: state.handoff, responder: state.responder, closed: state.closed } }, '85-reading-events');
    state.cursor = cursor;
  }
  function step(id, label, title, explanation, takeaway, next, extra = {}) {
    steps.push(clone({ id, label, title, explanation, takeaway, next, exchanges, messages: state.messages,
      scopes: state.scopes, responder: state.responder, handoff: state.handoff, working: state.working, closed: state.closed, outcome: state.outcome, ...extra }));
    exchanges = [];
  }

  show('Me', 'My pho arrived with the broth spilled into the bag. Please ask Borough Delivery for a refund for order BD-1042, back to my original payment method.', 'you');
  step('request', 'The soup', 'Dinner has left the container.', 'I give my agent the order reference and what went wrong. It has permission to request a refund, but no access to my delivery account yet.', 'My instruction is not an account credential.', 'Find the company’s Poppy file', {
    context: ['London · one beef pho', 'Order BD-1042 · £18.90 including fees', 'Broth leaked into the delivery bag', 'Whether I took a photo: unknown'],
    localPayload: { instruction: 'Request a refund to the original payment method', order_id: 'BD-1042', issue: 'Pho broth leaked into the bag', photo_available: null },
  });

  trace('poppy.json', 'The company advertises a public help API and a support conversation endpoint. These are standard Poppy discovery fields; the service and its policies are fictional.',
    { method: 'GET', url: `${COMPANY}/.well-known/poppy.json` }, { status: 200, body: DISCOVERY }, '3-discovery');
  step('discovery', 'Find the routes', 'A help desk with a machine-readable front door.', 'My agent checks the delivery company’s domain. It finds somewhere to read public guidance and somewhere to talk about a specific order.', 'The agent endpoint is advertised by the company, not guessed by the personal agent.', 'Read the FAQ guidance');

  trace('API description', 'The OpenAPI document describes one read-only operation. security:[] means no customer OAuth grant is needed. There is no refund operation in this API.',
    { method: 'GET', url: DISCOVERY.apis[0].url }, { status: 200, body: HELP_API }, '7-apis');
  trace('Delivery FAQs', 'FAQ content and its JSON shape belong to Borough Delivery, not Poppy. The guidance calls for support review; poppy.json already supplied that agent’s endpoint.',
    request('GET', '/help/faqs'), { status: 200, body: FAQS }, '7-apis');
  step('faqs', 'Read first', 'The FAQ explains the policy. It can’t refund dinner.', 'The guidance says damaged-food requests need a support review, with the order reference and a description. A photo helps, but not having one is a reason for a colleague to review the case.', 'Use the company agent for this request; the public help API cannot resolve it.', 'Contact the support agent', { defaultExchange: 1, cards: FAQS.faqs });

  send('I’m Nicolas’s personal agent. He has asked me to request a refund for a pho delivery whose broth leaked into the bag. Can you review the order?', true);
  company('I can help review that. Please connect Nicolas’s account before we discuss his order.');
  record('authorization', { error: 'insufficient_scope', scope: 'orders:read support:write' });
  read('Account access requested', 'The conversation stays open. This authorization event requests the scopes needed to review the order; the initial message was already accepted.');
  step('introduce', 'Say who’s asking', '“I’m Nicolas’s personal agent.”', 'The agent uses the discovered endpoint and identifies itself in the message and protocol. Support asks for account access before discussing my order.', 'Poppy-Session identifies the agent’s session. OAuth separately controls access to my account.', 'Review account permission', { defaultExchange: 0 });

  step('consent', 'My permission', 'A refund request needs my account.', 'On the company’s sign-in page I allow access to read my order and discuss this support case. The agent gets tokens, not my password. Already-approved access could skip this step.', 'This button simulates OAuth consent; it grants no real access.', 'Yes, allow demo access', { consent: true, localPayload: { requested_scopes: ['orders:read', 'support:write'], password_in_chat: false }, scopeDescriptions: ['Read order details', 'Discuss the case and request a refund'] });

  state.scopes = ['orders:read', 'support:write'];
  trace('Simulated OAuth result', 'OAuth discovery, sign-in, PKCE and token exchange are represented here, not implemented. Permission lifetime is separate from the conversation.',
    { simulation: 'Nicolas approved the two scopes on Borough Delivery’s sign-in page' },
    { simulation: 'The personal agent receives tokens', access_token: '<approved access token>', refresh_token: '<refresh token>', scope: state.scopes.join(' ') }, '42-direct-sign-in');
  send('Access is connected. The order is BD-1042: one beef pho, £18.90 including fees. Nicolas says the broth leaked into the delivery bag. Please review a refund to the original payment method.');
  company('I found BD-1042 and the £18.90 total. Do you have a photo of the damaged delivery?');
  read('Support asks for evidence', 'The same conversation continues with an access token. The agent answers from known context, then asks Nicolas for the detail it does not have.');
  show('My agent → me', 'Did you take a photo of the spilled soup? I don’t have one attached to this request.', 'private');
  step('details', 'One question for me', 'The agent knows the order. It doesn’t know my camera roll.', 'Support asks for a photo. My agent brings me in for that one missing fact, rather than inventing evidence or claiming there is none.', 'An unknown detail stays unknown until I answer.', 'Reply: “No, I’d already cleared it up.”', { defaultExchange: 1 });

  show('Me → my agent', 'No, I’d already cleared it up.', 'you');
  send('Nicolas says he had already cleared it up and did not take a photo. Can a colleague review the request without one?');
  company('Yes. Under our policy, a colleague reviews damaged-food requests without a photo. I’ll ask someone to join this conversation.');
  change({ handoff: 'pending' });
  read('Handoff requested', 'The company agent starts the handoff. Its photo-review policy is fictional business policy, not a rule imposed by Poppy.');
  state.time += 30000;
  read('30 seconds later', 'No new events. The cursor stays the same and handoff is pending. working:false does not mean the refund is complete.');
  step('waiting', 'The agent waits', 'I can put the phone down.', 'The personal agent holds the conversation and waits for updates. Nobody has approved a refund yet, and my agent has not sent the complaint again.', 'Long polling waits for news without resending the complaint or opening another case.', 'Skip ahead: a colleague joins', { defaultExchange: 2 });

  state.time += 90000;
  change({ handoff: 'none', responder: 'human' });
  company('Hi, I’m Alex from support. I’ve read the conversation and can review this without a photo.');
  read('A human joins', 'responder:human identifies the handoff, and Alex’s message has author.type:human. The personal agent doesn’t infer this from how friendly the message sounds.', 120);
  step('human', 'Meet Alex', 'A person joins. The conversation stays.', 'Alex has the existing history. My agent can see explicitly that a human is now handling the company side, and continues representing me.', 'The conversation ID is unchanged; this is a handoff, not a new ticket.', 'Let my agent reply');

  send('Hi Alex, I’m Nicolas’s personal agent. He’s requesting a refund to his original payment method for the spilled pho in BD-1042. He did not take a photo. Thank you for reviewing it.');
  company('I’m checking the order and refund now.');
  state.working = true;
  read('Review in progress', 'The personal agent identifies itself to Alex too. Human-authored messages have no as_of_request or as_of_cursor hint; those fields are for AI-written messages only.');
  step('review', 'Continue for me', 'My agent does the follow-up.', 'It gives Alex a brief recap, states the requested outcome, and waits for a decision. A human joining is not itself a successful refund.', 'Still no result to report: the company is reviewing the request.', 'Read the refund decision');

  company('I’ve issued a full £18.90 refund to the original payment method. It should appear in 3–5 business days. Reference RF-1042.', { refund_id: 'RF-1042', amount: '18.90', currency: 'GBP', status: 'issued', destination: 'original_payment_method', expected_business_days: '3–5' });
  read('Refund issued', 'The company confirms issuance, not arrival in the bank account. Refund fields are company data carried in message.data; Poppy does not define a universal refund schema.');
  state.outcome = { status: 'issued', amount: '18.90', currency: 'GBP' };
  show('My agent → me', 'Borough Delivery has issued the full £18.90 refund to your original payment method. It should arrive in 3–5 business days. Reference RF-1042.', 'private');
  const id = `request_${++state.requestNumber}`;
  trace('Close the conversation', 'The agent has read the result and working:false before closing. Closure does not revoke the OAuth grant.',
    request('POST', `/poppy/conversations/${state.conversationId}/close`, { id }), { status: 202, body: { conversation_id: state.conversationId } }, '812-closing');
  change({ closed: true });
  read('Closure confirmed', 'The conversation is closed. The refund can still be processing, and account permissions have their own expiry and revocation rules.');
  step('refund', 'The result', 'Refund requested → refund issued.', 'My agent reports exactly what Alex confirmed, including when to expect the money. The soup is still gone, but at least I didn’t spend the evening in a support queue.', 'A confirmed outcome beats “your request has been received.”', null);
  return steps;
}
export const WALKTHROUGH = buildWalkthrough();
