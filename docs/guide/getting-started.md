# Getting started

This page takes you from an empty folder to a bot that answers `!play`.

## Requirements

- Node.js 18 or later. Current versions of discord.js may need a newer one.
- A [Lavalink server](/guide/lavalink), version 4.2 or later. Earlier versions lack the encrypted voice support that Discord requires.
- A Discord bot with the **Message Content** intent enabled in the [developer portal](https://discord.com/developers/applications).

## Install

```sh
yarn add aypalink@beta discord.js
```

The `@beta` tag matters: a plain `yarn add aypalink` still installs an old version that doesn't work with Lavalink 4.

## A complete bot

Save this as `bot.js`. Change the node's `host`, `port` and `password` to match your Lavalink server.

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

Set the `DISCORD_TOKEN` environment variable to your bot's token and start it:

::: code-group

```sh [macOS and Linux]
DISCORD_TOKEN=your-token node bot.js
```

```powershell [Windows PowerShell]
$env:DISCORD_TOKEN = "your-token"; node bot.js
```

:::

When `Node main is ready` appears, join a voice channel and send `!play` with a link or a song name.

::: warning If a song doesn't play
YouTube currently blocks many songs for Lavalink servers. Try `!play` with a direct link to an MP3 file first. If that works, your bot is set up correctly. [Read more](/guide/troubleshooting#youtube-tracks-don-t-load).
:::

::: tip ES modules
Aypalink also works with `import { Manager } from "aypalink";`.
:::

## How the pieces connect

Discord and Lavalink never talk to each other directly until your bot introduces them. Three lines do that:

| Code | Purpose |
| --- | --- |
| `send` | Lets Aypalink ask Discord to join or leave a voice channel. |
| `manager.packetUpdate(packet)` | Passes Discord's reply, which holds the voice server details, to Aypalink. |
| `manager.start(userId)` | Connects to your Lavalink nodes. Call it once the bot is logged in, because Lavalink needs the bot's user id. |

If the bot joins but stays silent, or never joins, check these three first.

## Other Discord libraries

Any library works if it can send a gateway payload and expose raw packets. With Eris:

```js
const Eris = require("eris");
const { Manager } = require("aypalink");

const client = new Eris.Client(process.env.DISCORD_TOKEN, {
  intents: ["guilds", "guildVoiceStates"],
});

const manager = new Manager(client, nodes, {
  send: ({ op, d }) => client.guilds.get(d.guild_id)?.shard.sendWS(op, d),
});

client.once("ready", () => manager.start(client.user.id));
client.on("rawWS", (packet) => manager.packetUpdate(packet));
client.connect();
```

`guild` and `voiceChannel` in `manager.create()` accept an id string or any object with an `id`.

## Next steps

- [Playing music](/guide/playing-music): searching, playlists, volume and seeking
- [Queue and repeat](/guide/queue): what happens when a track ends
- [Events and errors](/guide/events): keep the bot running when something fails
