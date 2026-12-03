---
title: My soup leaked. Can my agent handle support?
description: "A London food delivery, spilled pho, and a personal agent asking for a refund. What if Deliveroo implemented Poppy?"
aside: false
pageClass: poppy-article
head:
  - - meta
    - property: og:title
      content: My soup leaked. Can my agent handle support? | Nicolas Neudeck
  - - meta
    - property: og:description
      content: What if Deliveroo implemented Poppy? A spilled pho, a personal agent and a support conversation.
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
import Hero from '../../components/Hero.vue'
import { INITIAL_MESSAGE } from '../../components/poppy/support-demo.mjs'
import '../../components/poppy/article.css'
</script>

# My soup leaked. Can my agent handle support?

<Hero title="" subtitle="December 3, 2026" />

Should my personal agent have to introduce itself when it contacts customer support? At [Sierra](https://sierra.ai), I build agents that spend a lot of effort making conversations work for people, and I’m increasingly wondering what those conversations should look like when another agent turns up instead.

I spent last summer in London, ordered quite a bit of food through different apps, and got more familiar with their support chatbots than I’d planned. A pho with its broth in the delivery bag rather than the container is exactly the sort of thing I’d want my agent to sort out. Technically, the soup has been delivered. Dinner is more debatable.

I wanted to test what would happen if Deliveroo implemented [Poppy, the Personal Agent Protocol](https://personalagentprotocol.org/), an open standard [Sierra is developing with Meta and other industry partners](https://sierra.ai/blog/introducing-personal-agent-protocol). This is how I’d ask my agent for help in that hypothetical setup:

<figure class="agent-request-card" aria-label="My message to my personal agent"><figcaption>Me, to my personal agent</figcaption><p>{{ INITIAL_MESSAGE }}</p></figure>

My agent would first fetch `/.well-known/poppy.json` from the company’s domain. Here’s what that exchange could look like:

**My agent requests**

```http
GET https://deliveroo.example/.well-known/poppy.json
```

**The company responds**

```json
{
  "protocol_version": "1.0",
  "organization": { "name": "Deliveroo", "domain": "deliveroo.example" },
  "auth": { "scopes": {
    "orders:read": "Read your order details",
    "support:write": "Discuss a support case and request a refund"
  } },
  "apis": [
    { "type": "openapi",
      "url": "https://deliveroo.example/help/openapi.json",
      "description": "Public delivery and refund FAQs" },
    { "type": "openapi",
      "url": "https://deliveroo.example/orders/openapi.json",
      "description": "Read order details and delivery status" }
  ],
  "agent": { "protocols": [{
    "type": "poppy",
    "endpoint": "https://deliveroo.example/poppy/conversations",
    "description": "Order support and damaged-food refund reviews"
  }] }
}
```

## Read the FAQ, then ask for help

In this setup, the company publishes its delivery and refund FAQs, read-only APIs for order data, the permissions it supports, and an endpoint for its support agent. The descriptions let my agent work out which route fits the request before it starts a conversation.

The FAQ says a damaged-food refund needs support review. Reading order data could give my agent useful context, but neither that API nor the FAQ can resolve the claim. It uses the support endpoint in the same Poppy file and opens with “I’m Nicolas’s personal agent.”

If my personal agent already has access to my Deliveroo account, it can carry on. Otherwise, it messages me with a link to sign in and let it read my order details and discuss the refund (`orders:read` and `support:write`). Once I’ve connected the account, it picks up where it left off.

<SupportDemo />

The only other interruption here is the photo question. My agent knows which order I mean, but it can’t know whether I photographed the soup before clearing it up. Once I answer, it can explain that to support and wait for a colleague to review the request.

When Alex joins, Poppy explicitly marks the responder as human. My agent introduces itself again and continues in the same conversation, with the history intact. It reports the refund only after support confirms it was issued, including the amount and expected arrival time. Closing the conversation doesn’t automatically revoke the account access I granted earlier.

I’d like to see companies adopt this because it would give those of us building support agents a way to design flows specifically for incoming personal agents. We could accept the order context up front, ask for missing details together, and return a clear outcome without making two agents work through a chat flow designed for a person. The same account checks, policies and integrations would still apply; I’d spend less time making an agent sound reassuring to another agent, and more time making sure it can actually help.

This experiment follows [Poppy 1.0](https://personalagentprotocol.org/docs/1.0/spec). The messages, account connection and refund are simulated locally. [Marc Puig’s PoppyLab](https://poppylab.dev) inspired the interactive format.

**If you were building the company’s support agent, what would you change when the customer sends their own agent?**
