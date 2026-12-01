<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { createLunchDemo, promptFor, startDemo, grantAccess, decline, changePrice, expireOffer, revokeAccess, approve, formatWire, MENU, money, SPEC } from './lunch-demo.mjs';

const state = reactive(createLunchDemo());
const inspectorOpen = ref(false);
const copied = ref('');
const conversation = ref(null);
watch(() => state.messages.length, async () => {
  await nextTick();
  if (conversation.value) conversation.value.scrollTop = conversation.value.scrollHeight;
});
const tasks = [
  { id: 'menu', label: 'Read the menu' },
  { id: 'order', label: 'Order lunch' },
  { id: 'question', label: 'Ask the kitchen' },
];
const current = computed(() => state.exchanges[state.selectedExchange]);
const offerPrice = computed(() => state.offered ? Math.round(Number(state.offered.terms.total.amount) * 100) : 0);
const expired = computed(() => state.operation && Date.parse(state.operation.expires_at) <= state.now);
const staleOffer = computed(() => state.offered && (state.offered.revision !== state.operation.revision || expired.value));
const stageTitle = computed(() => ({
  idle: 'Give your agent a task', consent: 'Connect only when needed', review: 'Review the actual order',
  done: 'Your lunch is reserved', menu: 'Public information, no sign-in', answer: 'The kitchen answered',
  'over-budget': 'Nothing within your budget', declined: 'You chose to stop', revoked: 'Account access was revoked',
}[state.phase]));

function reset(task = state.task) {
  const budget = state.budget;
  Object.assign(state, createLunchDemo(), { task, budget });
  copied.value = '';
}
function act(action) { copied.value = ''; action(state); }
async function copyExchange() {
  try {
    await navigator.clipboard.writeText(`${formatWire(current.value.request)}\n\n${formatWire(current.value.response)}`);
    copied.value = 'Copied';
  } catch { copied.value = 'Select the text below to copy it.'; }
}
</script>

