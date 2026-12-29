import type { CommandInteraction } from "aypa";
import type { Player, Track } from "aypalink";
import { problem } from "../utils/replies.ts";
import manager from "./manager.ts";

/** The last position that Lavalink reported for each player, and when. */
const reports = new WeakMap<Player, { position: number; at: number }>();

/** Joins the voice channel of the person. Also joins again if the bot was disconnected. */
export function join({ guild, channel, member }: CommandInteraction): Player {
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
    player.on("playerUpdate", () => reports.set(player, { position: player.position, at: Date.now() }));
  return player;
}

/** The player of this server. Stops the command if there is none. */
export function playerOf(interaction: CommandInteraction): Player {
  const player = manager.get(interaction.guildId ?? "");
  if (!player) throw problem("There must be music playing to use that! Start with `/play`.");
  return player;
}

/** Like `playerOf()`, but also stops the command if no song is playing. */
export function playingOf(interaction: CommandInteraction): { player: Player; track: Track } {
  const player = playerOf(interaction);
  const { track } = player;
  if (!track) throw problem("No song is playing. Use `/play` to start the queue.");
  return { player, track };
}

/** Lavalink reports the position every 5 seconds. This adds the time since then. */
export function positionOf(player: Player): number {
  const { track, position } = player;
  const report = reports.get(player);
  const moving = report?.position === position && player.playing && player.state.connected;
  const now = moving ? position + Date.now() - report.at : position;
  return track?.isStream ? now : Math.min(now, track?.duration ?? now);
}
