---
layout: home
title: Aypalink
titleTemplate: Lavalink client for Node.js
hero:
  name: Aypalink
  text: Lavalink client for Node.js
  tagline: Connect a Discord bot to Lavalink v4, load tracks and run a queue for every server.
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: API reference
      link: /api/
features:
  - title: The queue runs itself
    details: Add tracks to an array. The next one starts when the current one ends, with track and queue repeat built in.
    link: /guide/queue
  - title: Players survive reconnects
    details: When a node drops and returns, its players get their track, position and volume back.
    link: /guide/nodes
  - title: Any Discord library
    details: Aypalink only needs raw gateway packets in and voice payloads out. TypeScript types are included.
    link: /guide/getting-started#other-discord-libraries
---

## Install

```sh
yarn add aypalink@beta
```

::: warning Beta
0.1.0 is a beta. It has been tested against a real Lavalink 4.3 server, but not yet with live audio in a Discord voice channel. Please [report problems](https://github.com/Aypajs/Aypalink/issues) on GitHub.
:::

## Play a track

```js
const result = await manager.resolveTrack("never gonna give you up");
const player = manager.create({ guild, voiceChannel });

player.queue.push(result.tracks[0]);
await player.play();
```

[Getting started](/guide/getting-started) has a complete bot that you can copy and run.
