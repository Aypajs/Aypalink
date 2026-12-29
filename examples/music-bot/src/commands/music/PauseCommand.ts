import { command } from "aypa";
import { playingOf } from "../../music/players.ts";
import { titleOf } from "../../utils/format.ts";
import { hint, OK } from "../../utils/replies.ts";

export default command({
  name: "pause",
  category: "music",
  description: "Pause the song",
  guildOnly: true,
  async run(interaction) {
    const { player, track } = playingOf(interaction);
    if (player.paused) throw hint("The player is already paused! Use `/resume` to continue.");
    await player.pause(true);
    await interaction.reply(`${OK} Paused **${titleOf(track)}**. Use \`/resume\` to continue.`);
  },
});
