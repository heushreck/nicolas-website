---
title: My agent knows what’s for lunch
description: An interactive explanation of Poppy, the Personal Agent Protocol, from fetching a lunch menu to approving an order. Inspect what the agent sends and change the conditions yourself.
aside: false
pageClass: poppy-article
head:
  - - meta
    - property: og:title
      content: My agent knows what’s for lunch | Nicolas Neudeck
  - - meta
    - property: og:description
      content: What happens when I ask it to order? Try a small interactive Poppy experiment and inspect what a personal agent would send.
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
import LunchDemo from '../../components/poppy/LunchDemo.vue'
import '../../components/poppy/article.css'
</script>

<div class="article-eyebrow">A small experiment in delegation · 1 December 2026</div>

# My agent knows what’s for lunch

<p class="article-deck">What happens when I ask it to order?</p>

<nav class="article-shortcuts" aria-label="Jump into the article"><a href="#lunch-demo">Try the demo ↓</a><a href="#what-my-agent-would-send">Go to the technical explanation</a></nav>

I use Instinct to send me the daily menu from a local restaurant because they only post it on Instagram, and I don’t have Instagram. It saves me opening an account just to find out what’s for lunch.

At [Sierra](https://sierra.ai), I build agents for large enterprises in DACH, where we spend a lot of time making conversations useful and natural for humans. Using a personal agent myself has made me wonder how much of that conversation I’d still want if my agent were talking to the business for me.

[Poppy, the Personal Agent Protocol](https://personalagentprotocol.org/), describes how that interaction can work across a company’s APIs, website, and agent. After seeing [Marc Puig’s PoppyLab](https://poppylab.dev), I built this smaller experiment around my lunch habit. The restaurant below is fictional; my actual restaurant and Instinct setup aren’t connected to it.

<div class="try-note"><strong>Try it:</strong> send the lunch request, allow demo access, then raise the price before approving. Open “What does the agent send?” to inspect the requests.</div>

<LunchDemo />

## Where I’d want my agent to ask

Fetching a public menu doesn’t need my restaurant account. Ordering on my account does, but granting that access shouldn’t mean accepting whatever order the agent proposes. In this example, I’ve asked to review the item, total, and pickup time before anything is ordered.

That becomes useful when the price changes. An approval for €12.50 shouldn’t turn into an order for €14.50 because the restaurant updated its menu while I was deciding. The demo refuses the old approval, shows the new terms, and keeps the order count at zero until I approve again.

You can also revoke access or retry a completed order. Revocation prevents further account requests; retrying the same approved operation returns the existing order instead of reserving a second lunch.

## What my agent would send

The inspector follows **Poppy 1.0** with **Operations v3**. It’s a local teaching simulation: OAuth, signatures, and restaurant responses are simulated, and no requests leave the demo.

My agent starts with `/.well-known/poppy.json`, which points to the restaurant’s OpenAPI description and conversation endpoint. Fields such as `item_id` and `pickup_at` belong to the restaurant’s API; Poppy doesn’t define a universal lunch-order schema.

API requests carry a `Poppy-Session` header. In a real implementation, this is a signed JWT bound to the request’s method and URL, allowing the company to verify the agent’s session. Account access is separate: the order endpoint asks for the OAuth scope `orders:write`, which I grant through the restaurant’s own sign-in page. The demo’s “Allow demo access” button stands in for that flow.

For orders, this restaurant also uses the optional [Operations extension](https://personalagentprotocol.org/docs/1.0/extensions/operations). It initially returns `403 approval_required` with an operation ID, a revision, the exact terms, and an expiry time. After I approve, my agent repeats the order request with a `Poppy-Approval` header naming that revision. Changed or expired terms require a new revision, while retries of a completed operation return its original result after authorization checks.

Companies choose which actions require this flow. An agent can also approve under standing instructions from its user; this example explicitly asks for my approval each time. The approval metadata reports how consent was obtained, rather than providing independent cryptographic proof of a human click.

The kitchen question takes another route: my agent sends a message to `/poppy/conversations`, marked `author.type: "agent"`, and reads the reply from the conversation’s events. That leaves room for questions that don’t fit a fixed API operation, while the company still applies its own policies.

## What I’d use first

For me, a reliable daily menu would already be useful. I’d have my personal agent check it each weekday and send me the vegetarian options; scheduling that check is the personal agent’s job. Ordering could come later, once I trusted the permissions and approval flow.

For the enterprise agents I build, I’d start with a task customers already ask us to complete and make that available to their personal agents. The account checks, business rules, and integrations still need to work, even if the customer never opens our chat window.

The [full specification](https://personalagentprotocol.org/docs/1.0/spec) goes into the details, and [Sierra’s introduction](https://sierra.ai/blog/introducing-personal-agent-protocol) explains the background.

**What would you let your personal agent handle today, and where would you still want it to ask you first?**
