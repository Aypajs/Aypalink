import { command, UserError } from "aypa";
import type { Track } from "aypalink";
import { hasCard, nowPlaying, showCard } from "../../music/card.ts";
import manager from "../../music/manager.ts";
import { join } from "../../music/players.ts";
import { search } from "../../music/search.ts";
import { lengthOf, titleOf, total } from "../../utils/format.ts";
import { HINT, hint, NO, OK, problem, SEARCHING } from "../../utils/replies.ts";

export default command({
  name: "play",
  category: "music",
  description: "Play a song. Without one: join, or continue a paused song",
  guildOnly: true,
  options: {
    song: { type: "string", description: "A link or a name" },
  },
  async run(interaction, { song }) {
    const { channel, guildId, member, user } = interaction;
    // Before searching, so that nobody waits for nothing.
    if (!member?.voice?.channel) throw problem("You must be in a voice channel to use that!");

    if (!song) {
      const old = manager.get(guildId ?? "");
      const waiting = old?.queue.length && (old.paused || !old.track || !old.voiceChannel);
      const track = old?.track;
      const player = join(interaction);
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
      if (track && !hasCard(player))
        await showCard(player, () => channel?.send(nowPlaying(player, track)));
      return;
    }

    const shown = song.replaceAll("`", "").slice(0, 200);
    await interaction.reply(`${SEARCHING} Searching... \`${shown}\``);
    let tracks: Track[];
    try {
      tracks = await search(song, user);
      if (!tracks.length) throw hint(`No results found for \`${shown}\`.`);
    } catch (error) {
      // Replaces "Searching..." with what went wrong.
      if (!(error instanceof UserError)) console.error("[/play]", error);
      const text = error instanceof UserError ? error.message : `${NO} Error loading the song.`;
      return interaction.editReply(text);
    }

    const player = join(interaction);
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
});
