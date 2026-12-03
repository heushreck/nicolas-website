<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { WALKTHROUGH, formatWire, SPEC } from './support-demo.mjs';
const index = ref(0);
const exchangeIndex = ref(0);
const conversation = ref(null);
const stageHeading = ref(null);
const step = computed(() => WALKTHROUGH[index.value]);
const exchange = computed(() => step.value.exchanges[exchangeIndex.value]);
function go(value) {
  index.value = Math.max(0, Math.min(value, WALKTHROUGH.length - 1));
  exchangeIndex.value = step.value.defaultExchange || 0;
}
watch(index, async () => {
  await nextTick();
  if (conversation.value) conversation.value.scrollTop = conversation.value.scrollHeight;
  stageHeading.value?.scrollIntoView({ block: 'start' });
  stageHeading.value?.focus({ preventScroll: true });
});
</script>

<template>
  <section id="support-demo" class="support-demo" aria-labelledby="demo-title">
    <header class="demo-header">
      <div class="demo-kicker">A spilled pho · A personal agent · A refund</div>
      <h2 id="demo-title">Follow the soup.</h2>
      <p>One case, from finding the company to getting a result. The messages and protocol sit side by side.</p>
      <span class="simulation-label">Scripted walkthrough · Fictional service · No network requests</span>
    </header>
    <nav class="step-navigation" aria-label="Walkthrough steps">
      <button v-for="(item, position) in WALKTHROUGH" :key="item.id" :aria-current="index === position ? 'step' : undefined" :class="{ visited: position < index }" @click="go(position)"><span>{{ position + 1 }}</span>{{ item.label }}</button>
    </nav>
    <div ref="stageHeading" class="step-heading" tabindex="-1" aria-live="polite">
      <span class="step-count">{{ index + 1 }} / {{ WALKTHROUGH.length }}</span>
      <h3>{{ step.title }}</h3>
      <p>{{ step.explanation }}</p>
    </div>
    <div class="demo-footer">
      <button class="back-action" :disabled="index === 0" @click="go(index - 1)">Back</button>
      <span>All waits and outcomes are simulated.</span>
      <button v-if="step.next && !step.consent" class="primary-action" @click="go(index + 1)">{{ step.next }}</button>
      <span v-else-if="step.consent" class="consent-hint">Use the consent button to continue.</span>
      <button v-else class="primary-action" @click="go(0)">Read it again</button>
    </div>
    <div class="demo-columns">
      <div class="story-panel">
        <h4>{{ step.cards ? 'What the agent learns' : step.id === 'discovery' ? 'Two advertised routes' : 'The conversation' }}</h4>
        <div v-if="step.id === 'discovery'" class="route-cards">
          <article><span>Public help API</span><strong>Read the delivery FAQs</strong><p>Useful information, available before connecting my account.</p><code>apis[0].url</code></article>
          <article><span>Company support agent</span><strong>Discuss a damaged order</strong><p>A conversation endpoint for requests that need review.</p><code>agent.protocols[0].endpoint</code></article>
        </div>
        <div v-else-if="step.cards" class="faq-cards"><article v-for="faq in step.cards" :key="faq.question"><strong>{{ faq.question }}</strong><p>{{ faq.answer }}</p></article></div>
        <div v-else-if="step.consent" class="consent-card">
          <span class="demo-kicker">Simulated company sign-in page</span><h4>Allow Borough Delivery access?</h4>
          <ul><li v-for="scope in step.scopeDescriptions" :key="scope">{{ scope }}</li></ul>
          <p>Only proceed if you want to grant this access. Here, the button simply advances the example.</p>
          <button class="primary-action" @click="go(index + 1)">{{ step.next }}</button>
        </div>
        <div v-else ref="conversation" class="conversation" role="log" aria-label="Support conversation and private messages" tabindex="0">
          <article v-for="(message, position) in step.messages" :key="position" :class="['message', message.kind]">
            <span>{{ message.speaker }}</span><p>{{ message.text }}</p>
          </article>
        </div>
        <ul v-if="step.context" class="starting-context"><li v-for="fact in step.context" :key="fact">{{ fact }}</li></ul>
        <div class="takeaway"><span>What matters here</span><p>{{ step.takeaway }}</p></div>
        <div v-if="index >= 3" class="state-strip"><span>{{ step.scopes.length ? 'Account connected' : 'No account access' }}</span><span>{{ step.closed ? 'Conversation closed' : step.handoff === 'pending' ? 'Human handoff pending' : step.responder === 'human' ? 'Human support' : 'Company agent' }}</span></div>
      </div>
      <div class="technical-panel">
        <div class="technical-heading"><h4>What the agent sees &amp; sends</h4><span>{{ exchange ? 'Illustrative traffic' : 'Local context' }}</span></div>
        <div v-if="step.exchanges.length > 1" class="exchange-picker" role="group" aria-label="Exchanges in this step"><button v-for="(item, position) in step.exchanges" :key="item.label" :aria-pressed="exchangeIndex === position" @click="exchangeIndex = position">{{ item.label }}</button></div>
        <template v-if="exchange">
          <p class="wire-note">{{ exchange.note }}</p>
          <div class="wire-block"><h5>Agent sends</h5><pre tabindex="0" aria-label="Agent request"><code>{{ formatWire(exchange.request) }}</code></pre></div>
          <div class="wire-block"><h5>Company returns</h5><pre tabindex="0" aria-label="Company response"><code>{{ formatWire(exchange.response) }}</code></pre></div>
          <a :href="SPEC + '#' + exchange.section" target="_blank" rel="noopener noreferrer">Relevant Poppy specification</a>
        </template>
        <template v-else>
          <p class="wire-note">{{ step.consent ? 'These are the requested scopes, not a token. The next step shows the simulated grant and the authenticated message.' : 'The personal agent has this task context before it contacts the company. This is illustrative local data, not a Poppy request.' }}</p>
          <pre tabindex="0" aria-label="Local task context"><code>{{ JSON.stringify(step.localPayload, null, 2) }}</code></pre>
          <p class="wire-note">{{ step.consent ? 'A signed Poppy-Session identifies the session; an OAuth access token grants the approved account access. Neither goes into the chat text.' : 'The order reference is known. A photo is not. Context is useful only if the agent preserves that distinction.' }}</p>
        </template>
      </div>
    </div>

  </section>
