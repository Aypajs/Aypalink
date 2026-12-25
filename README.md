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

client.once(Events.ClientReady, () => manager.start(client.user.id));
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

## Node options

| Option          | Default     | Description                                             |
| --------------- | ----------- | ------------------------------------------------------- |
| `id`            | `host:port` | Name of the node                                        |
| `host`          |             | Lavalink host                                           |
| `port`          |             | Lavalink port                                           |
| `password`      |             | Lavalink password                                       |
| `secure`        | `false`     | Connect over TLS                                        |
| `resume`        | `false`     | Keep players running through a dropped connection       |
| `resumeTimeout` | `120`       | Seconds Lavalink keeps a dropped session alive          |
| `retryAmount`   | unlimited   | Failed connection attempts in a row before giving up    |
| `retryDelay`    | `30000`     | Milliseconds between connection attempts                |

## Player

`player.queue` is an array of tracks, and the first one is the current track. When a track finishes, the next one starts automatically.

| Method                                                       | Description                                              |
| ------------------------------------------------------------ | -------------------------------------------------------- |
| `play({ startTime, volume, noReplace, pause })`              | Play the first track in the queue                        |
| `skip(amount)`                                               | Skip one or more tracks                                  |
| `stop()`                                                     | Stop the current track and keep the queue                |
| `pause(state)`                                               | Pause or resume                                          |
| `seek(position)`                                             | Seek to a position in milliseconds                       |
| `setVolume(volume)`                                          | Set the volume, from 0 to 1000                           |
| `setTrackRepeat(mode)`, `setQueueRepeat(mode)`, `removeRepeat()` | Control the repeat modes                             |
| `disconnect()`                                               | Leave the voice channel                                  |
| `destroy()`                                                  | Leave the voice channel and remove the player            |

Methods that contact Lavalink return a promise, which rejects if the request fails.

## Manager events

| Event           | Arguments                  | Emitted when                                                    |
| --------------- | -------------------------- | --------------------------------------------------------------- |
| `ready`         | `node`                     | A node is ready to use                                          |
| `disconnect`    | `code, node`               | A node connection closed                                        |
| `reconnecting`  | `node`                     | A node is about to reconnect                                    |
| `error`         | `node or player, error`    | Something failed, or Discord closed a voice connection          |
| `start`         | `player, track`            | A track started                                                 |
| `end`           | `player, track, packet`    | A track ended, except when track repeat restarts it             |
| `queueEnd`      | `player`                   | Nothing is left to play                                         |
| `exception`     | `player, track, packet`    | A track threw an exception                                      |
| `stuck`         | `player, track, packet`    | A track got stuck and is being skipped                          |
| `playerDestroy` | `player`                   | A player was destroyed                                          |
| `warn`          | `message`                  | Lavalink sent an unknown event                                  |
| `debug`         | `result`                   | A track was loaded or decoded                                   |
| `raw`           | `packet`                   | Any message arrived from a node                                 |

## Migrating from 0.0.2

- Upgrade to Lavalink 4.2 and Node.js 18, or later.
- `play`, `stop`, `pause`, `seek`, `setVolume`, `connect` and `destroy` now return promises. Await them or handle their rejections.
- Replace `stop(amount)` with `skip(amount)`. `stop()` now stops playback and keeps the queue.
- The queue now advances by itself. Remove any `queue.shift()` and `play()` calls from your `end` listener.
- Use the new `queueEnd` event to find out when the queue has finished. `end` is emitted for every track.
- Replace the `resumeKey` node option with `resume: true`.
- Rename the `struck` event to `stuck`.
- Handle empty results from `resolveTrack()`: `loadType` is now `track`, `playlist`, `search`, `empty` or `error`.
- `decodeTrack()` returns a `Track` and rejects on failure instead of returning `null`.
- `unmarkFailedAddress()` and `unmarkAllFailedAddress()` reject on failure instead of returning `false`.
- `manager.spawnPlayer()`, `manager.routeFreePost()`, `node.send()` and `player.bands` have been removed. `player.VoiceUpdateState` is now `player.voice`.

## License

[Apache-2.0](LICENSE)
