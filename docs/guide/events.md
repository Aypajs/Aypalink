# Events and errors

Listen on the manager. It reports events for every player and node.

```js
manager.on("start", (player, track) => {
  console.log(`Playing ${track.title} in ${player.guild}`);
});
```

## Track events

| Event | Arguments | When |
| --- | --- | --- |
| `start` | `player, track` | A track started |
| `end` | `player, track, packet` | A track ended, except when track repeat restarts it |
| `exception` | `player, track, packet` | A track failed |
| `stuck` | `player, track, packet` | A track stopped sending audio and is being skipped |
| `queueEnd` | `player` | Nothing is left to play |
| `playerDestroy` | `player` | A player was destroyed |

`packet.reason` in `end` is one of:

| Reason | Meaning |
| --- | --- |
| `finished` | It played to the end |
| `loadFailed` | It couldn't be played |
| `stopped` | `stop()` was called, or the last track was skipped |
| `replaced` | Another track took its place, for example after `skip()` |
| `cleanup` | Lavalink cleaned up an unused player |

Only `finished` and `loadFailed` move the queue forward.

## Node events

| Event | Arguments | When |
| --- | --- | --- |
| `ready` | `node` | A node is ready, also after each reconnect |
| `disconnect` | `code, node` | The connection to a node closed |
| `reconnecting` | `node` | A new attempt is about to start |

## Errors

| Event | Arguments | When |
| --- | --- | --- |
| `error` | `source, error` | Something failed in the background |
| `warn` | `message` | Lavalink sent an event that Aypalink doesn't know |

`source` is the node or player that had the problem. Note that `error` isn't always an `Error`: when Discord closes a voice connection, it is Lavalink's packet with a `code` and a `reason`.

```js
const { Node } = require("aypalink");

manager.on("error", (source, error) => {
  const name =
    source instanceof Node ? `node ${source.id}` : `player ${source.guild}`;
  console.error(`Problem with ${name}:`, error);
});
```

Without an `error` listener, Aypalink prints a process warning instead of crashing your bot.

Methods you call yourself don't use this event. They reject, so handle those where you call them:

```js
try {
  await player.setVolume(volume);
} catch (error) {
  await message.reply("Could not change the volume.");
}
```

## Tell users about a failed track

```js
manager.on("exception", async (player, track, packet) => {
  console.error(track.title, packet.exception);
  await announce(player, `Skipped ${track.title}, it could not be played.`);
});
```

You don't need to skip it yourself, the queue moves on.

## When the bot is removed from the channel

If someone disconnects the bot, its player and queue stay in memory. Remove them with a listener:

::: code-group

```js [Aypa]
client.on("voiceChange", ({ guildId, userId, after }) => {
  if (userId !== client.user.id || after) return;
  manager.get(guildId)?.destroy().catch(console.error);
});
```

```js [discord.js]
client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  if (newState.id !== client.user.id || newState.channelId) return;
  manager.get(newState.guild.id)?.destroy().catch(console.error);
});
```

:::

## Debugging

| Event | Arguments | When |
| --- | --- | --- |
| `debug` | `result` | A track was loaded or decoded |
| `raw` | `packet` | Any message arrived from a node |
