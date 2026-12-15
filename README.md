# WhatsApp order desk

[![ci](https://github.com/ahmdsaladin/n8n-whatsapp-order-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmdsaladin/n8n-whatsapp-order-desk/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-1b1a17)](LICENSE)
![status](https://img.shields.io/badge/run%20on%20n8n%202.50.11-1b1a17)

**Sends a WhatsApp order confirmation the moment a Shopify order lands, and a shipping update with the tracking link when it is fulfilled.** One n8n workflow, 18 nodes.

[**See the workflow graph ->**](https://ahmdsaladin.github.io/n8n-whatsapp-order-desk/) · [Install](#install) · [What was actually run](#what-was-actually-run)

The graph below is drawn from the connections in the file: boxes are nodes, arrows are real connections, sticky notes are left out. Open it full size for the detail.

![The workflow](docs/img/n8n-whatsapp-order-desk.svg)

## What it does

- Sends a WhatsApp order confirmation the moment a Shopify order lands, and a shipping update with the tracking link when it is fulfilled.
- Invalid phone numbers are skipped instead of failing the run.
- Every send is logged to a Google Sheet.
- A failed send pings you on Telegram rather than dying quietly.

## Install

1. Import `workflows/whatsapp-order-desk.json` into n8n.
2. Open `Send WhatsApp message`: replace `YOUR_PHONE_NUMBER_ID` in the URL and attach a Header Auth credential, Name `Authorization`, Value `Bearer YOUR_TOKEN`.
3. If your template names differ, edit the mapping in `Build WhatsApp request`.
4. Open `Log to bookkeeping sheet`: replace `YOUR_SHEET_ID` and attach your Google Sheets credential.
5. Optional: in `Alert on failure`, replace `YOUR_BOT_TOKEN` and `YOUR_CHAT_ID`.
6. Activate, then copy the production URL from the `Shopify Order Event` node.
7. In Shopify, create two webhooks pointing at that URL: order creation and order fulfilment, JSON format.

The same steps, with the exact field names, are in [`docs/setup-guide.pdf`](docs/setup-guide.pdf).

## What you must supply

- An n8n instance (cloud or self-hosted, 1.x or 2.x).
- A Shopify store with permission to add webhooks (Settings, Notifications, Webhooks).
- A WhatsApp Business Cloud API account: a phone number ID, a permanent access token, and two approved templates named `order_confirmation` and `order_shipped`, each with a body taking 4 variables.
- A Google Sheet with a tab called `Orders` (columns are written automatically).
- Optional: a Telegram bot token and chat id for failure alerts.

## What was actually run

Run end to end on n8n 2.50.11 with the outside services mocked locally, ending on the deliberate edge-case branch `Skipped, no phone`. Nothing was sent to a live Shopify, WhatsApp, Sheets or Telegram account. The WhatsApp templates in particular are yours to get approved before the first real send.

The setup guide states the same thing, so nobody buys this expecting a live-account test that did not happen.

## What is in the box

```
workflows/whatsapp-order-desk.json
docs/setup-guide.pdf
LICENSE
```

`npm run validate` checks the file structurally before you import it: JSON parses, every node wired, no `$env`, no embedded secret. It cannot replace an import test against a real instance, and it does not claim to.

## Licence

MIT. Use it on client work, change it, ship it.
