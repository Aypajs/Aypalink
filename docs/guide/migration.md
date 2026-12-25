# Migrate from 0.0.2

Version 0.1.0 moves to Lavalink 4 and changes how the queue works. Install it with `yarn add aypalink@beta`.

## Checklist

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

## Replace your queue code

Before, your bot had to move the queue forward:

```js
// 0.0.2
manager.on("end", (player) => {
  player.queue.shift();
  if (player.queue.length) player.play();
  else player.destroy();
});
```

Now only the end of the queue needs handling:

```js
// 0.1.0
manager.on("queueEnd", (player) => player.destroy().catch(console.error));
```

Remove the old listener completely. `end` is also emitted when you call `skip()`, so shifting the queue there would drop an extra track.
