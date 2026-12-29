// A music bot with slash commands, made with Aypalink and Aypa.
// The look of the answers is inspired by https://github.com/jagrosh/MusicBot.
import { Client, UserError } from "aypa";
import { Manager } from "aypalink";

const client = new Client(process.env.BOT_TOKEN, {
  intents: ["guilds", "guildVoiceStates"],
});

const manager = new Manager(
  client,
  [
    {
      id: "main",
      host: process.env.LAVALINK_HOST || "localhost",
      port: Number(process.env.LAVALINK_PORT || 2333),
      password: process.env.LAVALINK_PASSWORD || "youshallnotpass",
      secure: process.env.LAVALINK_SECURE === "true",
    },
  ],
  {
    send: (payload) =>
      client.guilds
        .get(payload.d.guild_id)
        ?.shard.send(payload)
        .catch(console.error),
  }
);

client.on("raw", (packet) => manager.packetUpdate(packet));
client.on("error", (error) => console.error("[bot error]", error));

const OK = "🎶";
const HINT = "💡";
const NO = "🚫";
const SEARCHING = "🔎";
const COLOR = 0x5865f2;

const say = (player, message) =>
  player.textChannel?.send(message).catch(console.error);

/** An answer that only the person who used the command sees. */
const problem = (text) => new UserError(`${NO} ${text}`);
const hint = (text) => new UserError(`${HINT} ${text}`);

manager.on("ready", (node) => console.log(`[node] ${node.id} is ready`));
manager.on("error", (source, error) => {
  if (error?.type === "WebSocketClosedEvent")
    console.log(`[voice closed] ${error.code} ${error.reason}`);
  else console.error("[error]", error);
});
manager.on("warn", (text) => console.warn("[warn]", text));
manager.on("start", (player, track) => {
  console.log("[start]", titleOf(track));
  showCard(player, () => player.textChannel?.send(nowPlaying(player, track, 0)));
});
manager.on("end", (player, track, packet) =>
  console.log("[end]", titleOf(track), `(${packet.reason})`)
);
manager.on("stuck", (player, track) => console.warn("[stuck]", titleOf(track)));
manager.on("exception", (player, track, packet) => {
  console.error("[exception]", titleOf(track), packet.exception);
  say(player, `${NO} Could not play **${titleOf(track)}**.`);
});
manager.on("queueEnd", (player) => {
  console.log("[queueEnd]");
  say(player, `${HINT} The queue has ended. Add more with \`/play\`, or use \`/leave\`.`);
});

/** MP3 files often have no title, so show the file name instead. */
function titleOf(track) {
  if (track.title && track.title !== "Unknown title") return track.title;
  return track.uri?.split("/").pop() || "Unknown title";
}

