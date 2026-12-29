# Getting started

This page takes you from an empty folder to a bot that answers `/play`.

## Requirements

- Node.js 22.12 or later for the bot on this page. Aypalink itself needs 18 or later.
- A [Lavalink server](/guide/lavalink), version 4.2 or later. Earlier versions lack the encrypted voice support that Discord requires.
- A Discord bot from the [developer portal](https://discord.com/developers/applications), added to your server with the `bot` and `applications.commands` scopes. It needs permission to **Connect** and **Speak**.

## Install

```sh
yarn add aypalink aypa
```

[Aypa](https://aypajs.github.io/Aypa/) is the Discord library of this example. You need version 1.7 or later. Do you use discord.js? See [Other Discord libraries](#other-discord-libraries).

## A complete bot

Save this as `bot.mjs`. Change the node's `host`, `port` and `password` to match your Lavalink server.

```js
import { Client, UserError } from "aypa";
import { Manager } from "aypalink";

const client = new Client(process.env.BOT_TOKEN, {
  intents: ["guilds", "guildVoiceStates"],
});

const manager = new Manager(
  client,
  [{ id: "main", host: "localhost", port: 2333, password: "youshallnotpass" }],
  {
    send: (payload) =>
      client.guilds
        .get(payload.d.guild_id)
        ?.shard.send(payload)
        .catch(console.error),
  }
);

manager.on("ready", (node) => console.log(`Node ${node.id} is ready`));
manager.on("error", (source, error) => console.error(error));
manager.on("start", (player, track) => console.log(`Playing ${track.title}`));
manager.on("queueEnd", (player) => player.destroy().catch(console.error));

client.on("raw", (packet) => manager.packetUpdate(packet));
client.on("error", console.error);

client.command({
  name: "play",
  description: "Play a song in your voice channel",
  guildOnly: true,
  options: {
    song: { type: "string", description: "A link or a name", required: true },
  },
  async run(interaction, { song }) {
    const { guild, member } = interaction;
    const voiceChannel = member?.voice?.channel;
    if (!guild || !voiceChannel) throw new UserError("Join a voice channel first.");
    await interaction.defer();

    const result = await manager.resolveTrack(song, "yt", interaction.user);
    if (!result.tracks.length) throw new UserError("Nothing found.");

    const player = manager.create({ guild, voiceChannel, selfDeaf: true });

    // A playlist adds every track, a search adds the best match.
    const tracks =
      result.loadType === "playlist" ? result.tracks : [result.tracks[0]];
    player.queue.push(...tracks);
    await player.play({ noReplace: true });
    await interaction.editReply(`Added ${tracks[0].title}`);
  },
});

await client.connect();
await client.syncCommands();
manager.start(client.user.id);
```

Put your bot's token in a file named `.env`. Never share or commit this file.

```sh
BOT_TOKEN=your-token
```

Then start the bot:

```sh
node --env-file=.env bot.mjs
```

When `Node main is ready` appears, join a voice channel and use `/play` with a link or a song name.

::: warning If a song doesn't play
YouTube currently blocks many songs for Lavalink servers. Try `/play` with a direct link to an MP3 file first. If that works, your bot is set up correctly. [Read more](/guide/troubleshooting#youtube-tracks-don-t-load).
:::

::: tip CommonJS
Aypalink also works with `const { Manager } = require("aypalink");`.
:::

## How the pieces connect

Discord and Lavalink never talk to each other directly until your bot introduces them. Three lines do that:

| Code | Purpose |
| --- | --- |
| `send` | Lets Aypalink ask Discord to join or leave a voice channel. `shard.send()` fails while the bot is reconnecting to Discord, so keep the `.catch()`. |
| `manager.packetUpdate(packet)` | Passes Discord's reply, which holds the voice server details, to Aypalink. |
| `manager.start(userId)` | Connects to your Lavalink nodes. Call it once the bot is logged in, because Lavalink needs the bot's user id. |

If the bot joins but stays silent, or never joins, check these three first.

## Other Discord libraries

Any library works if it can send a gateway payload and expose raw packets.

### discord.js

This bot answers `!play` and needs the **Message Content** intent enabled in the developer portal. Install discord.js 14 with `yarn add aypalink discord.js`.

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

### Eris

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

- [Complete music bot](https://github.com/Aypajs/Aypalink/tree/main/examples/music-bot): 14 slash commands with a queue, volume, repeat and a "Now Playing" card
- [Playing music](/guide/playing-music): searching, playlists, volume and seeking
- [Queue and repeat](/guide/queue): what happens when a track ends
- [Events and errors](/guide/events): keep the bot running when something fails
