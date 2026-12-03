<script setup>
import { COMPANY, DISCOVERY_TEXT } from './support-demo.mjs';
</script>

<template>
  <section id="poppy-discovery" class="discovery-exchange" aria-label="Example Poppy discovery request and response">
    <div class="discovery-request"><span>My agent requests</span><code>GET {{ COMPANY }}/.well-known/poppy.json</code></div>
    <div class="discovery-response"><div><span>The company responds</span><code>200 OK · application/json</code></div><pre tabindex="0" aria-label="Example poppy.json"><code>{{ DISCOVERY_TEXT }}</code></pre></div>
    <p>Example configuration for this experiment · <code>.example</code> addresses</p>
  </section>
</template>

<style scoped>
.discovery-exchange { margin:32px auto 38px; max-width:900px; border:1px solid #c5d0c4; border-radius:12px; overflow:hidden; font: .875rem/1.5 Arial,Helvetica,sans-serif; }
.discovery-request { padding:18px 22px; background:#e6ede1; color:#163e35; }
.discovery-request>span,.discovery-response>div>span { display:block; font-size:.75rem; font-weight:700; margin-bottom:8px; }
.discovery-exchange code { font: .8125rem/1.65 ui-monospace,SFMono-Regular,Consolas,monospace; padding:0; background:none; color:inherit; overflow-wrap:anywhere; }
.discovery-response { padding:20px 22px; background:#112d28; color:#e4efdf; }
.discovery-response>div { display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:16px; color:#bed1bc; }
.discovery-response pre { margin:0; padding:0; background:none; white-space:pre-wrap; overflow-wrap:anywhere; }
.discovery-response pre code { white-space:pre-wrap; }
.discovery-exchange>p { font: .75rem/1.5 Arial,Helvetica,sans-serif; padding:10px 22px; margin:0; background:#f7f8f4; color:#52645d; }
.discovery-exchange pre:focus-visible { outline:3px solid #b65b34; outline-offset:4px; }
@media(max-width:600px) { .discovery-request,.discovery-response { padding:16px; } .discovery-exchange code { font-size:.75rem; } }
</style>