</template>

<style scoped>
.support-demo { --ink:#163e35; --muted:#52645d; --line:#ccd6cc; font-family:Arial,Helvetica,sans-serif; color:var(--ink); background:#f7f8f4; border:1px solid var(--line); border-radius:18px; margin:40px 0; overflow:clip; }
.support-demo * { box-sizing:border-box; }
.support-demo p { color:inherit; font-size:1rem; line-height:1.6; margin:0; }
.support-demo button { font:inherit; cursor:pointer; }
.support-demo :is(button,a,[tabindex]):focus-visible { outline:3px solid #b65b34; outline-offset:3px; }
.demo-header { padding:28px 28px 22px; }
.demo-kicker,.step-count { font-size:.75rem; letter-spacing:.07em; text-transform:uppercase; font-weight:700; color:var(--muted); }
.support-demo h2 { font-family:Georgia,serif; font-size:2.4rem; line-height:1.15; margin:10px 0 12px; padding:0; border:0; color:var(--ink); font-weight:400; letter-spacing:-.03em; }
.demo-header p { color:var(--muted); max-width:650px; }
.simulation-label { display:inline-block; margin-top:15px; border-radius:5px; background:#e6ede3; padding:6px 9px; font-size:.75rem; }
.step-navigation { display:flex; flex-wrap:wrap; gap:7px; padding:0 28px 22px; }
.step-navigation button { display:flex; gap:7px; align-items:center; padding:8px 11px; border:1px solid #b8c8b9; border-radius:6px; background:transparent; color:var(--muted); font-size:.875rem; }
.step-navigation button span { font-size:.75rem; opacity:.8; }
.step-navigation button.visited { background:#e7eee2; }
.step-navigation button[aria-current=step] { background:var(--ink); color:#fff; border-color:var(--ink); }
.step-heading { scroll-margin-top:80px; padding:22px 28px; border-block:1px solid var(--line); background:#e7eee2; }
.support-demo h3 { font-family:Georgia,serif; color:var(--ink); font-size:1.7rem; font-weight:400; line-height:1.25; margin:8px 0 12px; }
.step-heading p { max-width:830px; }
.demo-columns { display:grid; grid-template-columns:.9fr 1.1fr; }
.story-panel,.technical-panel { padding:24px; min-width:0; }
.support-demo h4 { font-size:.875rem; font-weight:700; margin:0 0 18px; color:inherit; line-height:1.4; }
.conversation { display:flex; flex-direction:column; gap:14px; max-height:610px; overflow:auto; padding:2px 8px 2px 2px; scrollbar-width:thin; }
.message { padding:14px; border-radius:10px; background:#e2ebdd; margin-left:20px; }
.message>span { display:block; font-size:.8125rem; font-weight:700; margin-bottom:7px; }
.message p { font-size:1rem; }
.message.company { background:#fffefa; border:1px solid #d5dece; margin-left:0; margin-right:20px; }
.message.human { background:#fff1df; border:1px solid #d6b890; margin-left:0; margin-right:20px; }
.message.you,.message.private { background:#fff; border:1px dashed #94a893; margin:0; }
.message.private>span { color:#78502b; }
.starting-context { padding-left:20px; margin:22px 0; color:var(--muted); font-size:.875rem; line-height:1.6; }
.starting-context li { margin:7px 0; }
.takeaway { margin-top:24px; border-top:1px solid var(--line); padding-top:18px; }
.takeaway>span { font-size:.75rem; font-weight:700; text-transform:uppercase; letter-spacing:.05em; }
.takeaway p { margin-top:8px; font-size:.9375rem; color:var(--muted); }
.state-strip { display:flex; flex-wrap:wrap; gap:7px; margin-top:18px; }
.state-strip span { padding:5px 8px; border:1px solid #c0cfbc; border-radius:4px; font-size:.75rem; }
.route-cards,.faq-cards { display:grid; gap:16px; }
.route-cards article,.faq-cards article { background:#fffefa; border:1px solid var(--line); border-radius:10px; padding:18px; }
.route-cards span { display:block; font-size:.75rem; color:var(--muted); margin-bottom:10px; }
.route-cards strong,.faq-cards strong { font-size:1rem; line-height:1.4; display:block; }
.route-cards p,.faq-cards p { margin-top:9px; font-size:.9375rem; }
.route-cards code { display:block; margin-top:16px; font-size:.75rem; overflow-wrap:anywhere; color:var(--muted); }
.consent-card { background:#fffefa; border:1px solid #aec1a9; padding:22px; border-radius:10px; }
.consent-card h4 { margin:16px 0; font-size:1.1rem; }
.consent-card ul { padding-left:20px; line-height:1.6; }
.consent-card p { margin:16px 0; font-size:.9375rem; }
.technical-panel { background:#112d28; color:#e7f0e5; }
.technical-heading { display:flex; gap:12px; flex-wrap:wrap; justify-content:space-between; margin-bottom:16px; }
.technical-heading h4 { margin:0; }
.technical-heading>span { font-size:.75rem; color:#bcd3c4; }
.exchange-picker { display:flex; flex-wrap:wrap; gap:7px; margin-bottom:18px; }
.exchange-picker button { background:transparent; border:1px solid #65816b; color:#d5e5d6; border-radius:5px; padding:7px 10px; font-size:.8125rem; }
.exchange-picker button[aria-pressed=true] { background:#d8e9d4; color:#112d28; border-color:#d8e9d4; }
.support-demo .wire-note { font-size:.875rem; color:#bed1c2; margin-bottom:18px; }
.wire-block { margin-bottom:20px; }
.support-demo h5 { color:#b4cfb9; font-size:.75rem; font-weight:700; text-transform:uppercase; letter-spacing:.06em; margin:0 0 8px; }
.technical-panel pre { margin:0 0 18px; padding:15px; border:1px solid #3c5749; border-radius:7px; background:#0b211d; max-height:340px; overflow:auto; scrollbar-width:thin; }
.technical-panel code { font: .8125rem/1.6 ui-monospace,SFMono-Regular,Consolas,monospace; color:#e2efde; background:none; padding:0; white-space:pre-wrap; overflow-wrap:anywhere; }
.support-demo .technical-panel a { color:#c8dfb8; font-size:.8125rem; text-decoration:underline; text-underline-offset:3px; }
.primary-action { background:var(--ink); color:#fff; border:1px solid var(--ink); border-radius:7px; padding:11px 15px; font-size:.875rem!important; font-weight:700!important; text-align:left; }
.primary-action:hover { background:#245e4e; }
.demo-footer { position:sticky; top:64px; z-index:2; background:#f7f8f4; display:flex; gap:16px; align-items:center; justify-content:space-between; padding:18px 24px; border-top:1px solid var(--line); }
.demo-footer>span { font-size:.75rem; color:var(--muted); }
.back-action { background:none; color:var(--ink); border:1px solid #aebfac; border-radius:6px; padding:9px 13px; font-size:.875rem!important; }
.back-action:disabled { opacity:.4; cursor:default; }
@media(max-width:760px) {
  .demo-header,.step-heading { scroll-margin-top:80px; padding:22px 20px; }
  .support-demo h2 { font-size:2rem; }
  .support-demo h3 { font-size:1.5rem; }
  .step-navigation { padding:0 20px 20px; gap:6px; }
  .step-navigation button { font-size:.8125rem; padding:7px 9px; }
  .demo-columns { grid-template-columns:1fr; }
  .story-panel,.technical-panel { padding:22px 20px; }
  .conversation { max-height:420px; }
  .technical-panel pre { max-height:280px; }
  .demo-footer { padding:16px 20px; flex-wrap:wrap; }
  .demo-footer>.primary-action { width:100%; text-align:center; }
  .demo-footer>.consent-hint { width:100%; }
}
</style>
