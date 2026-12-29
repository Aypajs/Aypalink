# Music bot

A complete music bot with slash commands in TypeScript, made with Aypalink and [Aypa](https://aypajs.github.io/Aypa/). It shows a "Now Playing" card that moves while the song plays.

## Requirements

- Node.js 22.18 or later, which runs TypeScript without a build step
- A [Lavalink server](https://aypajs.github.io/Aypalink/guide/lavalink), version 4.2 or later
- A Discord bot that you added to your server with the `bot` and `applications.commands` scopes. It needs permission to view the text channel, send messages, embed links, connect and speak.

## Start it

1. Copy this folder and run `yarn` in it.
2. Copy `.env.example` to `.env`, and fill in your bot's token and your Lavalink server. Never share or commit `.env`.
3. Run `yarn start`.

Then join a voice channel and use `/play` with a link or a song name.

YouTube currently blocks many songs for Lavalink servers. If a song doesn't play, [try a direct link to an MP3 file](https://aypajs.github.io/Aypalink/guide/troubleshooting#youtube-tracks-don-t-load) first.

## Folders

```
src/
  bot.ts            Starts the bot
  client/
    client.ts       The Discord bot
  commands/
    music/          One file for each command
  events/           What the bot does with events from Discord
  music/
    manager.ts      The connection to Lavalink
    events.ts       What happens when a song starts, ends or fails
    players.ts      Joining, and finding the player of a server
    search.ts       Finding songs
    card.ts         The "Now Playing" card
  utils/
    format.ts       Times, titles and the progress bar
    replies.ts      The emojis and errors of the answers
    stop.ts         Leaving the voice channels when the bot stops
```

To add a command, put a new file in `src/commands`. The bot finds it by itself. [Commands in files](https://aypajs.github.io/Aypa/guide/folders) explains how.

After you change something, `yarn run check` looks for mistakes in the types.

## Commands

| Command | What it does |
| --- | --- |
| `/play` | Adds a link or a song name. Without one, it joins your channel or continues a paused song. |
| `/pause`, `/resume` | Pauses or continues |
| `/skip` | Skips one song, or several with `amount` |
| `/stop` | Stops and keeps the queue |
| `/seek` | Jumps to a point in the song |
| `/volume` | Shows or changes the volume |
| `/loop` | Repeats the song, the queue or nothing |
| `/queue`, `/nowplaying` | Shows the queue or the current song |
| `/shuffle`, `/remove`, `/clear` | Changes the songs that come next |
| `/leave` | Leaves the channel and forgets the queue |

Everyone in the server can use every command. To limit that, change the permissions of the commands in your server settings, under **Integrations**.

The look of the answers is inspired by [MusicBot](https://github.com/jagrosh/MusicBot).