<template>
  <section id="lunch-demo" class="lunch-demo" aria-labelledby="demo-title">
    <header class="demo-header">
      <div>
        <span class="demo-eyebrow">An interactive experiment</span>
        <h2 id="demo-title">Let your agent handle lunch.</h2>
        <p>A fictional restaurant, a real question about delegation.</p>
      </div>
      <span class="simulation-label">Runs locally · No real orders</span>
    </header>

    <div class="demo-task-picker" role="group" aria-label="Choose a task">
      <button v-for="task in tasks" :key="task.id" :aria-pressed="state.task === task.id" @click="reset(task.id)">{{ task.label }}</button>
    </div>

    <div class="demo-columns">
      <div class="agent-side">
        <div class="panel-heading"><span class="agent-avatar" aria-hidden="true">a</span><div><strong>Your personal agent</strong><span>You decide what it can do</span></div></div>
        <div v-if="state.phase === 'idle'" class="demo-intent">
          <label v-if="state.task === 'order'" class="budget-label" for="lunch-budget">Lunch budget
            <select id="lunch-budget" v-model.number="state.budget"><option :value="1200">€12</option><option :value="1500">€15</option><option :value="2000">€20</option></select>
          </label>
          <p class="intent-text">{{ promptFor(state) }}</p>
          <button class="primary-action" @click="act(startDemo)">Send this request</button>
          <p class="demo-small">Scripted interaction. No model, account, or API key needed.</p>
        </div>
        <template v-else>
          <div ref="conversation" class="conversation" aria-label="Conversation with your personal agent" role="log" aria-live="polite" aria-relevant="additions" tabindex="0">
            <div v-for="(message, index) in state.messages" :key="index" :class="['chat-message', message.role]">
              <span>{{ message.role === 'you' ? 'You' : 'Your agent' }}</span><p>{{ message.text }}</p>
            </div>
          </div>

          <div v-if="state.phase === 'consent'" class="decision-card consent-card">
            <span class="decision-kicker">Simulated restaurant sign-in</span>
            <h3>Connect to Linden Kitchen</h3>
            <p>Let your agent request pickup orders on your demo account. Each order still needs your approval.</p>
            <div class="permission"><code>orders:write</code><span>Place pickup orders</span></div>
            <p class="demo-small">In a real flow, you sign in on the restaurant’s own website. This demo collects no credentials.</p>
            <div class="decision-actions"><button class="primary-action" @click="act(grantAccess)">Allow demo access</button><button class="text-action" @click="act(decline)">Not now</button></div>
          </div>

          <div v-if="state.phase === 'review'" class="decision-card approval-card">
            <span class="decision-kicker">{{ state.offered.revision === 'rev_1' ? 'The restaurant’s offer' : 'Updated offer · review again' }}</span>
            <h3>One pumpkin risotto</h3>
            <dl class="order-details"><div><dt>Pickup</dt><dd>1 Dec, 12:30 · Berlin time</dd></div><div><dt>Payment</dt><dd>At pickup</dd></div><div><dt>Cancellation</dt><dd>Not offered in this demo</dd></div><div class="order-total"><dt>Total</dt><dd>{{ money(offerPrice) }}</dd></div></dl>
            <p v-if="offerPrice > state.budget" class="demo-notice">This is above your original {{ money(state.budget) }} budget. Approve only if you want to change that limit.</p>
            <p v-if="!state.scopes.length" class="demo-notice">Access was revoked. An order approval cannot replace account permission.</p>
            <div class="decision-actions"><button class="primary-action" @click="act(approve)">Approve {{ money(offerPrice) }}</button><button class="text-action" @click="act(decline)">Decline</button></div>
          </div>

          <div v-if="state.phase === 'done'" class="receipt-card">
            <span class="decision-kicker">Demo confirmation</span>
            <h3>Order {{ state.receipt.order_id }}</h3>
            <p>{{ money(Math.round(Number(state.receipt.total.amount) * 100)) }} · Pickup at 12:30 · Pay at pickup</p>
            <button class="secondary-action" @click="approve(state, true)">Retry the same request</button>
          </div>
        </template>
      </div>

      <aside class="restaurant-side" aria-label="Fictional restaurant state">
        <div class="menu-sheet">
          <div class="menu-wordmark"><svg viewBox="0 0 42 42" fill="none" aria-hidden="true"><path d="M21 36V17M21 25C8 27 5 18 7 9c9 0 15 4 14 16ZM21 19C21 8 29 4 36 5c1 10-5 16-15 14Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Linden Kitchen</span></div>
          <div class="menu-subtitle">The lunch menu<br><span>Tuesday, 1 December · 11:30–14:00</span></div>
          <div v-for="item in MENU" :key="item.id" class="menu-dish">
            <div><strong>{{ item.name }}</strong><span>{{ item.detail }}</span><em v-if="item.vegetarian">Vegetarian</em></div>
            <b>{{ money(state.priceChanged && item.id === 'risotto' ? item.price + 200 : item.price) }}</b>
          </div>
          <div class="restaurant-state" aria-live="polite"><div><span>Agent access</span><strong>{{ state.scopes.length ? 'Can request orders' : 'Public menu only' }}</strong></div><div><span>Orders placed</span><strong class="order-count">{{ state.orderCount }}</strong></div></div>
        </div>
        <div v-if="state.phase === 'review' || state.phase === 'done'" class="experiment-controls">
          <h3>Change the conditions</h3>
          <p>See what the restaurant accepts when things don’t go to plan.</p>
          <button v-if="state.phase === 'review'" class="experiment-button" :disabled="state.priceChanged || expired" @click="act(changePrice)">{{ state.priceChanged ? 'Price increased by €2' : 'Raise the price by €2' }}<span v-if="!state.priceChanged">Before the approval arrives</span></button>
          <button v-if="state.phase === 'review'" class="experiment-button" :disabled="expired || state.priceChanged" @click="act(expireOffer)">{{ expired ? 'Offer has expired' : 'Let the offer expire' }}<span v-if="!expired">Advance the demo clock</span></button>
          <button class="experiment-button" :disabled="!state.scopes.length" @click="act(revokeAccess)">{{ state.scopes.length ? 'Revoke account access' : 'Account disconnected' }}</button>
          <p v-if="state.phase === 'review' && staleOffer" class="demo-notice">Now press Approve on the offer your agent still has. Watch the order count.</p>
        </div>
      </aside>
    </div>

    <footer class="demo-state-bar"><span role="status">{{ stageTitle }}</span><button class="text-action" @click="reset()">Start over</button></footer>

    <div class="inspector-wrap">
      <button class="inspector-toggle" :aria-expanded="inspectorOpen" aria-controls="lunch-inspector" @click="inspectorOpen = !inspectorOpen"><span><span class="code-mark" aria-hidden="true">{ }</span> What does the agent send?</span><span>{{ inspectorOpen ? 'Hide requests' : 'Show requests' }}<span v-if="state.exchanges.length" class="request-count">{{ state.exchanges.length }}</span></span></button>
      <div v-if="inspectorOpen" id="lunch-inspector" class="request-inspector">
        <p class="inspector-note">Illustrative Poppy 1.0 exchanges generated by this demo. Nothing is sent to these .example addresses. Session signatures and OAuth are simulated.</p>
        <p v-if="!current" class="inspector-empty">Send a request above to see discovery, messages, and responses here.</p>
        <template v-else>
          <div class="exchange-list" role="group" aria-label="Inspect an exchange"><button v-for="(item, index) in state.exchanges" :key="index" :aria-pressed="index === state.selectedExchange" @click="state.selectedExchange = index; copied = ''">{{ item.title }}</button></div>
          <div class="exchange-heading"><h3>{{ current.title }}</h3><button class="copy-button" @click="copyExchange">Copy exchange</button></div>
          <p class="exchange-explanation">{{ current.explanation }}</p>
          <span v-if="copied" class="copy-status" role="status">{{ copied }}</span>
          <div class="wire-columns"><div><h4>Personal agent sends</h4><pre tabindex="0" aria-label="Agent request"><code>{{ formatWire(current.request) }}</code></pre></div><div><h4>Restaurant returns</h4><pre tabindex="0" aria-label="Restaurant response"><code>{{ formatWire(current.response) }}</code></pre></div></div>
          <a class="spec-link" :href="SPEC + current.section" target="_blank" rel="noopener noreferrer">Read the relevant specification</a>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lunch-demo { --ink:#163e35; --muted:#52645d; --line:#d6ded7; --paper:#fffcf6; font-family:Arial,Helvetica,sans-serif; color:var(--ink); background:#f7f8f4; border:1px solid #c8d2c8; border-radius:20px; margin:40px 0; overflow:hidden; box-shadow:0 12px 45px #163e3509; }
.lunch-demo * { box-sizing:border-box; }
.lunch-demo p { color:inherit; font-size:1rem; line-height:1.55; margin:0; }
.lunch-demo button, .lunch-demo select { font:inherit; cursor:pointer; }
.lunch-demo button { transition:background .15s,color .15s; }
.lunch-demo button:focus-visible, .lunch-demo a:focus-visible, .lunch-demo select:focus-visible, .lunch-demo pre:focus-visible { outline:3px solid #b65b34; outline-offset:3px; }
.lunch-demo button:disabled { opacity:.55; cursor:default; }
.demo-header { padding:30px 32px 22px; display:flex; gap:20px; align-items:flex-start; justify-content:space-between; }
.demo-eyebrow { font-size:.75rem; text-transform:uppercase; letter-spacing:.12em; font-weight:700; color:#52645d; }
.lunch-demo h2 { font-family:Georgia,serif; font-size:2rem; line-height:1.2; margin:10px 0 10px; padding:0; border:0; color:var(--ink); letter-spacing:-.03em; }
.demo-header p { color:var(--muted); }
.simulation-label { background:#e6ede3; color:#385347; border-radius:5px; padding:6px 9px; font-size:.75rem; white-space:nowrap; }
.demo-task-picker { display:flex; gap:6px; padding:0 32px 24px; flex-wrap:wrap; }
.demo-task-picker button { padding:9px 16px; border:1px solid #ccd7cd; border-radius:30px; font-size:.875rem; background:transparent; color:var(--muted); }
.demo-task-picker button[aria-pressed=true] { color:#fff; background:var(--ink); border-color:var(--ink); }
.demo-task-picker button:hover { border-color:var(--ink); }
.demo-columns { display:grid; grid-template-columns:1.1fr 1fr; border-top:1px solid var(--line); }
.agent-side { padding:26px 28px; min-width:0; }
.panel-heading { display:flex; gap:10px; align-items:center; }
.panel-heading strong { display:block; font-size:.875rem; }
.panel-heading div>span { font-size:.75rem; color:var(--muted); }
.agent-avatar { width:37px; height:37px; display:grid; place-items:center; background:#dce7dc; border-radius:50%; font-family:Georgia,serif; font-size:1.6rem; font-style:italic; }
.demo-intent { padding-top:25px; }
.budget-label { display:flex; align-items:center; justify-content:space-between; font-size:.875rem; color:var(--muted); margin-bottom:16px; }
.budget-label select { appearance:none; padding:8px 36px 8px 12px; border:1px solid #b8c5ba; border-radius:8px; color:var(--ink); background:var(--paper) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='m1 1 5 5 5-5' fill='none' stroke='%23163e35' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 12px center; }
.lunch-demo .intent-text { font-size:1.2rem; line-height:1.65; background:#e8eee5; border-radius:14px 14px 3px 14px; padding:22px; margin-bottom:22px; }
.primary-action { background:var(--ink); color:#fff; border:1px solid var(--ink); border-radius:8px; padding:11px 18px; font-size:.875rem!important; font-weight:700!important; }
.primary-action:hover { background:#245e4e; }
.lunch-demo .demo-small { color:var(--muted); font-size:.8125rem; line-height:1.5; margin-top:14px; }
.conversation { display:flex; flex-direction:column; gap:18px; margin:24px 0 18px; max-height:320px; overflow:auto; scrollbar-width:thin; }
.chat-message { padding:0 10px 0 0; }
.chat-message>span { font-size:.75rem; font-weight:700; color:var(--muted); display:block; margin-bottom:6px; }
.chat-message.you { background:#e8eee5; border-radius:12px 12px 3px 12px; padding:14px; margin-left:18px; }
.chat-message p { font-size:.9375rem; }
.decision-card { border:1px solid #c1d0c0; background:#fffefa; border-radius:12px; padding:20px; }
.decision-kicker { color:#61705f; font-size:.75rem; text-transform:uppercase; letter-spacing:.06em; font-weight:700; }
.lunch-demo h3 { font-size:1.12rem; margin:10px 0 12px; line-height:1.35; color:var(--ink); }
.decision-card p { font-size:.9375rem; }
.permission { padding:12px 0; display:flex; flex-wrap:wrap; gap:7px; align-items:center; font-size:.8125rem; border-bottom:1px solid var(--line); }
.permission code { font-size:.8125rem; background:#edf2eb; color:var(--ink); }
.decision-actions { display:flex; align-items:center; gap:16px; margin-top:18px; flex-wrap:wrap; }
.text-action { text-decoration:underline; text-underline-offset:4px; color:var(--muted); font-size:.875rem!important; padding:6px 0; background:transparent; }
.text-action:hover { color:var(--ink); }
.order-details { margin:18px 0 0; font-size:.875rem; }
.order-details>div { display:flex; justify-content:space-between; gap:14px; margin:10px 0; }
.order-details dt { color:var(--muted); }
.order-details dd { text-align:right; margin:0; }
.order-details .order-total { border-top:1px solid var(--line); padding-top:14px; font-weight:700; font-size:1.25rem; }
.lunch-demo .demo-notice { margin-top:14px; font-size:.875rem; color:#743c21; background:#faead8; padding:10px 12px; border-radius:6px; }
.receipt-card { padding:20px; background:#e5efdf; border-radius:10px; }
.receipt-card p { font-size:.875rem; margin-bottom:15px; }
.secondary-action { padding:10px 14px; border:1px solid #839783; border-radius:6px; font-size:.875rem!important; background:transparent; }
.secondary-action:hover { background:#d3e2cb; }
.restaurant-side { background:#edf0e9; padding:28px; border-left:1px solid var(--line); min-width:0; }
.menu-sheet { background:var(--paper); border:1px solid #dedecf; padding:25px 22px 18px; box-shadow:0 5px 13px #344c3510; border-radius:3px; }
.menu-wordmark { display:flex; align-items:center; gap:10px; justify-content:center; font-family:Georgia,serif; font-size:1.5rem; }
.menu-wordmark svg { width:34px; height:34px; flex-shrink:0; }
.menu-subtitle { text-align:center; font-family:Georgia,serif; font-size:1.15rem; margin:20px 0 8px; padding-bottom:18px; border-bottom:1px solid #dcdccc; }
.menu-subtitle span { font-family:Arial,Helvetica,sans-serif; font-size:.75rem; color:#6b6d5f; }
.menu-dish { display:flex; justify-content:space-between; gap:10px; padding:16px 0; border-bottom:1px solid #e6e5d8; }
.menu-dish strong { font-family:Georgia,serif; font-size:1.125rem; font-weight:400; }
.menu-dish span { display:block; color:#666e60; font-size:.8125rem; line-height:1.4; margin-top:6px; }
.menu-dish b { white-space:nowrap; font-size:.9375rem; font-weight:400; }
.menu-dish em { color:#476344; font-size:.75rem; font-style:normal; display:block; margin-top:6px; }
.restaurant-state { padding-top:12px; font-size:.8125rem; }
.restaurant-state>div { display:flex; justify-content:space-between; gap:8px; align-items:center; margin:6px 0; }
.restaurant-state span { color:var(--muted); }
.restaurant-state strong { font-weight:500; }
.restaurant-state .order-count { font-size:1.35rem; }
.experiment-controls { padding-top:18px; }
.experiment-controls h3 { font-size:.9375rem; margin:4px 0 8px; }
.experiment-controls p { font-size:.875rem; color:var(--muted); margin-bottom:12px; }
.experiment-button { display:block; text-align:left; width:100%; padding:11px 13px; border:1px solid #c4cdbf; background:#f8faf4; margin-top:8px; border-radius:7px; font-size:.875rem!important; color:var(--ink); }
.experiment-button span { display:block; font-size:.75rem; color:var(--muted); margin-top:3px; }
.experiment-button:not(:disabled):hover { background:#fff; border-color:#69836b; }
.demo-state-bar { display:flex; gap:12px; justify-content:space-between; align-items:center; padding:13px 28px; border-top:1px solid var(--line); background:#eff3ea; font-size:.875rem; }
.inspector-wrap { border-top:1px solid #c8d2c8; background:#112d28; color:#f0f5ef; }
.inspector-toggle { display:flex; width:100%; justify-content:space-between; text-align:left; align-items:center; gap:16px; padding:20px 28px; font-size:.875rem!important; color:inherit; background:none; }
.inspector-toggle>span { display:flex; gap:10px; align-items:center; }
.code-mark { font-family:monospace; color:#a1c9b0; font-size:1.1rem; }
.inspector-toggle>span:last-child { color:#bcd3c4; font-size:.8125rem; }
.request-count { padding:2px 6px; border-radius:4px; background:#2c4b3f; }
.request-inspector { padding:0 24px 24px; }
.lunch-demo .inspector-note { color:#b8cabe; font-size:.8125rem; max-width:76ch; }
.lunch-demo .inspector-empty { padding:28px 0 10px; color:#e0e9df; }
.exchange-list { display:flex; flex-wrap:wrap; gap:6px; padding:20px 0 10px; }
.exchange-list button { padding:7px 10px; border:1px solid #4f6b5b; border-radius:5px; color:#c7d8cb; font-size:.8125rem!important; text-align:left; background:none; }
.exchange-list button[aria-pressed=true] { background:#dcebd8; border-color:#dcebd8; color:#153b2a; }
.exchange-heading { display:flex; justify-content:space-between; gap:14px; align-items:center; }
.exchange-heading h3 { color:#f4f8ef; font-size:1rem; }
.copy-button { color:#bdd7c4; font-size:.8125rem!important; text-decoration:underline; text-underline-offset:4px; background:none; }
.copy-status { display:block; color:#c3dfca; font-size:.8125rem; margin:8px 0; }
.lunch-demo .exchange-explanation { color:#c0d0c3; font-size:.875rem; }
.wire-columns { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin:18px 0; }
.wire-columns>div { min-width:0; }
.lunch-demo h4 { font-size:.75rem; text-transform:uppercase; letter-spacing:.07em; margin:0 0 10px; color:#a8c7b1; }
.wire-columns pre { padding:16px; background:#0b211d; border:1px solid #385347; border-radius:8px; overflow:auto; max-height:420px; margin:0; line-height:1.6; }
.wire-columns code { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:.8125rem; color:#e0eee0; background:none; padding:0; border-radius:0; }
.lunch-demo .spec-link { font-size:.8125rem; color:#c5dfb6; text-underline-offset:4px; }
@media(max-width:760px) {
  .demo-header { padding:24px 20px 18px; display:block; }
  .simulation-label { display:inline-block; margin-top:14px; }
  .lunch-demo h2 { font-size:1.7rem; }
  .demo-task-picker { padding:0 20px 20px; gap:5px; }
  .demo-task-picker button { font-size:.8125rem; padding:8px 11px; }
  .demo-columns { grid-template-columns:1fr; }
  .agent-side { padding:22px 20px; }
  .restaurant-side { border-left:0; border-top:1px solid var(--line); padding:22px 20px; }
  .menu-sheet { max-width:480px; margin:auto; }
  .conversation { max-height:280px; }
  .demo-state-bar { padding:12px 20px; }
  .inspector-toggle { padding:18px 20px; flex-wrap:wrap; }
  .request-inspector { padding:0 16px 20px; }
  .wire-columns { grid-template-columns:1fr; }
  .order-details>div { flex-wrap:wrap; }
}
@media(prefers-reduced-motion:reduce) { .lunch-demo button { transition:none; } }
</style>
