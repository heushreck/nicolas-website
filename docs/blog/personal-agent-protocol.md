---
title: My soup leaked. Can my agent handle support?
description: "A London food delivery, spilled pho, and a personal agent asking for a refund. Follow Poppy discovery, consent, messages and human handoff."
aside: false
pageClass: poppy-article
head:
  - - meta
    - property: og:title
      content: My soup leaked. Can my agent handle support? | Nicolas Neudeck
  - - meta
    - property: og:description
      content: Follow a spilled-pho refund request through Poppy, with the messages and protocol visible at every step.
  - - meta
    - property: og:image
      content: https://nicolasneudeck.com/images/personal-agent-protocol.png
  - - meta
    - property: og:url
      content: https://nicolasneudeck.com/blog/personal-agent-protocol
  - - meta
    - property: og:type
      content: article
  - - meta
    - name: twitter:card
      content: summary_large_image
  - - meta
    - name: twitter:image
      content: https://nicolasneudeck.com/images/personal-agent-protocol.png
---

<script setup>
import SupportDemo from '../../components/poppy/SupportDemo.vue'
import '../../components/poppy/article.css'
</script>

<div class="article-eyebrow">Personal Agent Protocol · 3 December 2026</div>

# My soup leaked. Can my agent handle support?

<p class="article-deck">A London delivery, a refund request, and an agent willing to wait on hold.</p>

<nav class="article-shortcuts" aria-label="Jump into the article"><a href="#support-demo">Try the walkthrough</a><a href="#what-i-d-build">What I’d build</a></nav>

Should my personal agent have to introduce itself when it contacts customer support? At [Sierra](https://sierra.ai), I build agents that spend a lot of effort making conversations work for people, and I’m increasingly wondering what those conversations should look like when another agent turns up instead.

I spent last summer in London, ordered quite a bit of food through different apps, and got more familiar with their support chatbots than I’d planned. So here’s the case I want to try: a pho arrives with its broth in the delivery bag rather than the container. Technically, the soup has been delivered. Dinner is more debatable.

I’d like to tell my agent what happened and let it request a refund, including the questions and waiting that follow. [Poppy, the Personal Agent Protocol](https://personalagentprotocol.org/), gives it a way to find the company’s support agent and identify itself while acting for me. Sierra and Meta developed it with other industry partners; it covers APIs and websites too, but this example follows the conversation.

<div class="try-note">Borough Delivery is fictional, as are the order, policy and outcome. Click through one refund request below; the technical traffic stays next to the conversation.</div>

<SupportDemo />

## Read the FAQ, then ask for help

My agent starts with the delivery company’s `/.well-known/poppy.json`. Here it finds both a public FAQ API and a support-agent endpoint. The FAQ explains how damaged-food claims are reviewed, but it can’t issue a refund, so the agent takes the conversational route advertised in the same file.

There’s no universal “refund my pho” operation in Poppy. The delivery service supplies the policy and decides what its support agent can do. Poppy supplies the way to discover it, identify the personal agent and carry the conversation.

## The bits I still want control over

Reading public guidance doesn’t need my account; reviewing my order does. I approve the requested access on the company’s sign-in page, and my agent continues using an access token. An existing grant could skip that step. Closing the chat doesn’t automatically revoke the grant.

When support asks for a photo, my agent has to ask me because I haven’t supplied one. When a human joins, Poppy explicitly marks the responder as human, and my agent introduces itself again without opening a new case. I only get a refund update after support confirms it has been issued, with the expected arrival time included.

## What I’d build

I’d expose the support agent we already have, with its account checks, policies and integrations, through a Poppy endpoint. Natural language still does useful work here: describing a leaking container doesn’t need a new API field for every possible dinner disaster. What I don’t need is to personally supervise every “please bear with me” while the company reviews it.

The walkthrough follows [Poppy 1.0](https://personalagentprotocol.org/docs/1.0/spec); OAuth, signatures and all responses are simulated. [Marc Puig’s PoppyLab](https://poppylab.dev) inspired the interactive format.

**Would you let your agent handle this conversation, and would you expect it to say who it is?**
