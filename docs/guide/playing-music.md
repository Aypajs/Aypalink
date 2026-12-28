# Playing music

## Find a track

`manager.resolveTrack()` takes a link or search words.

```js
// A link is loaded directly
await manager.resolveTrack("https://soundcloud.com/artist/song");

// Anything else is a search, on YouTube by default
await manager.resolveTrack("daft punk one more time");

// The second argument picks the source, the third is saved on each track
await manager.resolveTrack("daft punk one more time", "ytm", message.author);
```

| Source | Searches | Needs |
| --- | --- | --- |
| `yt` | YouTube | The youtube-source plugin |
| `ytm` | YouTube Music | The youtube-source plugin |
| `sc` | SoundCloud | Nothing extra |

Aypalink adds `search:` to the source name, so the prefixes of other Lavalink plugins work too. For example, `"sp"` becomes `spsearch:`.

## Read the result

`loadType` tells you what came back:

| `loadType` | `tracks` | Also set |
| --- | --- | --- |
| `track` | One track | |
| `search` | Matches, best first | |
| `playlist` | Every track in the playlist | `playlistInfo` |
| `empty` | None | |
| `error` | None | `exception` |

```js
const result = await manager.resolveTrack(query, "yt", message.author);

switch (result.loadType) {
  case "error":
    await message.reply(`Loading failed: ${result.exception?.message}`);
    break;
  case "empty":
    await message.reply("Nothing found.");
    break;
  case "playlist":
    player.queue.push(...result.tracks);
    await message.reply(`Added ${result.playlistInfo?.name}`);
    break;
  default:
    player.queue.push(result.tracks[0]);
}
```

`resolveTrack()` rejects when no node is connected or the request itself fails.

## Create a player

Each Discord server has one player. `create()` joins the voice channel:

```js
const player = manager.create({
  guild: message.guild,
  voiceChannel,
  textChannel: message.channel,
  selfDeaf: true,
});
```

If the server already has a player, `create()` returns that one and doesn't change its voice channel. If the bot was disconnected from voice, `create()` joins the channel you pass and keeps the queue. Use `manager.get(guildId)` to get a player without creating one.

`textChannel` is for your own use, such as announcing the next track. Aypalink never sends messages.

## Play

Push tracks to `player.queue`, then call `play()`. It plays the first track in the queue.

```js
player.queue.push(...result.tracks);
await player.play({ noReplace: true });
```

| Option | Meaning |
| --- | --- |
| `noReplace` | Do nothing if a track is already playing. Without it, `play()` restarts the first track. |
| `startTime` | Where to start, in milliseconds. |
| `volume` | Volume for this and the following tracks. |
| `pause` | Load the track without starting it. |

You don't need to wait for the voice connection before calling `play()`.

## Control it

```js
await player.pause(true); // pause
await player.pause(false); // resume
await player.seek(60_000); // jump to one minute
await player.setVolume(50); // 0 to 1000, where 100 is normal
await player.skip(); // next track
await player.stop(); // stop, but keep the queue
await player.destroy(); // leave the channel and remove the player
```

These return promises that reject if the request fails or a value is out of range. Check `track.isSeekable` before seeking, because live streams don't support it.

## Show what is playing

```js
const { track } = player;

if (track) {
  const length = track.isStream ? "live" : `${track.duration / 1000}s`;
  console.log(`${track.title} by ${track.author} (${length})`);
  console.log(`At ${player.position / 1000}s, volume ${player.volume}`);
}
```

`player.position` changes when Lavalink sends an update, every five seconds by default. `track.requester` holds whatever you passed as the third argument of `resolveTrack()`.

## Audio filters

There is no filter method yet, but you can send any request to the [Lavalink API](https://lavalink.dev/api/rest.html) yourself:

```js
const { node, guild } = player;

await manager.request(node, `sessions/${node.sessionId}/players/${guild}`, {
  method: "PATCH",
  body: { filters: { timescale: { speed: 1.2 } } },
});
```

Aypalink doesn't remember filters. Send them again if a node restarts.
