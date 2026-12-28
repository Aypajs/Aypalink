# Troubleshooting

Start by listening to the errors. Most problems show up here or in the Lavalink console.

```js
manager.on("error", (source, error) => console.error(error));
manager.on("exception", (player, track, packet) => console.error(packet));
```

## "No nodes are connected."

The bot isn't connected to Lavalink.

- Check that Lavalink is running and that `host` and `port` match its `application.yml`.
- Call `manager.start(client.user.id)` after the bot has logged in, and wait for the `ready` event.
- Listen for `error`. The reason for the failed connection is there.

## "Unexpected server response: 401"

The password is wrong. The node's `password` must match `lavalink.server.password` in `application.yml`.

## "Unexpected server response: 404"

Your Lavalink server is probably version 3. Aypalink needs version 4.2 or later.

## The bot doesn't join the voice channel

- The `send` option must pass the payload to the right shard. Compare it with [the example](/guide/getting-started#a-complete-bot).
- The bot needs permission to **Connect** and **Speak**.
- If the server already has a player that is in a voice channel, `create()` returns it and doesn't move it. Call `destroy()` when you are done, so that the next `create()` starts with an empty queue.

## The bot joins but there is no sound

- Pass every raw packet to `manager.packetUpdate(packet)`.
- Enable the `GuildVoiceStates` intent.
- Check `player.state.connected`. If it stays `false`, Lavalink can't reach Discord's voice server. Make sure its firewall allows outgoing UDP.
- Check `player.paused` and `player.volume`.

## Voice connection closed with code 4017

Discord requires encrypted voice, and your Lavalink server doesn't support it. Update to Lavalink 4.2 or later.

## YouTube tracks don't load

As of December 2026, YouTube blocks many songs for Lavalink servers, even with version 1.18.2 of the plugin. Searching still works, but playing fails and the `exception` event reports "All clients failed to load the item" with reasons such as:

- "This video requires login"
- "Sign in to confirm you're not a bot"
- "Not success status code: 403"

The block is between YouTube and Lavalink, so changing your Aypalink code won't fix it. To check that the rest of your setup works, play a direct link to an MP3 file:

```js
const result = await manager.resolveTrack(
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"
);
```

If that plays, only YouTube is affected. For YouTube itself:

- Install the [youtube-source](https://github.com/lavalink-devs/youtube-source) plugin and turn off the built-in source, as shown in [Lavalink server](/guide/lavalink).
- Update the plugin. YouTube changes often, and old versions stop working.
- If it asks you to sign in, read the plugin's notes on OAuth and `poToken`. The limit is on YouTube's side.

## The music restarts after a connection drop

Turn on [`resume`](/guide/nodes#when-a-connection-drops) and lower `retryDelay`.

## Still stuck?

[Open an issue](https://github.com/Aypajs/Aypalink/issues) with your Aypalink, Lavalink and Node.js versions, the error, and the matching part of the Lavalink log. Remove your bot token and node password first.