function time(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const lengthOf = (track) => (track.isStream ? "LIVE" : time(track.duration));

const total = (tracks) =>
  time(tracks.reduce((sum, track) => sum + (track.isStream ? 0 : track.duration), 0));

function volumeIcon(volume) {
  if (volume === 0) return "🔇";
  if (volume < 30) return "🔈";
  return volume < 70 ? "🔉" : "🔊";
}

function progressBar(position, track) {
  const length = 12;
  const part = track.isStream ? 0 : position / track.duration;
  const dot = Math.min(length - 1, Math.floor(part * length));
  return "▬".repeat(dot) + "🔘" + "▬".repeat(length - 1 - dot);
}

/** Lavalink reports the position every 5 seconds. This adds the time since then. */
function positionOf(player) {
  const { report, track, position } = player;
  const moving = player.playing && player.state.connected && report?.position === position;
  const now = moving ? position + Date.now() - report.at : position;
  return track?.isStream ? now : Math.min(now, track?.duration ?? now);
}

/** The newest card of each player, which moves while the song plays. */
const cards = new Map();

async function showCard(player, send) {
  await finishCard(player);
  try {
    const message = await send();
    if (message) cards.set(player, { message, track: player.track, shown: "" });
  } catch (error) {
    console.error("[card]", error);
  }
}

/** Turns the card into one line when its song is over. */
async function finishCard(player) {
  const card = cards.get(player);
  if (!card) return;
  cards.delete(player);
  const text = card.track ? `${OK} Played **${titleOf(card.track)}**.` : `${OK} Nothing is playing.`;
  await card.message.edit({ content: text, embeds: [] }).catch(() => {});
}

async function moveCards() {
  for (const [player, card] of cards) {
    const gone = manager.get(player.guild) !== player || !player.voiceChannel;
    if (gone || !player.track) {
      await finishCard(player);
      continue;
    }
    const next = nowPlaying(player, player.track);
    const text = JSON.stringify(next);
    if (text === card.shown) continue;
    card.shown = text;
    // Someone may have deleted the message.
    await card.message.edit(next).catch(() => {
      if (cards.get(player) === card) cards.delete(player);
    });
  }
}

// One round at a time, so that slow answers from Discord don't pile up.
async function keepMoving() {
  await moveCards().catch(console.error);
  setTimeout(keepMoving, 5000).unref();
}
keepMoving();

/** The card with the current song. */
function nowPlaying(player, track, position = positionOf(player)) {
  const { requester, thumbnail, uri } = track;
  const repeat = player.trackRepeat ? " 🔂" : player.queueRepeat ? " 🔁" : "";
  const next = player.queue[1];
  return {
    content: `${OK} **Now Playing in <#${player.voiceChannel}>...**`,
    embeds: [
      {
        color: COLOR,
        ...(requester && {
          author: { name: requester.displayName, icon_url: requester.avatarURL },
        }),
        title: titleOf(track).slice(0, 256),
        ...(uri && { url: uri }),
        ...(thumbnail && { thumbnail: { url: thumbnail } }),
        description:
          `${player.paused ? "⏸" : "▶"} ${progressBar(position, track)} ` +
          `\`[${time(position)}/${lengthOf(track)}]\` ${volumeIcon(player.volume)}${repeat}`,
        footer: {
          text: `Source: ${track.author || track.sourceName}${next ? ` • Next: ${titleOf(next).slice(0, 100)}` : ""}`,
        },
      },
    ],
  };
}

function playerOf(interaction) {
  const player = manager.get(interaction.guildId);
  if (!player) throw problem("There must be music playing to use that! Start with `/play`.");
  return player;
}

function playingOf(interaction) {
  const player = playerOf(interaction);
  if (!player.track) throw problem("No song is playing. Use `/play` to start the queue.");
  return player;
}

async function load(song, user) {
  // Takes the link out of pasted text such as <link> or [name](link).
  const query = /https?:\/\/[^\s<>)]+/.exec(song)?.[0] ?? song;
  const result = await manager.resolveTrack(query, "yt", user);
  if (result.exception)
    throw problem(`Error loading: ${result.exception.message}`);
  return result.loadType === "playlist"
    ? result.tracks
    : result.tracks.slice(0, 1);
}

const command = (name, description, run, options = {}) =>
  client.command({ name, description, guildOnly: true, options, run });

