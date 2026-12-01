// A local teaching model, not an HTTP server or a Poppy implementation.
// Every exchange is generated from the same state that drives the visible demo.
export const COMPANY = 'https://linden-kitchen.example';
export const AGENT = 'https://my-agent.example/agent.json';
export const SPEC = 'https://personalagentprotocol.org/docs/1.0/';
export const MENU = [
  { id: 'risotto', name: 'Pumpkin risotto', detail: 'Roasted pumpkin, sage, Parmesan', price: 1250, vegetarian: true },
  { id: 'pasta', name: 'Mushroom pasta', detail: 'Tagliatelle, mushrooms, parsley', price: 1400, vegetarian: true },
  { id: 'chicken', name: 'Roast chicken', detail: 'Rosemary potatoes, seasonal greens', price: 1600, vegetarian: false },
];
export const money = cents => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const clone = value => JSON.parse(JSON.stringify(value));

export function createLunchDemo() {
  return {
    task: 'order', budget: 1500, phase: 'idle', now: Date.parse('2026-12-01T10:55:00Z'),
    messages: [], exchanges: [], scopes: [], selected: null, operation: null,
    offered: null, receipt: null, lastApproval: null, priceChanged: false,
    orderCount: 0, selectedExchange: 0, sequence: 0,
  };
}

export function promptFor(state) {
  if (state.task === 'menu') return 'Send me today’s menu at Linden Kitchen. I’m looking for something vegetarian.';
  if (state.task === 'question') return 'Ask Linden Kitchen whether they can hold my lunch until 12:45 if my meeting runs over.';
  return `Find me a vegetarian lunch at Linden Kitchen for ${money(state.budget)} or less, for pickup at 12:30. Ask me before ordering.`;
}

function message(state, role, text) { state.messages.push({ role, text }); }

function exchange(state, title, explanation, method, path, body, status, response, options = {}) {
  const headers = options.discovery ? {} : {
    'Poppy-Version': '1.0',
    'Poppy-Session': `<signed session JWT for request ${++state.sequence}>`,
    'Poppy-Extensions': '"operations";v="3"',
    ...(state.scopes.length ? { Authorization: 'Bearer <demo access token>' } : {}),
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };
  state.exchanges.push(clone({ title, explanation, request: { method, url: `${COMPANY}${path}`, headers, ...(body ? { body } : {}) }, response: { status, ...(options.responseHeaders ? { headers: options.responseHeaders } : {}), ...(response ? { body: response } : {}) }, section: options.section || 'spec' }));
  state.selectedExchange = state.exchanges.length - 1;
}

export const DISCOVERY = {
  protocol_version: '1.0',
  organization: { name: 'Linden Kitchen', domain: 'linden-kitchen.example' },
  auth: { scopes: { 'orders:write': 'Place a pickup order on your account. Each order needs your approval.' } },
  apis: [{ type: 'openapi', url: `${COMPANY}/openapi.json`, description: 'Read the public daily menu and place pickup orders.' }],
  agent: { protocols: [{ type: 'poppy', endpoint: `${COMPANY}/poppy/conversations`, description: 'Ask about pickup arrangements and kitchen requests.' }] },
  extensions: { operations: [{ version: '3' }] },
};

