<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { CONVERSATION, formatWire, SPEC } from './support-demo.mjs';
const index = ref(0);
const protocolOpen = ref(false);
const messages = ref(null);
const wire = ref(null);
const scene = computed(() => CONVERSATION[index.value]);
const exchange = computed(() => scene.value.exchanges[scene.value.featuredExchange]);
function go(value) {
  index.value = Math.max(0, Math.min(value, CONVERSATION.length - 1));
}
watch(index, async () => {
  protocolOpen.value = false;
  await nextTick();
  if (messages.value) messages.value.scrollTop = 0;
  if (wire.value) wire.value.scrollTop = 0;
});
</script>

<template>
  <section id="support-demo" class="support-demo" aria-label="Example delivery support conversation">
    <div class="scene-intro" aria-live="polite"><h3><span class="step-number">{{ index + 1 }}/{{ CONVERSATION.length }}</span>{{ scene.title }}</h3><p>{{ scene.note }}</p></div>
    <div class="conversation-columns">
      <div class="chat-panel">
        <div class="panel-label">The conversation</div>
        <div ref="messages" class="messages" role="log" aria-label="Messages in this part of the conversation" tabindex="0">
          <article v-for="(message, position) in scene.messages" :key="index + '-' + position" :class="['message', message.kind]"><span>{{ message.speaker }}</span><p>{{ message.text }}</p></article>
        </div>
        <div :class="['action-panel', scene.actor]" :aria-label="scene.actor === 'human' ? 'Your action is needed' : 'No customer action needed'">
          <template v-if="scene.id === 'connect'">
            <span class="action-owner">Your action · Account permission</span>
            <strong>Connect my delivery account</strong>
            <p>My agent sends me a link to sign in and give it access.</p>
            <div class="scopes"><code>orders:read</code> Read your order<br><code>support:write</code> Discuss the refund</div>
          </template>
          <template v-else-if="scene.id === 'question'">
            <span class="action-owner">Your action · Reply to your agent</span>
            <strong>Did you take a photo?</strong>
            <p>Your agent needs this detail from you before it can continue.</p>
          </template>
          <template v-else-if="scene.actor === 'agent'">
            <p>The agent waits for support and follows up with Alex.</p>
          </template>
          <template v-else>
            <span class="action-owner">Your agent has finished</span>
            <strong>You receive the confirmation</strong>
            <p>The refund is issued; your agent closes the conversation.</p>
          </template>
          <div class="action-controls">
            <button v-if="scene.next" :class="scene.actor === 'human' ? 'human-action' : 'demo-action'" @click="go(index + 1)">{{ scene.next }}</button>
            <button v-else class="demo-action" @click="go(0)">Replay demo</button>
          </div>
        </div>
      </div>
      <div :class="['protocol-panel', { 'is-open': protocolOpen }]">
        <div class="panel-label protocol-heading">Request and response</div>
        <button class="protocol-toggle" :aria-expanded="protocolOpen" aria-controls="protocol-details" @click="protocolOpen = !protocolOpen">
          <span>{{ protocolOpen ? 'Hide' : 'View' }} request and response</span><span aria-hidden="true">{{ protocolOpen ? '−' : '+' }}</span>
        </button>
        <div id="protocol-details" class="protocol-details">
          <p class="exchange-label">{{ exchange.label }}</p>
          <div ref="wire" class="wire" tabindex="0" aria-label="Request and response for this part of the conversation">
            <p class="wire-note">{{ exchange.note }}</p>
            <h4>Agent sends</h4><pre><code>{{ formatWire(exchange.request) }}</code></pre>
            <h4>Company returns</h4><pre><code>{{ formatWire(exchange.response) }}</code></pre>
            <a :href="SPEC + '#' + exchange.section" target="_blank" rel="noopener noreferrer">Poppy specification</a>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.support-demo { --ink:#163e35; --line:#ccd6cc; margin:32px 0; border:1px solid var(--line); border-radius:12px; background:#f7f8f4; color:var(--ink); overflow:hidden; font-family:var(--vp-font-family-base); }
.support-demo * { box-sizing:border-box; }
.support-demo p { color:inherit; font-size:1.125rem; line-height:1.5; margin:0; }
.support-demo button { font:inherit; cursor:pointer; }
.support-demo :is(button,a,[tabindex]):focus-visible { outline:3px solid #b65b34; outline-offset:3px; }
.scene-intro { padding:18px 22px; }
.support-demo h3 { font:600 1.25rem/1.35 var(--vp-font-family-base); margin:0 0 6px; color:var(--ink); }
.scene-intro h3 { display:flex; align-items:baseline; gap:12px; }
.step-number { flex:none; font-size:1rem; font-variant-numeric:tabular-nums; color:#52645d; }
.scene-intro p { font-size:1rem; color:#52645d; }
.conversation-columns { display:grid; grid-template-columns:1fr 1fr; }
.chat-panel,.protocol-panel { min-width:0; padding:20px; border-top:1px solid var(--line); }
.protocol-panel { background:#112d28; color:#e4efdf; }
.panel-label { font-size:1rem; font-weight:600; margin-bottom:14px; display:flex; gap:10px; justify-content:space-between; }
.messages { height:355px; overflow:auto; padding:3px 8px 3px 3px; scrollbar-width:thin; }
.message { margin:0 0 14px 14px; padding:12px; border-radius:10px; background:#e2ebdd; }
.message>span { display:block; font-size:.9375rem; font-weight:600; margin-bottom:5px; }
.message.company { background:#fffefa; border:1px solid #d5dece; margin-left:0; margin-right:14px; }
.message.human { background:#fff1df; border:1px solid #d6b890; margin-left:0; margin-right:14px; }
.message.you,.message.private { background:white; border:1px dashed #94a893; margin-left:0; }
.message.private>span { color:#78502b; }
.action-panel { display:flex; flex-direction:column; min-height:225px; margin-top:16px; padding:14px 16px; border-top:2px solid #aebdaf; background:#edf1e9; }
.action-panel.human { border-top:3px solid #9a5829; background:#fff1df; }
.action-panel.agent { min-height:0; }
.action-owner { display:block; font-size:.875rem; font-weight:600; color:#52645d; margin-bottom:7px; }
.action-panel.human .action-owner { color:#80451e; }
.action-panel strong { display:block; font-size:1.125rem; font-weight:600; margin-bottom:6px; }
.action-panel p { font-size:1rem; line-height:1.4; }
.scopes { font-size:.9375rem; line-height:1.6; margin-top:8px; }
.scopes code { font-size:.75rem; background:transparent; color:inherit; padding:0; }
.action-controls { display:flex; flex-wrap:wrap; align-items:center; gap:10px 16px; margin-top:auto; padding-top:14px; }
.action-controls button { border-radius:5px; padding:8px 12px; font-size:1rem; line-height:1.3; }
.human-action { background:#163e35; border:1px solid #163e35; color:white; font-weight:600; }
.human-action:hover { background:#245e4e; }
.demo-action { background:transparent; border:1px solid #68816b; color:var(--ink); }
.protocol-toggle { display:none; }
.support-demo .exchange-label { color:#bed1bc; font-size:1rem; margin-bottom:14px; }
.wire { height:550px; overflow:auto; padding:2px 8px 4px 2px; scrollbar-width:thin; }
.support-demo .wire-note { color:#bed1bc; font-size:1rem; margin-bottom:16px; }
.support-demo h4 { font-size:.9375rem; font-weight:600; color:#bed1bc; margin:18px 0 9px; }
.wire pre { background:#0b211d; border:1px solid #3c5749; padding:12px; border-radius:7px; margin:0 0 16px; white-space:pre-wrap; }
.wire code { font:.8125rem/1.6 var(--vp-font-family-mono); background:none; color:#e4efdf; white-space:pre-wrap; overflow-wrap:anywhere; padding:0; }
.support-demo .wire a { font-size:1rem; color:#c8dfb8; text-underline-offset:3px; }
@media(min-width:1100px) {
  .support-demo { width:1000px; max-width:calc(100vw - 64px); margin-left:calc((100% - 1000px) / 2); }
}
@media(max-width:1099px) {
  .conversation-columns { grid-template-columns:1fr; }
  .protocol-panel { padding:0; }
  .protocol-heading { display:none; }
  .protocol-toggle { display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; min-height:56px; padding:16px 20px; border:0; background:transparent; color:#e4efdf; text-align:left; font-size:1rem; }
  .protocol-toggle:focus-visible { outline-offset:-4px; }
  .protocol-details { display:none; padding:0 20px 20px; }
  .is-open .protocol-details { display:block; }
  .wire { height:auto; overflow:visible; padding:0; }
  .action-panel { min-height:0; }
}
@media(max-width:600px) {
  .scene-intro,.chat-panel { padding:16px; }
  .protocol-toggle { padding:16px; }
  .protocol-details { padding:0 16px 16px; }
  .messages { height:330px; }
  .action-panel { padding:14px; }
  .action-controls button { font-size:1rem; }
}
</style>
