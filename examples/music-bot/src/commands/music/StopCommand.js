import { command } from "aypa";
import { playingOf } from "../../music/players.js";
import { OK } from "../../utils/replies.js";

export default command({
  name: "stop",
  category: "music",
  description: "Stop the song and keep the queue",
  guildOnly: true,
  async run(interaction) {
    await playingOf(interaction).stop();
    await interaction.reply(`${OK} The player has stopped and the queue was kept. Use \`/play\` to start again.`);
  },
});
