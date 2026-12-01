---
title: Could my agent handle the support chat?
description: "An interactive Poppy conversation: a personal agent handles delivery support, asks follow-up questions, waits, and continues when a human joins."
aside: false
pageClass: poppy-article
head:
  - - meta
    - property: og:title
      content: Could my agent handle the support chat? | Nicolas Neudeck
  - - meta
    - property: og:description
      content: Try an agent-to-agent support conversation, including account consent and the wait for a human.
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

<div class="article-eyebrow">Personal Agent Protocol · 1 December 2026</div>

# Could my agent handle the support chat?

<p class="article-deck">An agent-to-agent conversation, including the wait for a human.</p>

<nav class="article-shortcuts" aria-label="Jump into the article"><a href="#support-demo">Try the demo ↓</a><a href="#what-the-protocol-carries">Go to the technical explanation</a></nav>

My personal agent already sends me the daily menu from a restaurant that only posts on Instagram, which I don’t have. The next thing I’d like to delegate is the conversation that sometimes comes after ordering.

I spent last summer in London, ordered quite a bit of food through different apps, and dealt with their support chatbots. Getting a receipt, passing on delivery instructions, or following up on an order are all things I’d happily let my agent handle if it had the right access and context.

At [Sierra](https://sierra.ai), I build agents for large enterprises in DACH. We put a lot of care into how they talk to people, but I also want them to work well when a customer sends their own agent. [Poppy, the Personal Agent Protocol](https://personalagentprotocol.org/), includes a conversation interface for exactly that. It also covers APIs and websites; here I’m focusing on talking to the company’s support agent.

<div class="try-note"><strong>Try it:</strong> ask your agent to review a late delivery, allow access, and follow the conversation through to a human. Borough Delivery and all case details below are fictional.</div>

<SupportDemo />

## What I’d delegate

The agent can explain the request, answer questions from the order context, and wait for a reply. If it doesn’t know whether every item arrived, it asks me. That is a useful interruption; repeatedly supplying the order number isn’t.

In this example, the company’s automated agent gathers the details, but a human colleague has to decide whether to offer goodwill credit. My agent waits, recognizes when that person joins, and gives them a short recap. The conversation history remains available, so it doesn’t have to restart the case. It brings me the result once the company confirms it.

That credit policy belongs to the fictional delivery service. Poppy provides the conversation mechanics; it doesn’t decide who qualifies for a refund or give an agent permission to issue one.

## Connecting the account

If I’ve already connected my delivery account and granted the necessary access, my agent can use it. Otherwise, the company requests authorization and I approve the scopes on its sign-in page: for example, reading order details and discussing a support case. The agent then continues the same conversation using an access token. My password isn’t part of the chat.

Being logged into the delivery website alone doesn’t grant my agent access. Nor does closing a conversation automatically revoke it: permissions have their own expiry and revocation rules. The demo’s consent button stands in for OAuth; no credentials or real accounts are involved.

## What the protocol carries

The company advertises its agent endpoint in `/.well-known/poppy.json`. It can connect that endpoint to the support agent behind its website chat, with the same policies and integrations. The personal agent talks to it through Poppy instead of clicking through the chat widget.

A conversation starts with `POST /poppy/conversations`. Later messages use its `/messages` endpoint, with `author.type: "agent"` identifying agent-written text. Requests include a signed `Poppy-Session` header and, when authorized, an access token. An accepted message gets a conversation ID; that acknowledgement doesn’t mean the task is done.

The personal agent reads `/events` using a cursor. A `wait` parameter supports long polling, so it can wait for updates without repeatedly posting the request. While the company finds a colleague, `handoff: "pending"` and `responder: "agent"` keep that distinction explicit. When someone joins, the state changes to `responder: "human"`, and their messages carry `author.type: "human"`. My agent can continue representing me in that same conversation.

The inspector shows these exchanges using [Poppy 1.0](https://personalagentprotocol.org/docs/1.0/spec). Everything is simulated locally, including the wait and outcome. [Marc Puig’s PoppyLab](https://poppylab.dev) inspired the interactive format.

For the agents I build, I’d start by exposing an existing support task this way. The company still checks the account, applies its policies, and completes the work through its systems, while my personal agent handles the back-and-forth I would otherwise have to sit through.

**Which support conversation would you hand to your personal agent, and when would you still want it to bring you in?**
