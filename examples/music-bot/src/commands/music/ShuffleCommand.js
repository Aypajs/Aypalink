import { command } from "aypa";
import { playerOf } from "../../music/players.js";
import { hint, OK } from "../../utils/replies.js";

export default command({
  name: "shuffle",
  category: "music",
  description: "Mix the songs that come next",
  guildOnly: true,
  async run(interaction) {
    const { queue } = playerOf(interaction);
    if (queue.length < 3) throw hint("There are not enough songs in the queue to shuffle!");
    // The first one is playing, so it stays where it is.
    for (let i = queue.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(Math.random() * i);
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    await interaction.reply(`${OK} Shuffled **${queue.length - 1}** songs.`);
  },
});
