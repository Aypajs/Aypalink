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
- If the server already has a player, `create()` returns it and doesn't join again. Use `destroy()` rather than `disconnect()` when you are done.

## The bot joins but there is no sound

- Pass every raw packet to `manager.packetUpdate(packet)`.
- Enable the `GuildVoiceStates` intent.
- Check `player.state.connected`. If it stays `false`, Lavalink can't reach Discord's voice server. Make sure its firewall allows outgoing UDP.
- Check `player.paused` and `player.volume`.

## Voice connection closed with code 4017

Discord requires encrypted voice, and your Lavalink server doesn't support it. Update to Lavalink 4.2 or later.

## YouTube tracks don't load

- Install the [youtube-source](https://github.com/lavalink-devs/youtube-source) plugin and turn off the built-in source, as shown in [Lavalink server](/guide/lavalink).
- Update the plugin. YouTube changes often, and old versions stop working.
- If it asks you to sign in, read the plugin's notes on OAuth and `poToken`. The limit is on YouTube's side.

## The music restarts after a connection drop

Turn on [`resume`](/guide/nodes#when-a-connection-drops) and lower `retryDelay`.

## Still stuck?

[Open an issue](https://github.com/Aypajs/Aypalink/issues) with your Aypalink, Lavalink and Node.js versions, the error, and the matching part of the Lavalink log. Remove your bot token and node password first.
