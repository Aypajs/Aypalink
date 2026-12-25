# Queue and repeat

`player.queue` is a normal array of tracks. While music plays, `queue[0]` is the current track and the rest are waiting.

## What happens when a track ends

You don't call `play()` for the next track. When a track finishes, Aypalink:

1. emits `end`,
2. removes the track from the queue,
3. plays the next one, or emits `queueEnd` if there is none.

A track that fails or gets stuck is skipped in the same way.

```js
manager.on("queueEnd", async (player) => {
  await player.destroy().catch(console.error);
});
```

If your `end` listener calls `play()`, `skip()`, `stop()` or `destroy()` straight away, that takes over and the automatic step is left out.

## Skip and stop

```js
await player.skip(); // the next track
await player.skip(3); // drop three tracks, including the current one
```

Skipping the last track stops the music and emits `queueEnd`. `skip()` rejects with a `RangeError` when the amount is below 1 or above the queue length, so check for an empty queue first:

```js
if (!player.queue.length) return message.reply("Nothing to skip.");
await player.skip();
```

`stop()` ends the current track but keeps the queue, and it doesn't emit `queueEnd`. Calling `play()` afterwards starts the same track from the beginning.

## Repeat

```js
player.setTrackRepeat(true); // repeat the current track
player.setQueueRepeat(true); // send finished tracks to the back
player.removeRepeat(); // turn both off
```

- If both are on, track repeat wins.
- `skip()` moves on even while track repeat is on.
- With queue repeat on, skipped tracks also go to the back.
- A track that fails is removed instead of repeated, so a broken track can't loop forever.
- A repeating track emits `start` each time but not `end`.

## Change the queue

Use normal array methods, and leave `queue[0]` alone while it plays:

```js
// Remove everything that is waiting
player.queue.splice(1);

// Remove the third track in the queue
player.queue.splice(2, 1);

// Play something next
player.queue.splice(1, 0, track);

// Shuffle what is waiting
const waiting = player.queue.splice(1);
for (let i = waiting.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [waiting[i], waiting[j]] = [waiting[j], waiting[i]];
}
player.queue.push(...waiting);
```

## Save a queue

The queue lives in memory and is lost when your bot restarts. `track.track` is a string that Lavalink can turn back into a track, so you can store those:

```js
const saved = player.queue.map((track) => track.track);

// Later
for (const encoded of saved) {
  player.queue.push(await manager.decodeTrack(encoded));
}
```

Restored tracks have no `requester`.
