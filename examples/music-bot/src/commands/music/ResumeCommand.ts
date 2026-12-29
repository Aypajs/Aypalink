import { command } from "aypa";
import { playingOf } from "../../music/players.ts";
import { titleOf } from "../../utils/format.ts";
import { hint, OK } from "../../utils/replies.ts";

export default command({
  name: "resume",
  category: "music",
  description: "Continue the song",
  guildOnly: true,
  async run(interaction) {
    const { player, track } = playingOf(interaction);
    if (!player.paused) throw hint("The player is not paused.");
    await player.pause(false);
    await interaction.reply(`${OK} Resumed **${titleOf(track)}**.`);
  },
});
