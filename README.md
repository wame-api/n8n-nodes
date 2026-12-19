# @wame.api/n8n-nodes-wame

Official n8n nodes for the [WAME API](https://wame.api.br): send and receive **WhatsApp, Instagram Direct, Messenger and Telegram** messages from n8n, with a trigger that registers its own webhook.

WAME runs the WhatsApp connection for you, either through the official Meta Cloud API or through the unofficial QR Code connection, in the same instance. You do not need a server, Docker, or a WhatsApp library to keep updated: protocol changes are handled on WAME's side, and your workflow keeps calling the same API.

> Português: [ver abaixo](#português).

## Installation

In n8n, go to **Settings → Community Nodes → Install** and enter `@wame.api/n8n-nodes-wame`.

See the [n8n community nodes guide](https://docs.n8n.io/integrations/community-nodes/installation/) for self-hosted installs.

## Credentials

Create a **WAME API** credential:

| Field | Value |
|---|---|
| Server | `https://server.wame.api.br` (default) |
| Instance Key | The key of your instance, from the [WAME dashboard](https://wame.api.br) |
| API Token | Leave empty, unless you turned on the optional token layer for the instance |

## Nodes

### WAME

| Resource | Operations |
|---|---|
| Message | Send Text, Send Image, Send Video, Send Audio, Send Document, Send Buttons, Send List, Send Location, React, Mark as Read |
| Presence | Set (typing, recording, paused, online, offline) |
| Contact | Check Number (is this number on WhatsApp?) |
| Instance | Get Status, Get QR Code |

Every send operation has a **Channel** field: WhatsApp, Instagram, Messenger or Telegram. The request is the same for all four.

Phone numbers can be pasted formatted (`+55 (11) 99999-9999`); the node keeps only the digits. Group IDs (`...@g.us`) are sent as they are.

The node is **usable as a tool**: connect it to an n8n AI Agent and the agent can send messages, check numbers and show "typing…" by itself.

### WAME Trigger

Starts the workflow when an event arrives: message received, message sent from the phone, group update, connection change, or QR Code update.

**It configures the webhook for you.** When the workflow is activated, the trigger points the events you selected to n8n, for both the test URL and the production URL. You do not copy URLs by hand.

**It does not erase your other webhooks.** The WAME API replaces the whole webhook configuration on every save. The trigger therefore:

1. reads the current configuration of the instance;
2. changes only the events you selected and keeps everything else (other event URLs, number filter, payload format);
3. on deactivation, puts back the previous URL of each event, but only if that event still points to this workflow.

If the instance does not return its configuration, the trigger refuses to save and tells you, instead of overwriting it.

If webhooks were turned off on the instance, activating the trigger turns them on (the switch is instance-wide, so your other URLs also start receiving while the workflow is active), and deactivating turns them off again.

Two workflows listening to the same event of the same instance: the one activated last receives the event, and deactivating it gives the event back to the one before. Deactivate them in reverse order (last activated first). If the first one is deactivated while the second still holds the event, the second will later hand the event back to the first workflow's URL, which is no longer listening; set the URL again in the WAME dashboard in that case. One workflow per event and instance avoids this entirely.

With **Simplify** on (default), each event comes with ready-to-use fields next to the raw body: `from`, `name`, `text`, `type`, `messageId`, `fromMe`, `isGroup`, `provider` and `instance`. It works with both payload formats an instance can emit (native or Meta Cloud API envelope).

Turn on **Ignore Messages Sent by Me** so a bot does not answer its own messages.

## Example: AI agent on WhatsApp

1. **WAME Trigger** → event *Message Received*, Simplify on, Ignore Messages Sent by Me on.
2. **AI Agent** → prompt `{{ $json.text }}`, memory keyed by `{{ $json.from }}`.
3. **WAME** → Send Text, To `{{ $('WAME Trigger').item.json.from }}`, Text `{{ $json.output }}`.

## Resources

- API documentation: https://wame.api.br/docs
- Context for AI assistants: https://wame.api.br/llms.txt
- Pricing: https://wame.api.br/pricing.md

## Português

Nós oficiais do n8n para a [WAME API](https://wame.api.br). Com eles você envia e recebe mensagens de **WhatsApp, Instagram, Messenger e Telegram**, e o gatilho cadastra o próprio webhook.

- **Instalação:** Settings → Community Nodes → Install → `@wame.api/n8n-nodes-wame`.
- **Credencial:** servidor (`https://server.wame.api.br`) e a key da instância, que fica no painel da WAME.
- **WAME:**
  - envia texto, mídia, botões, lista, localização e reação;
  - marca como lida, mostra "digitando…" e confere se o número tem WhatsApp;
  - serve como ferramenta do AI Agent do n8n.
- **WAME Trigger:**
  - ao ativar o fluxo, aponta para o n8n só os eventos escolhidos e mantém o resto da configuração;
  - ao desativar, devolve o que havia antes (com dois fluxos no mesmo evento, desative na ordem inversa da ativação);
  - se não conseguir ler a configuração atual, não grava nada e avisa.
- **Simplify:** já entrega `from`, `name`, `text`, `type`, `messageId`, `fromMe` e `isGroup`, sem nó de código.

A WAME cuida da conexão com o WhatsApp, pela API oficial da Meta ou por QR Code, na mesma instância. Você não mantém servidor nem biblioteca, e mudanças do protocolo são tratadas do nosso lado.

## License

[MIT](LICENSE)
