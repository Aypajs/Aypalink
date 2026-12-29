import { command } from "aypa";
import { playingOf } from "../../music/players.js";
import { titleOf } from "../../utils/format.js";
import { hint, OK } from "../../utils/replies.js";

export default command({
  name: "pause",
  category: "music",
  description: "Pause the song",
  guildOnly: true,
  async run(interaction) {
    const player = playingOf(interaction);
    if (player.paused) throw hint("The player is already paused! Use `/resume` to continue.");
    await player.pause(true);
    await interaction.reply(`${OK} Paused **${titleOf(player.track)}**. Use \`/resume\` to continue.`);
  },
});
