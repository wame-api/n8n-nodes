# Changelog

## 0.2.3

- WAME Trigger: campo **Message Types** filtra as mensagens por tipo (texto, áudio, imagem, vídeo, documento, figurinha, localização, contato, respostas de botão/lista, reação, outros). Vazio recebe todos.
- A key da instância (e a forma em base64 do `entry[].id`) sai como `…1234` em tudo o que os nós devolvem. A URL do `image` do Get QR Code deixa de abrir; o QR continua no binário `qrcode`.

## 0.2.2

- WAME Trigger: campo **Message Events to Include** separa o que chega pelo webhook de mensagens em Messages (padrão), Typing and Recording, Delivery and Read Status e Calls, Edits, Reactions and Deletions. Antes o "digitando" e os status disparavam o workflow junto com as mensagens.
- Eventos de "digitando" saem com `from`, `presence` e `isGroup` prontos quando Simplify está ligado.

## 0.2.1

- Get QR Code devolve também o binário `qrcode` (qrcode.png): o Output do n8n mostra a imagem no botão View. Os campos JSON continuam iguais.

## 0.2.0

- Pacote passa a se chamar `@wame-api/n8n-nodes-wame`. O escopo `@wame.api` tinha um ponto e o n8n separa o tipo do nó no primeiro ponto (`@wame.api/n8n-nodes-wame.wame` virava o pacote `@wame`): o nó aparecia no editor e falhava ao executar com "Unrecognized node type". Ver n8n-io/n8n#41041.

## 0.1.1

- Pacote passa a se chamar `@wame.api/n8n-nodes-wame` e é publicado pelo GitHub Actions com npm provenance.

## 0.1.0

- WAME node: send text, image, video, audio, document, reply buttons, list, location and reaction; mark as read; typing/recording presence; check if a number is on WhatsApp; instance status and QR Code. Channel field for WhatsApp, Instagram, Messenger and Telegram. Usable as an AI Agent tool.
- WAME Trigger: registers its own webhook for the selected events, keeps the rest of the instance configuration and restores it on deactivation. Optional simplified fields for native and Meta-format events.