function discover(state) {
  exchange(state, 'Find the restaurant', 'The public discovery document points to the restaurant’s API and company agent. Fetching it needs neither an account nor a Session header.', 'GET', '/.well-known/poppy.json', null, 200, DISCOVERY, { discovery: true, section: 'spec#3-discovery' });
  exchange(state, 'Find account sign-in', 'OAuth metadata identifies the authorization server. The public menu can still be read without signing in.', 'GET', '/.well-known/oauth-protected-resource', null, 200, { resource: COMPANY, authorization_servers: [COMPANY], scopes_supported: ['orders:write'] }, { discovery: true, section: 'spec#32-oauth-server' });
  exchange(state, 'Read the API description', 'Poppy discovers the OpenAPI document; the restaurant defines the menu and order schemas inside it.', 'GET', '/openapi.json', null, 200, {
    openapi: '3.1.0', info: { title: 'Linden Kitchen', version: '1.0' }, servers: [{ url: COMPANY }],
    paths: {
      '/menu': { get: { operationId: 'getMenu', responses: { '200': { description: 'Public daily menu' } } } },
      '/orders': { post: { operationId: 'placeOrder', security: [{ oauth: ['orders:write'] }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['item_id', 'quantity', 'pickup_at'], properties: { item_id: { type: 'string' }, quantity: { type: 'integer', minimum: 1 }, pickup_at: { type: 'string', format: 'date-time' } } } } } },
        responses: { '201': { description: 'Order created' }, '401': { description: 'Account access required' }, '403': { description: 'Scope or approval required' } } } },
    },
    components: { securitySchemes: { oauth: { type: 'oauth2', flows: { authorizationCode: { authorizationUrl: `${COMPANY}/oauth/authorize`, tokenUrl: `${COMPANY}/oauth/token`, scopes: DISCOVERY.auth.scopes } } } } },
  }, { discovery: true, section: 'spec#7-apis' });
}

export function startDemo(state) {
  if (state.phase !== 'idle') return;
  message(state, 'you', promptFor(state));
  discover(state);
  if (state.task === 'question') {
    const text = 'The user may arrive at 12:45 instead of 12:30. Can you hold a pickup lunch until then? This is a question, not an order.';
    exchange(state, 'Ask the company agent', 'This message is written by the personal agent, so author.type is agent. An accepted message is not a completed task.', 'POST', '/poppy/conversations', { id: 'msg_pickup_question', message: { author: { type: 'agent' }, text, context: { locale: 'en-GB', time_zone: 'Europe/Berlin', user_available: true } } }, 201, { conversation_id: 'cnv_lunch' }, { section: 'spec#83-sending-messages' });
    const reply = 'We can hold a pickup lunch until 12:45 during our lunch service. Please select the 12:30 slot when you order. No order has been placed.';
    exchange(state, 'Read the kitchen’s reply', 'The restaurant’s reply arrives as a conversation event. This fictional reply comes from its agent; a human reply would be labelled human.', 'GET', '/poppy/conversations/cnv_lunch', null, 200, { conversation_id: 'cnv_lunch', events: [{ id: 'evt_kitchen_reply', type: 'message', created_at: new Date(state.now).toISOString(), message: { id: 'msg_kitchen_reply', role: 'company', author: { type: 'agent' }, as_of_request: 'msg_pickup_question', text: reply } }], cursor: 'evt_kitchen_reply', has_more: false, working: false, handoff: 'none', responder: 'agent', closed: false }, { section: 'spec#85-reading-events' });
    message(state, 'agent', 'Linden Kitchen says they can hold your lunch until 12:45. You can use the 12:30 pickup slot when ordering; I haven’t placed an order.');
    state.phase = 'answer';
    return;
  }
  exchange(state, 'Read today’s menu', 'A signed session identifies the visiting agent, but public menu data needs no OAuth access token. The names and prices are restaurant data, not Poppy fields.', 'GET', '/menu', null, 200, { date: '2026-12-01', currency: 'EUR', items: MENU.map(item => ({ id: item.id, name: item.name, price: (item.price / 100).toFixed(2), vegetarian: item.vegetarian })) }, { section: 'spec#7-apis' });
  if (state.task === 'menu') {
    message(state, 'agent', 'The vegetarian options are pumpkin risotto for €12.50 and mushroom pasta for €14.00. I could read the menu without connecting your account.');
    state.phase = 'menu';
    return;
  }
  const item = MENU.find(item => item.vegetarian && item.price <= state.budget);
  if (!item) {
    message(state, 'agent', `There isn’t a vegetarian lunch within ${money(state.budget)} today. The cheapest is the risotto at €12.50, so I haven’t asked for account access or tried to order.`);
    state.phase = 'over-budget';
    return;
  }
  state.selected = clone(item);
  exchange(state, 'Try to place an order', 'Reading the menu did not grant account access. The restaurant requests the orders:write scope before considering an order.', 'POST', '/orders', orderBody(state), 401, null, { responseHeaders: { 'WWW-Authenticate': `Bearer scope="orders:write", resource_metadata="${COMPANY}/.well-known/oauth-protected-resource"` }, section: 'spec#7-apis' });
  message(state, 'agent', `The pumpkin risotto is ${money(item.price)} and fits your budget. To order it, I need you to connect your restaurant account. You’ll still review the exact order before I send approval.`);
  state.phase = 'consent';
}

