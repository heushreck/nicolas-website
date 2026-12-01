<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { createSupportDemo, SCENARIOS, scenarioFor, startDemo, grantAccess, declineAccess, advance, answerQuestion, waitForSupport, joinHuman, recapForHuman, confirmCredit, noHumanAvailable, formatWire, SPEC } from './support-demo.mjs';

const state = reactive(createSupportDemo());
const inspectorOpen = ref(false);
const copied = ref('');
const transcript = ref(null);
const personalChat = ref(null);
const scenario = computed(() => scenarioFor(state));
const current = computed(() => state.exchanges[state.selectedExchange]);
const stage = computed(() => ({ idle: 'Give your agent a task', consent: 'Your permission is needed', conversation: 'The agents exchange details', 'user-question': 'Your agent needs one detail', waiting: 'Waiting for a support colleague', queued: 'Still waiting; no outcome yet', human: 'Alex has joined the conversation', 'human-review': 'Alex is reviewing the case', done: 'The company confirmed the result', declined: 'Account access wasn’t granted', unresolved: 'The case is still unresolved' }[state.phase]));
const nextAction = computed(() => ({
  idle: { label: 'Ask my agent', action: startDemo },
  conversation: { label: 'Let the agents continue', action: advance },
  waiting: { label: 'Wait for support · simulate 30 seconds', action: waitForSupport },
  queued: { label: 'A colleague joins · skip 2½ minutes', action: joinHuman },
  human: { label: 'Let my agent brief Alex', action: recapForHuman },
  'human-review': { label: 'Read Alex’s decision', action: confirmCredit },
}[state.phase]));
watch(() => [state.transcript.length, state.messages.length], async () => {
  await nextTick();
  for (const element of [transcript.value, personalChat.value]) if (element) element.scrollTop = element.scrollHeight;
});
function reset(task = state.task) {
  Object.assign(state, createSupportDemo(task, state.connected));
  copied.value = '';
}
function act(action) { copied.value = ''; action(state); }
async function copyExchange() {
  try {
    await navigator.clipboard.writeText(`${formatWire(current.value.request)}\n\n${formatWire(current.value.response)}`);
    copied.value = 'Copied';
  } catch { copied.value = 'Select the request text to copy it.'; }
}
</script>

