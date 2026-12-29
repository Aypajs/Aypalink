# Aypalink

A stable and powerful Node.js Lavalink client.

## Requirements

- Node.js 18 or later
- [Lavalink](https://github.com/lavalink-devs/Lavalink) 4.2 or later, the first version with the encrypted voice support Discord requires

Lavalink's built-in YouTube source is deprecated. To play from YouTube, install the [youtube-source](https://github.com/lavalink-devs/youtube-source) plugin on your Lavalink server.

## Installation

```sh
yarn add aypalink
```

## Example

This bot uses [Aypa](https://aypajs.github.io/Aypa/) 1.7 or later, which needs Node.js 22.12 or later. Install it with `yarn add aypa` and save the code as `bot.mjs`.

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

Aypalink works with [discord.js and other libraries](https://aypajs.github.io/Aypalink/guide/getting-started#other-discord-libraries) too. In a CommonJS project, use `const { Manager } = require("aypalink");`.

For a bot with a queue, volume, repeat and a "Now Playing" card, see the [complete music bot](https://github.com/Aypajs/Aypalink/tree/main/examples/music-bot).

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