function orderBody(state) {
  return { item_id: state.selected.id, quantity: 1, pickup_at: '2026-12-01T12:30:00+01:00' };
}

function operationFor(state, revision = 'rev_1') {
  return {
    operation_id: 'op_lunch', revision,
    summary: `Order one ${state.selected.name.toLowerCase()} for pickup on 1 December at 12:30 Europe/Berlin. Total ${money(state.selected.price)}, payable at pickup. No cancellation through this demo.`,
    terms: { ...orderBody(state), total: { amount: (state.selected.price / 100).toFixed(2), currency: 'EUR' }, payment: 'pay_at_pickup', cancellation: 'not_offered' },
    expires_at: new Date(state.now + 600000).toISOString(),
  };
}

export function grantAccess(state) {
  if (state.phase !== 'consent') return;
  state.scopes = ['orders:write'];
  // Deliberately labelled: this local transition does not implement OAuth.
  state.exchanges.push({ title: 'Connect the demo account', explanation: 'Simulated consent, not an OAuth transaction. In a real implementation the user signs in on the restaurant’s origin using authorization code + PKCE, and the agent exchanges the code with its client assertion and a DPoP proof. Tokens below are placeholders; no credentials are collected here.', request: { simulation: 'User approves orders:write on the restaurant’s sign-in page', client_id: AGENT, scope: 'orders:write' }, response: { simulation: 'Grant created', access_token: '<demo access token>', token_type: 'Bearer', refresh_token: '<demo refresh token>', scope: 'orders:write' }, section: 'spec#42-direct-sign-in' });
  state.operation = operationFor(state);
  state.offered = clone(state.operation);
  exchange(state, 'Get the exact terms', 'Account permission lets the agent request an order. The restaurant chooses to require approval of this specific order too, using Operations v3.', 'POST', '/orders', orderBody(state), 403, { error: 'approval_required', operation: state.operation }, { section: 'extensions/operations' });
  message(state, 'agent', 'Your account is connected. The restaurant has returned the order below for approval; nothing has been ordered yet.');
  state.phase = 'review';
}

export function decline(state) {
  if (!['consent', 'review'].includes(state.phase)) return;
  message(state, 'you', state.phase === 'consent' ? 'Don’t connect my account.' : 'Don’t place this order.');
  message(state, 'agent', 'Okay, no order has been placed.');
  state.phase = 'declined';
}

export function changePrice(state) {
  if (state.phase !== 'review' || state.priceChanged) return;
  state.priceChanged = true;
  state.selected.price += 200;
  state.operation = operationFor(state, 'rev_2');
  // The personal agent still holds the old terms until its next request.
}

export function expireOffer(state) {
  if (state.phase !== 'review') return;
  state.now = Date.parse(state.operation.expires_at) + 1000;
}