command(
  "play",
  "Play a song. Without one: join, or continue a paused song",
  async (interaction, { song }) => {
    const { guild, channel, member, user } = interaction;
    const voiceChannel = member?.voice?.channel;
    if (!guild || !voiceChannel) throw problem("You must be in a voice channel to use that!");

    // Creates the player and joins. Also joins again if the bot was disconnected.
    const join = () => {
      const old = manager.get(guild.id);
      const player = manager.create({
        guild,
        voiceChannel,
        textChannel: channel ?? undefined,
        selfDeaf: true,
      });
      if (player !== old)
        player.on("playerUpdate", () => {
          player.report = { position: player.position, at: Date.now() };
        });
      return player;
    };

    if (!song) {
      const old = manager.get(guild.id);
      const waiting = old?.queue.length && (old.paused || !old.track || !old.voiceChannel);
      const track = old?.track;
      const player = join();
      if (!waiting)
        return interaction.reply(
          `${HINT} **Play Commands:**\n\n` +
            "`/play <song name>` - plays the first result from YouTube\n" +
            "`/play <link>` - plays a song, playlist or stream"
        );
      await player.play({ noReplace: true });
      await player.pause(false);
      await interaction.reply(`${OK} Resumed **${titleOf(player.queue[0])}**.`);
      // Its card ended when the bot was disconnected. A stopped song gets one from "start".
      if (track && !cards.has(player))
        await showCard(player, () => channel?.send(nowPlaying(player, track)));
      return;
    }

    const shown = song.replaceAll("`", "").slice(0, 200);
    await interaction.reply(`${SEARCHING} Searching... \`${shown}\``);
    let tracks;
    try {
      tracks = await load(song, user);
      if (!tracks.length) throw hint(`No results found for \`${shown}\`.`);
    } catch (error) {
      // Replaces "Searching..." with what went wrong.
      if (!(error instanceof UserError)) console.error("[/play]", error);
      const text = error instanceof UserError ? error.message : `${NO} Error loading the song.`;
      return interaction.editReply(text);
    }

    const player = join();
    const position = player.queue.length;
    player.queue.push(...tracks);
    await player.play({ noReplace: true });

    const [first] = tracks;
    await interaction.editReply(
      tracks.length > 1
        ? `${OK} Added **${tracks.length}** songs to the queue \`[${total(tracks)}]\`.`
        : `${OK} Added **${titleOf(first)}** (\`${lengthOf(first)}\`) ` +
            (position ? `to the queue at position ${position}.` : "to begin playing.")
    );
  },
  { song: { type: "string", description: "A link or a name" } }
);

command("pause", "Pause the song", async (interaction) => {
  const player = playingOf(interaction);
  if (player.paused) throw hint("The player is already paused! Use `/resume` to continue.");
  await player.pause(true);
  await interaction.reply(`${OK} Paused **${titleOf(player.track)}**. Use \`/resume\` to continue.`);
});

command("resume", "Continue the song", async (interaction) => {
  const player = playingOf(interaction);
  if (!player.paused) throw hint("The player is not paused.");
  await player.pause(false);
  await interaction.reply(`${OK} Resumed **${titleOf(player.track)}**.`);
});

command(
  "skip",
  "Skip to the next song",
  async (interaction, { amount = 1 }) => {
    const player = playerOf(interaction);
    const [track] = player.queue;
    if (!track) throw problem("There is nothing in the queue!");
    if (amount > player.queue.length)
      throw problem(`The amount must be between 1 and ${player.queue.length}!`);
    await player.skip(amount);
    await interaction.reply(`${OK} Skipped ${amount === 1 ? `**${titleOf(track)}**` : `**${amount}** songs`}.`);
  },
  { amount: { type: "integer", description: "How many songs", min: 1 } }
);

command("stop", "Stop the song and keep the queue", async (interaction) => {
  await playingOf(interaction).stop();
  await interaction.reply(`${OK} The player has stopped and the queue was kept. Use \`/play\` to start again.`);
});

command(
  "seek",
  "Jump to a point in the song",
  async (interaction, { seconds }) => {
    const player = playingOf(interaction);
    if (!player.track.isSeekable) throw problem("You cannot jump to a point in this song!");
    if (seconds * 1000 >= player.track.duration)
      throw problem(`This song is only \`${time(player.track.duration)}\` long!`);
    await player.seek(seconds * 1000);
    await interaction.reply(`${OK} Moved to \`[${time(seconds * 1000)}/${lengthOf(player.track)}]\`.`);
  },
  { seconds: { type: "integer", description: "Seconds from the start", required: true, min: 0 } }
);

command(
  "volume",
  "Show or change the volume",
  async (interaction, { percent }) => {
    const player = playerOf(interaction);
    const old = player.volume;
    if (percent === undefined)
      return interaction.reply(`${volumeIcon(old)} Current volume is \`${old}\`.`);
    await player.setVolume(percent);
    await interaction.reply(`${volumeIcon(percent)} Volume changed from \`${old}\` to \`${percent}\`.`);
  },
  { percent: { type: "integer", description: "100 is normal", min: 0, max: 200 } }
);

