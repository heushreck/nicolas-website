<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { CONVERSATION, formatWire, SPEC } from './support-demo.mjs';
const index = ref(0);
const exchangeIndex = ref(CONVERSATION[0].selected);
const messages = ref(null);
const wire = ref(null);
const scene = computed(() => CONVERSATION[index.value]);
const exchange = computed(() => scene.value.exchanges[exchangeIndex.value]);
function go(value) {
  index.value = Math.max(0, Math.min(value, CONVERSATION.length - 1));
  exchangeIndex.value = scene.value.selected;
}
watch(index, async () => {
  await nextTick();
  if (messages.value) messages.value.scrollTop = 0;
});
watch([index, exchangeIndex], async () => {
  await nextTick();
  if (wire.value) wire.value.scrollTop = 0;
});
</script>

<template>
  <section id="support-demo" class="support-demo" aria-label="Example Deliveroo support conversation">
    <div class="conversation-controls">
      <button class="back" :disabled="index === 0" @click="go(index - 1)">Back</button>
      <span>{{ index + 1 }} of {{ CONVERSATION.length }}</span>
      <button class="next" @click="go(scene.next ? index + 1 : 0)">{{ scene.next || 'Start again' }}</button>
    </div>
    <div class="scene-intro" aria-live="polite"><h3>{{ scene.title }}</h3><p>{{ scene.note }}</p></div>
    <div class="conversation-columns">
      <div class="chat-panel">
        <div class="panel-label">The conversation <span>Illustrative messages</span></div>
        <div ref="messages" class="messages" role="log" aria-label="Messages in this part of the conversation" tabindex="0">
          <article v-for="(message, position) in scene.messages" :key="index + '-' + position" :class="['message', message.kind]"><span>{{ message.speaker }}</span><p>{{ message.text }}</p></article>
          <div v-if="scene.id === 'connect'" class="consent">
            <strong>Permission requested</strong><p>Read my order and discuss this support case.</p><code>orders:read · support:write</code><small>“Allow access” simulates approval on the company’s sign-in page.</small>
          </div>
        </div>
      </div>
      <div class="protocol-panel">
        <div class="panel-label">The protocol <span>No live requests</span></div>
        <label class="exchange-select">Exchange<select v-model.number="exchangeIndex"><option v-for="(item, position) in scene.exchanges" :key="position" :value="position">{{ item.label }}</option></select></label>
        <div ref="wire" class="wire" tabindex="0" aria-label="Protocol details for the selected exchange">
          <p class="wire-note">{{ exchange.note }}</p>
          <h4>Agent sends</h4><pre><code>{{ formatWire(exchange.request) }}</code></pre>
          <h4>Company returns</h4><pre><code>{{ formatWire(exchange.response) }}</code></pre>
          <a :href="SPEC + '#' + exchange.section" target="_blank" rel="noopener noreferrer">Poppy specification</a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.support-demo { --ink:#163e35; --line:#ccd6cc; margin:34px 0 42px; border:1px solid var(--line); border-radius:14px; background:#f7f8f4; color:var(--ink); overflow:clip; font-family:Arial,Helvetica,sans-serif; }
.support-demo * { box-sizing:border-box; }
.support-demo p { color:inherit; font-size:1rem; line-height:1.55; margin:0; }
.support-demo button,.support-demo select { font:inherit; cursor:pointer; }
.support-demo :is(button,a,select,[tabindex]):focus-visible { outline:3px solid #b65b34; outline-offset:3px; }
.conversation-controls { display:flex; align-items:center; gap:14px; padding:14px 22px; background:#e6ede1; border-bottom:1px solid var(--line); position:sticky; top:64px; z-index:2; }
.conversation-controls>span { margin-right:auto; font-size:.75rem; color:#52645d; }
.conversation-controls button { border-radius:6px; padding:10px 14px; font-size:.875rem; line-height:1.35; }
.back { background:transparent; color:var(--ink); border:1px solid #aec1a9; }
.back:disabled { opacity:.4; cursor:default; }
.next { background:var(--ink); border:1px solid var(--ink); color:#fff; font-weight:700!important; }
.next:hover { background:#245e4e; }
.scene-intro { padding:20px 24px; min-height:125px; }
.support-demo h3 { font:600 1.1rem/1.35 Arial,Helvetica,sans-serif; margin:0 0 9px; color:var(--ink); }
.scene-intro p { font-size:.9375rem; color:#52645d; max-width:850px; }
.conversation-columns { display:grid; grid-template-columns:1fr 1fr; }
.chat-panel,.protocol-panel { min-width:0; padding:20px 22px; border-top:1px solid var(--line); }
.protocol-panel { background:#112d28; color:#e4efdf; }
.panel-label { font-size:.875rem; font-weight:700; margin-bottom:18px; display:flex; flex-wrap:wrap; gap:10px; justify-content:space-between; }
.panel-label>span { font-size:.75rem; font-weight:400; opacity:.7; }
.messages { height:475px; overflow:auto; padding:3px 8px 3px 3px; scrollbar-width:thin; }
.message { margin:0 0 14px 20px; padding:14px; border-radius:10px; background:#e2ebdd; }
.message>span { display:block; font-size:.8125rem; font-weight:700; margin-bottom:7px; }
.message.company { background:#fffefa; border:1px solid #d5dece; margin-left:0; margin-right:20px; }
.message.human { background:#fff1df; border:1px solid #d6b890; margin-left:0; margin-right:20px; }
.message.you,.message.private { background:white; border:1px dashed #94a893; margin-left:0; }
.message.private>span { color:#78502b; }
.consent { border:1px solid #b4c6ad; padding:16px; border-radius:10px; background:#fffefa; margin-top:20px; }
.consent strong { font-size:.9375rem; }
.consent p { margin:8px 0; font-size:.9375rem; }
.consent code { display:block; font-size:.8125rem; color:#52645d; background:none; padding:0; }
.consent small { display:block; margin-top:12px; color:#52645d; font-size:.75rem; line-height:1.5; }
.exchange-select { display:flex; align-items:center; gap:12px; font-size:.75rem; color:#bed1bc; margin-bottom:14px; }
.exchange-select select { min-width:0; flex:1; padding:8px 24px 8px 10px; background:#193d32; color:#e4efdf; border:1px solid #68816b; border-radius:5px; font-size:.8125rem; }
.wire { height:425px; overflow:auto; padding:2px 8px 4px 2px; scrollbar-width:thin; }
.support-demo .wire-note { color:#bed1bc; font-size:.875rem; margin-bottom:16px; }
.support-demo h4 { font-size:.75rem; text-transform:uppercase; letter-spacing:.04em; font-weight:700; color:#bed1bc; margin:18px 0 9px; }
.wire pre { background:#0b211d; border:1px solid #3c5749; padding:14px; border-radius:7px; margin:0 0 16px; white-space:pre-wrap; }
.wire code { font: .8125rem/1.6 ui-monospace,SFMono-Regular,Consolas,monospace; background:none; color:#e4efdf; white-space:pre-wrap; overflow-wrap:anywhere; padding:0; }
.support-demo .wire a { font-size:.8125rem; color:#c8dfb8; text-underline-offset:3px; }
@media(max-width:760px) {
  .conversation-columns { grid-template-columns:1fr; }
  .conversation-controls { padding:12px 16px; gap:8px; }
  .conversation-controls button { font-size:.8125rem; padding:9px 10px; }
  .conversation-controls .next { max-width:64%; }
  .scene-intro { padding:18px 20px; min-height:145px; }
  .chat-panel,.protocol-panel { padding:20px; }
  .messages { height:330px; }
  .wire { height:340px; }
}
</style>
