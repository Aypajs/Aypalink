import { command } from "aypa";
import { playingOf } from "../../music/players.ts";
import { lengthOf, time } from "../../utils/format.ts";
import { OK, problem } from "../../utils/replies.ts";

export default command({
  name: "seek",
  category: "music",
  description: "Jump to a point in the song",
  guildOnly: true,
  options: {
    seconds: { type: "integer", description: "Seconds from the start", required: true, min: 0 },
  },
  async run(interaction, { seconds }) {
    const { player, track } = playingOf(interaction);
    if (!track.isSeekable) throw problem("You cannot jump to a point in this song!");
    if (seconds * 1000 >= track.duration)
      throw problem(`This song is only \`${time(track.duration)}\` long!`);
    await player.seek(seconds * 1000);
    await interaction.reply(`${OK} Moved to \`[${time(seconds * 1000)}/${lengthOf(track)}]\`.`);
  },
});