export function revokeAccess(state) {
  if (!state.scopes.length) return;
  state.scopes = [];
  state.exchanges.push({ title: 'Disconnect the demo account', explanation: 'Simulated revocation. A real user or company can revoke access at the authorization server; a Session is not permission to keep using the account.', request: { simulation: 'Restaurant revokes the grant and invalidates the demo access token' }, response: { simulation: 'No account access remains' }, section: 'spec#46-revocation' });
  state.selectedExchange = state.exchanges.length - 1;
  message(state, 'agent', 'The restaurant account is disconnected. Your public menu access remains, but I can’t place or retry an account order.');
}

export function approve(state, retry = false) {
  if (retry ? state.phase !== 'done' : state.phase !== 'review') return;
  const approval = retry ? state.lastApproval : { operation_id: state.offered.operation_id, revision: state.offered.revision, approver: 'user', approved_at: Math.floor(state.now / 1000), input_type: 'tap' };
  const headers = { 'Poppy-Approval': `operation_id="${approval.operation_id}", revision="${approval.revision}", approver="user", approved_at=${approval.approved_at}, input_type="tap"` };
  if (!state.scopes.includes('orders:write')) {
    exchange(state, 'Account access is missing', 'An approval cannot replace account permission. The restaurant refuses before it checks whether the order was already performed.', 'POST', '/orders', orderBody(state), 401, null, { headers, responseHeaders: { 'WWW-Authenticate': 'Bearer scope="orders:write"' }, section: 'spec#7-apis' });
    message(state, 'agent', 'The request was refused because account access was revoked. No additional order was placed.');
    state.phase = state.receipt ? 'done' : 'revoked';
    return;
  }
  if (retry && state.receipt) {
    exchange(state, 'Retry the same approval', 'The restaurant recognizes the already-performed operation and returns its previous result. The order count stays at one.', 'POST', '/orders', orderBody(state), 201, state.receipt, { headers, section: 'extensions/operations#7-retries-and-at-most-once' });
    message(state, 'agent', 'The retry returned the same order, LK-1042. There is still only one lunch reserved.');
    return;
  }
  const expired = Date.parse(state.offered.expires_at) <= state.now;
  if (approval.revision !== state.operation.revision || expired) {
    if (expired) state.operation = operationFor(state, `${state.operation.revision}_renewed`);
    state.offered = clone(state.operation);
    exchange(state, expired ? 'The offer expired' : 'The price changed', 'The old approval is refused. The restaurant returns the same operation with a new revision for fresh review, and performs nothing.', 'POST', '/orders', orderBody(state), 403, { error: 'approval_required', operation: state.operation }, { headers, section: 'extensions/operations#6-sending-the-approval' });
    message(state, 'agent', expired ? 'That offer expired before approval arrived. I’ve fetched fresh terms for you to review; no order was placed.' : `The price changed to ${money(state.selected.price)} before approval arrived. Your approval of €12.50 didn’t cover that, so nothing was ordered. Please review the updated terms.`);
    return;
  }
  state.lastApproval = clone(approval);
  state.receipt = { order_id: 'LK-1042', ...state.operation.terms, status: 'confirmed' };
  state.orderCount += 1;
  exchange(state, 'Send your approval', 'The request still asks for the same order, now with approval of the exact revision. The restaurant validates access and approval before recording the order.', 'POST', '/orders', orderBody(state), 201, state.receipt, { headers, section: 'extensions/operations#6-sending-the-approval' });
  message(state, 'you', `Approve ${money(state.selected.price)} for pickup at 12:30.`);
  message(state, 'agent', `Your risotto is reserved for 12:30. Order LK-1042, ${money(state.selected.price)}, payable at pickup.`);
  state.phase = 'done';
}

export function formatWire(part) {
  if (part.simulation) return JSON.stringify(part, null, 2);
  const start = part.method ? `${part.method} ${part.url}` : `HTTP ${part.status}`;
  return [start, ...Object.entries(part.headers || {}).map(([key, value]) => `${key}: ${value}`), ...(part.body ? ['', JSON.stringify(part.body, null, 2)] : [])].join('\n');
}
