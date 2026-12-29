import { command } from "aypa";
import { playingOf } from "../../music/players.js";
import { titleOf } from "../../utils/format.js";
import { hint, OK } from "../../utils/replies.js";

export default command({
  name: "resume",
  category: "music",
  description: "Continue the song",
  guildOnly: true,
  async run(interaction) {
    const player = playingOf(interaction);
    if (!player.paused) throw hint("The player is not paused.");
    await player.pause(false);
    await interaction.reply(`${OK} Resumed **${titleOf(player.track)}**.`);
  },
});
