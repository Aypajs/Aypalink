import { command } from "aypa";
import { playerOf } from "../../music/players.ts";
import { titleOf } from "../../utils/format.ts";
import { OK, problem } from "../../utils/replies.ts";

export default command({
  name: "remove",
  category: "music",
  description: "Remove a song from the queue",
  guildOnly: true,
  options: {
    number: { type: "integer", description: "The number in /queue", required: true, min: 1 },
  },
  async run(interaction, { number }) {
    const { queue } = playerOf(interaction);
    if (queue.length < 2) throw problem("There is nothing in the queue!");
    if (number >= queue.length)
      throw problem(`The number must be between 1 and ${queue.length - 1}!`);
    const [track] = queue.splice(number, 1);
    await interaction.reply(`${OK} Removed **${titleOf(track)}** from the queue.`);
  },
});
