# Aypalink

A stable and powerful Node.js Lavalink client.

## Requirements

- Node.js 18 or later
- [Lavalink](https://github.com/lavalink-devs/Lavalink) 4.2 or later, the first version with the encrypted voice support Discord requires

Lavalink's built-in YouTube source is deprecated. To play from YouTube, install the [youtube-source](https://github.com/lavalink-devs/youtube-source) plugin on your Lavalink server.

## Installation

```sh
yarn add aypalink@beta
```

Version 0.1.0 is a beta. Without `@beta`, an old version that does not support Lavalink 4 is installed.

## Example

This bot uses [discord.js](https://discord.js.org) 14 and needs the Message Content intent enabled in the Discord developer portal.

```js
const { Client, Events, GatewayIntentBits } = require("discord.js");
const { Manager } = require("aypalink");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const manager = new Manager(
  client,
  [{ id: "main", host: "localhost", port: 2333, password: "youshallnotpass" }],
  {
    send: (payload) =>
      client.guilds.cache.get(payload.d.guild_id)?.shard.send(payload),
  }
);

manager.on("ready", (node) => console.log(`Node ${node.id} is ready`));
manager.on("error", (source, error) => console.error(error));
manager.on("start", (player, track) => console.log(`Playing ${track.title}`));
manager.on("queueEnd", (player) => player.destroy().catch(console.error));

client.once(Events.ClientReady, (ready) => manager.start(ready.user.id));
client.on(Events.Raw, (packet) => manager.packetUpdate(packet));

client.on(Events.MessageCreate, async (message) => {
  if (!message.inGuild() || !message.content.startsWith("!play ")) return;

  const voiceChannel = message.member?.voice.channel;
  if (!voiceChannel) return message.reply("Join a voice channel first.");

  try {
    const query = message.content.slice("!play ".length);
    const result = await manager.resolveTrack(query, "yt", message.author);
    if (!result.tracks.length) return message.reply("Nothing found.");

    const player = manager.create({
      guild: message.guild,
      voiceChannel,
      textChannel: message.channel,
      selfDeaf: true,
    });

    // A playlist adds every track, a search adds the best match.
    const tracks =
      result.loadType === "playlist" ? result.tracks : [result.tracks[0]];
    player.queue.push(...tracks);
    await player.play({ noReplace: true });
    await message.reply(`Added ${tracks[0].title}`);
  } catch (error) {
    console.error(error);
    await message.reply("Could not play that.");
  }
});

client.login(process.env.DISCORD_TOKEN);
```

In an ES module project, use `import { Manager } from "aypalink";` instead of `require`.

## Documentation

The full documentation is at **[aypajs.github.io/Aypalink](https://aypajs.github.io/Aypalink/)**.

- [Getting started](https://aypajs.github.io/Aypalink/guide/getting-started)
- [Setting up a Lavalink server](https://aypajs.github.io/Aypalink/guide/lavalink)
- [Playing music](https://aypajs.github.io/Aypalink/guide/playing-music)
- [Queue and repeat](https://aypajs.github.io/Aypalink/guide/queue)
- [Nodes and reconnecting](https://aypajs.github.io/Aypalink/guide/nodes)
- [Events and errors](https://aypajs.github.io/Aypalink/guide/events)
- [Troubleshooting](https://aypajs.github.io/Aypalink/guide/troubleshooting)
- [Migrating from 0.0.2](https://aypajs.github.io/Aypalink/guide/migration)
- [API reference](https://aypajs.github.io/Aypalink/api/)

## License

[Apache-2.0](LICENSE)