<template>
  <section id="support-demo" class="support-demo" aria-labelledby="demo-title">
    <header class="demo-header">
      <span class="eyebrow">Try an agent-to-agent conversation</span>
      <h2 id="demo-title">Let your agent take it from here.</h2>
      <p>You give the task. Your agent talks to support, waits, and brings you the result.</p>
      <span class="simulation-label">Fictional service · Scripted locally · No real account access</span>
    </header>
    <div class="task-picker" role="group" aria-label="Choose a support task">
      <button v-for="(item, key) in SCENARIOS" :key="key" :aria-pressed="state.task === key" @click="reset(key)">{{ item.label }}</button>
    </div>
    <div class="action-bar">
      <span role="status">{{ stage }}</span>
      <button v-if="nextAction" class="primary-action" @click="act(nextAction.action)">{{ nextAction.label }} <span aria-hidden="true">→</span></button>
      <button v-else-if="['done', 'declined', 'unresolved'].includes(state.phase)" class="secondary-action" @click="reset()">Try again</button>
    </div>
    <div class="demo-columns">
      <div class="personal-panel">
        <div class="panel-heading"><span class="avatar" aria-hidden="true">you</span><div><h3>You and your agent</h3><span>The conversation you see</span></div></div>
        <template v-if="state.phase === 'idle'">
          <div class="task-message"><span>Your request</span><p>{{ scenario.prompt }}</p></div>
          <label class="connected-option"><input v-model="state.connected" type="checkbox"> My delivery account is already connected</label>
          <p class="small-note">This means your agent already has the scopes needed for this task, not just that you’re logged into the delivery website.</p>
        </template>
        <div v-else ref="personalChat" class="personal-chat" role="log" aria-label="You and your personal agent" aria-live="polite" tabindex="0">
          <div v-for="(message, index) in state.messages" :key="index" :class="['personal-message', message.who]"><span>{{ message.who === 'you' ? 'You' : 'Your personal agent' }}</span><p>{{ message.text }}</p></div>
        </div>
        <div v-if="state.phase === 'consent'" class="decision-card">
          <span class="eyebrow">Simulated company consent page</span><h3>Allow Borough Delivery access?</h3>
          <ul><li v-for="scope in scenario.scopes" :key="scope">{{ scope === 'orders:read' ? 'Read order details and receipts' : scope === 'support:write' ? 'Discuss your support case' : 'Update delivery instructions' }} <code>{{ scope }}</code></li></ul>
          <p class="small-note">You approve on the company’s page. Your agent uses access tokens; passwords don’t go into the conversation.</p>
          <div class="decision-actions"><button class="primary-action" @click="act(grantAccess)">Yes, allow demo access</button><button class="text-action" @click="act(declineAccess)">Not now</button></div>
        </div>
        <div v-if="state.phase === 'user-question'" class="decision-card">
          <h3>Did everything arrive?</h3><p>Your agent has the order and delivery times, but it can’t answer this for you.</p>
          <div class="decision-actions"><button class="primary-action" @click="answerQuestion(state, true)">Yes, everything arrived</button><button class="text-action" @click="answerQuestion(state, false)">I’m not sure</button></div>
        </div>
        <div v-if="['waiting','queued'].includes(state.phase)" class="waiting-note"><span aria-hidden="true">◷</span><div><strong>Your agent is holding the conversation.</strong><p>No need for you to keep a support window open.</p><button class="text-action" @click="act(noHumanAvailable)">Try the “no colleague available” outcome</button></div></div>
        <details class="task-context"><summary>Starting context for your agent</summary><ul><li v-for="fact in scenario.facts" :key="fact">{{ fact }}</li></ul><p>Invented task details for this simulation.</p></details>
      </div>
      <div class="company-panel">
        <div class="panel-heading"><span class="avatar company-avatar" aria-hidden="true">b</span><div><h3>Borough Delivery support</h3><span>The conversation your agent handles</span></div></div>
        <div v-if="state.phase === 'idle'" class="empty-transcript">
          <div class="participant-flow"><span>Your agent</span><b aria-hidden="true">↔</b><span>Company agent</span></div>
          <p>Follow the messages here. If a person joins, the conversation will identify them explicitly.</p>
          <p class="small-note">Borough Delivery is a fictional delivery platform. Its support policies and outcomes are examples.</p>
        </div>
        <template v-else>
          <div class="company-state" aria-live="polite"><span>{{ state.responder === 'human' ? 'Alex · human support' : 'Automated support' }}</span><span>{{ state.closed ? 'Closed' : state.handoff === 'pending' ? 'Handoff pending' : state.working ? 'Reply in progress' : 'Open' }}</span></div>
          <div ref="transcript" class="support-transcript" role="log" aria-label="Conversation between personal agent and company" aria-live="polite" tabindex="0">
            <template v-for="message in state.transcript" :key="message.id">
              <div v-if="message.notice" class="state-notice">{{ message.notice }}</div>
              <div v-else :class="['support-message', message.role === 'user' ? 'personal-agent' : message.author.type === 'human' ? 'human-support' : 'company-agent']">
                <span>{{ message.role === 'user' ? 'Your personal agent' : message.author.type === 'human' ? 'Alex · human support' : 'Borough Delivery · AI support' }}</span><p>{{ message.text }}</p>
              </div>
            </template>
          </div>
          <p v-if="state.phase === 'queued'" class="poll-note">No new messages after the simulated wait. The case is still open.</p>
        </template>
      </div>
    </div>
    <div class="demo-footer"><span>Step through at your own pace. All waiting is simulated.</span><button class="text-action" @click="reset()">Start over</button></div>
    <div class="inspector-wrap">
      <button class="inspector-toggle" :aria-expanded="inspectorOpen" aria-controls="support-inspector" @click="inspectorOpen = !inspectorOpen"><span><b aria-hidden="true">{ }</b> What does the agent send?</span><span>{{ inspectorOpen ? 'Hide' : 'Show' }} requests <span v-if="state.exchanges.length">· {{ state.exchanges.length }}</span></span></button>
      <div v-if="inspectorOpen" id="support-inspector" class="request-inspector">
        <p class="inspector-note">Illustrative Poppy 1.0 traffic. OAuth and signatures are placeholders; no HTTP requests are made.</p>
        <p v-if="!current" class="inspector-empty">Start the task to inspect discovery, consent, messages, and conversation events.</p>
        <template v-else>
          <label class="exchange-select">Inspect an exchange<select v-model.number="state.selectedExchange" @change="copied = ''"><option v-for="(item,index) in state.exchanges" :key="index" :value="index">{{ index + 1 }}. {{ item.title }}</option></select></label>
          <div class="exchange-heading"><h3>{{ current.title }}</h3><button class="copy-button" @click="copyExchange">Copy</button></div>
          <p class="exchange-explanation">{{ current.explanation }}</p><span v-if="copied" class="copy-status" role="status">{{ copied }}</span>
          <div class="wire-columns"><div><h4>Personal agent sends</h4><pre tabindex="0" aria-label="Agent request"><code>{{ formatWire(current.request) }}</code></pre></div><div><h4>Company returns</h4><pre tabindex="0" aria-label="Company response"><code>{{ formatWire(current.response) }}</code></pre></div></div>
          <a class="spec-link" :href="SPEC + '#' + current.section" target="_blank" rel="noopener noreferrer">Read the relevant specification</a>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.support-demo { --ink:#163e35; --muted:#52645d; --line:#d6ded7; font-family:Arial,Helvetica,sans-serif; color:var(--ink); background:#f7f8f4; border:1px solid #c8d2c8; border-radius:20px; margin:40px 0; overflow:hidden; }
.support-demo * { box-sizing:border-box; }
.support-demo p { color:inherit; font-size:.9375rem; line-height:1.6; margin:0; }
.support-demo button,.support-demo select { font:inherit; cursor:pointer; }
.support-demo :is(button,a,select,input,[tabindex]):focus-visible { outline:3px solid #b65b34; outline-offset:3px; }
.demo-header { padding:30px 30px 20px; }
.eyebrow { font-size:.7rem; text-transform:uppercase; letter-spacing:.1em; font-weight:700; color:var(--muted); }
.support-demo h2 { font-family:Georgia,serif; font-size:2rem; line-height:1.2; margin:10px 0 12px; padding:0; border:0; color:var(--ink); font-weight:400; letter-spacing:-.03em; }
.demo-header p { color:var(--muted); }
.simulation-label { display:inline-block; margin-top:16px; border-radius:5px; background:#e6ede3; padding:6px 9px; font-size:.75rem; }
.task-picker { display:flex; flex-wrap:wrap; gap:7px; padding:0 30px 24px; }
.task-picker button { padding:9px 14px; border:1px solid #bccbbd; border-radius:30px; background:none; color:var(--ink); font-size:.8125rem; }
.task-picker button[aria-pressed=true] { color:white; background:var(--ink); border-color:var(--ink); }
.task-picker button:hover { border-color:var(--ink); }
.action-bar { display:flex; gap:16px; justify-content:space-between; align-items:center; padding:16px 30px; background:#e7eee2; border-block:1px solid var(--line); font-size:.875rem; }
.primary-action { background:var(--ink); color:#fff; border:1px solid var(--ink); border-radius:7px; padding:11px 15px; font-size:.8125rem!important; font-weight:700!important; text-align:left; }
.primary-action:hover { background:#245e4e; }
.secondary-action { border:1px solid #8a9e8a; border-radius:7px; padding:10px 15px; background:transparent; color:var(--ink); font-size:.8125rem!important; }
.text-action { text-decoration:underline; text-underline-offset:4px; color:var(--muted); font-size:.8125rem!important; padding:6px 0; background:none; text-align:left; }
.demo-columns { display:grid; grid-template-columns: .9fr 1.1fr; }
.personal-panel,.company-panel { padding:24px; min-width:0; }
.company-panel { background:#eef1e9; border-left:1px solid var(--line); }
.panel-heading { display:flex; gap:12px; align-items:center; margin-bottom:22px; }
.support-demo h3 { font-size:.9375rem; line-height:1.4; margin:0 0 5px; color:var(--ink); }
.panel-heading div>span { font-size:.75rem; color:var(--muted); }
.avatar { display:grid; place-items:center; width:38px; height:38px; flex-shrink:0; border-radius:50%; font-size:.75rem; background:#e0e9dc; }
.company-avatar { font-family:Georgia,serif; font-size:1.5rem; color:white; background:var(--ink); }
.task-message { border-radius:12px 12px 3px 12px; padding:18px; background:#e6ede1; }
.task-message>span,.personal-message>span,.support-message>span { display:block; font-size:.7rem; font-weight:700; margin-bottom:7px; color:#52645d; }
.connected-option { display:flex; align-items:flex-start; gap:9px; margin:22px 0 9px; font-size:.8125rem; line-height:1.5; cursor:pointer; }
.connected-option input { margin-top:3px; width:16px; height:16px; flex-shrink:0; accent-color:var(--ink); }
.support-demo .small-note { font-size:.75rem; color:var(--muted); line-height:1.5; }
.personal-chat { max-height:330px; overflow:auto; display:flex; flex-direction:column; gap:18px; padding-right:8px; scrollbar-width:thin; }
.personal-message.you { background:#e6ede1; padding:14px; border-radius:10px 10px 3px 10px; }
.personal-message p { font-size:.875rem; }
.decision-card { background:#fffefa; border:1px solid #c1d0c0; padding:18px; border-radius:12px; margin-top:22px; }
.decision-card h3 { margin:10px 0; }
.decision-card ul { margin:12px 0 16px; padding-left:18px; }
.decision-card li { font-size:.8125rem; margin-bottom:10px; line-height:1.4; }
.decision-card code { display:block; width:fit-content; font-size:.7rem; background:#edf1e8; color:var(--muted); padding:2px 4px; margin-top:4px; }
.decision-actions { display:flex; flex-wrap:wrap; align-items:center; gap:10px 16px; margin-top:18px; }
.task-context { margin-top:24px; font-size:.75rem; color:var(--muted); border-top:1px solid var(--line); padding-top:14px; }
.task-context summary { cursor:pointer; }
.task-context ul { padding-left:18px; margin:12px 0; }
.task-context li { margin:6px 0; }
.task-context p { font-size:.75rem; }
.waiting-note { display:flex; gap:12px; background:#e6ede1; padding:16px; border-radius:10px; margin-top:22px; font-size:.8125rem; }
.waiting-note>span { font-size:1.5rem; }
.waiting-note p { font-size:.8125rem; margin:6px 0; }
.empty-transcript { padding:24px 8px; }
.participant-flow { display:flex; flex-wrap:wrap; align-items:center; gap:12px; margin:10px 0 26px; font-size:.8125rem; }
.participant-flow span { padding:12px; background:#fffcf6; border:1px solid #cad6c6; border-radius:7px; }
.empty-transcript p { margin-bottom:18px; }
.company-state { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:18px; font-size:.7rem; color:#45604d; }
.company-state>span { padding:5px 8px; border:1px solid #c4d2bf; border-radius:4px; }
.support-transcript { display:flex; flex-direction:column; gap:16px; max-height:610px; overflow:auto; padding-right:9px; scrollbar-width:thin; }
.support-message { padding:14px; border-radius:10px; }
.support-message p { font-size:.875rem; }
.support-message.personal-agent { margin-left:28px; background:#dde8d7; }
.support-message.company-agent { margin-right:28px; background:#fffcf6; border:1px solid #dae0d2; }
.support-message.human-support { margin-right:28px; background:#fff4e6; border:1px solid #d5bda0; }
.support-message.human-support>span { color:#78502b; }
.state-notice { text-align:center; font-size:.75rem; padding:8px; color:#617057; border-block:1px dashed #b6c4ac; }
.support-demo .poll-note { padding-top:16px; font-size:.8125rem; color:var(--muted); }
.demo-footer { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 24px; border-top:1px solid var(--line); font-size:.75rem; color:var(--muted); }
.inspector-wrap { background:#112d28; color:#f0f5ef; }
.inspector-toggle { display:flex; width:100%; justify-content:space-between; text-align:left; align-items:center; gap:16px; padding:20px 24px; color:inherit; font-size:.875rem!important; background:none; }
.inspector-toggle b { color:#a1c9b0; margin-right:9px; }
.inspector-toggle>span:last-child { color:#bcd3c4; font-size:.75rem; }
.request-inspector { padding:0 24px 24px; }
.support-demo .inspector-note { color:#b8cabe; font-size:.75rem; }
.support-demo .inspector-empty { padding-top:22px; color:#dae8d8; }
.exchange-select { display:block; font-size:.75rem; color:#c0d0c3; margin-top:20px; }
.exchange-select select { display:block; width:100%; margin-top:8px; border:1px solid #63816d; padding:10px; color:#e4eedf; background:#193d32; border-radius:6px; font-size:.8125rem; }
.exchange-heading { display:flex; justify-content:space-between; gap:14px; margin-top:24px; }
.exchange-heading h3 { color:#f4f8ef; font-size:1rem; }
.copy-button { color:#bdd7c4; font-size:.75rem!important; text-decoration:underline; background:none; }
.copy-status { display:block; color:#c3dfca; font-size:.75rem; margin:8px 0; }
.support-demo .exchange-explanation { color:#c0d0c3; font-size:.8125rem; margin-top:8px; }
.wire-columns { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin:20px 0; }
.wire-columns>div { min-width:0; }
.support-demo h4 { font-size:.7rem; text-transform:uppercase; letter-spacing:.07em; margin:0 0 10px; color:#a8c7b1; }
.wire-columns pre { padding:14px; background:#0b211d; border:1px solid #385347; border-radius:8px; overflow:auto; max-height:420px; margin:0; line-height:1.6; }
.wire-columns code { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:.75rem; color:#e0eee0; background:none; padding:0; }
.support-demo .spec-link { font-size:.75rem; color:#c5dfb6; text-underline-offset:4px; }
@media(max-width:760px) {
  .demo-header { padding:24px 20px 18px; }
  .support-demo h2 { font-size:1.7rem; }
  .task-picker { padding:0 20px 20px; }
  .action-bar { padding:16px 20px; flex-wrap:wrap; }
  .demo-columns,.wire-columns { grid-template-columns:1fr; }
  .personal-panel,.company-panel { padding:22px 20px; }
  .company-panel { border-left:0; border-top:1px solid var(--line); }
  .personal-chat { max-height:280px; }
  .support-transcript { max-height:480px; }
  .demo-footer { padding:12px 20px; }
  .inspector-toggle { padding:18px 20px; flex-wrap:wrap; }
  .request-inspector { padding:0 16px 20px; }
}
</style>
