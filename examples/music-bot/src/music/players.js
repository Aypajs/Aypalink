import { problem } from "../utils/replies.js";
import manager from "./manager.js";

/** Joins the voice channel of the person. Also joins again if the bot was disconnected. */
export function join({ guild, channel, member }) {
  const voiceChannel = member?.voice?.channel;
  if (!guild || !voiceChannel) throw problem("You must be in a voice channel to use that!");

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
}

/** The player of this server. Stops the command if there is none. */
export function playerOf(interaction) {
  const player = manager.get(interaction.guildId);
  if (!player) throw problem("There must be music playing to use that! Start with `/play`.");
  return player;
}

/** Like `playerOf()`, but also stops the command if no song is playing. */
export function playingOf(interaction) {
  const player = playerOf(interaction);
  if (!player.track) throw problem("No song is playing. Use `/play` to start the queue.");
  return player;
}

/** Lavalink reports the position every 5 seconds. This adds the time since then. */
export function positionOf(player) {
  const { report, track, position } = player;
  const moving = player.playing && player.state.connected && report?.position === position;
  const now = moving ? position + Date.now() - report.at : position;
  return track?.isStream ? now : Math.min(now, track?.duration ?? now);
}