command(
  "loop",
  "Repeat the song or the queue",
  async (interaction, { mode }) => {
    const player = playerOf(interaction).removeRepeat();
    if (mode === "song") player.setTrackRepeat(true);
    if (mode === "queue") player.setQueueRepeat(true);
    await interaction.reply(`${OK} Repeat mode is now \`${mode}\`.`);
  },
  {
    mode: {
      type: "string",
      description: "What to repeat",
      required: true,
      choices: ["off", "song", "queue"],
    },
  }
);

command("queue", "Show the queue", async (interaction) => {
  const player = playerOf(interaction);
  const [current, ...next] = player.queue;
  if (!current) throw hint("There is no music in the queue!");
  const lines = next.slice(0, 10).map(
    (track, i) =>
      `\`${i + 1}.\` \`[${lengthOf(track)}]\` **${titleOf(track).slice(0, 80)}**` +
      (track.requester ? ` - <@${track.requester.id}>` : "")
  );
  if (next.length > 10) lines.push(`...and **${next.length - 10}** more`);
  const icon = !player.track ? "⏹" : player.paused ? "⏸" : "▶";
  await interaction.reply({
    content:
      `${icon} **${titleOf(current)}**\n` +
      `${OK} Current Queue | ${next.length} ${next.length === 1 ? "entry" : "entries"} | \`${total(next)}\``,
    embeds: [{ color: COLOR, description: lines.join("\n") || "Nothing comes next." }],
  });
});

command("nowplaying", "Show the current song", async (interaction) => {
  const player = playingOf(interaction);
  await interaction.defer();
  await showCard(player, () => interaction.editReply(nowPlaying(player, player.track)));
});

command("shuffle", "Mix the songs that come next", async (interaction) => {
  const { queue } = playerOf(interaction);
  if (queue.length < 3) throw hint("There are not enough songs in the queue to shuffle!");
  // The first one is playing, so it stays where it is.
  for (let i = queue.length - 1; i > 1; i--) {
    const j = 1 + Math.floor(Math.random() * i);
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  await interaction.reply(`${OK} Shuffled **${queue.length - 1}** songs.`);
});

command(
  "remove",
  "Remove a song from the queue",
  async (interaction, { number }) => {
    const { queue } = playerOf(interaction);
    if (queue.length < 2) throw problem("There is nothing in the queue!");
    if (number >= queue.length)
      throw problem(`The number must be between 1 and ${queue.length - 1}!`);
    const [track] = queue.splice(number, 1);
    await interaction.reply(`${OK} Removed **${titleOf(track)}** from the queue.`);
  },
  { number: { type: "integer", description: "The number in /queue", required: true, min: 1 } }
);

command("clear", "Remove all songs that come next", async (interaction) => {
  const removed = playerOf(interaction).queue.splice(1);
  await interaction.reply(`${OK} Removed **${removed.length}** ${removed.length === 1 ? "song" : "songs"} from the queue.`);
});

command("leave", "Leave the channel and forget the queue", async (interaction) => {
  await playerOf(interaction).destroy();
  await interaction.reply(`${OK} The player has stopped and the queue was cleared.`);
});

await client.connect();
await client.syncCommands();
manager.start(client.user.id);
console.log(`${client.user.tag} is online. Press Ctrl+C to stop.`);

let stopping = false;

/** Leaves the voice channels before the bot goes offline. */
async function stop() {
  // Pressing Ctrl+C again stops at once.
  if (stopping) process.exit(1);
  stopping = true;
  console.log("Stopping...");
  setTimeout(() => process.exit(1), 8000).unref();

  await Promise.allSettled([...manager.players.values()].map((player) => player.destroy()));
  if (process.env.REMOVE_COMMANDS_ON_STOP === "true")
    await client.rest
      .put(`/applications/${client.user.id}/commands`, { body: [] })
      .then(() => console.log("The commands are removed. They come back when the bot starts."))
      .catch((error) => console.error("Could not remove the commands:", error));
  client.close();
  process.exit(0);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
// The terminal window was closed.
process.on("SIGHUP", stop);
