import { command } from "aypa";
import { playerOf } from "../../music/players.js";
import { titleOf } from "../../utils/format.js";
import { OK, problem } from "../../utils/replies.js";

export default command({
  name: "skip",
  category: "music",
  description: "Skip to the next song",
  guildOnly: true,
  options: {
    amount: { type: "integer", description: "How many songs", min: 1 },
  },
  async run(interaction, { amount = 1 }) {
    const player = playerOf(interaction);
    const [track] = player.queue;
    if (!track) throw problem("There is nothing in the queue!");
    if (amount > player.queue.length)
      throw problem(`The amount must be between 1 and ${player.queue.length}!`);
    await player.skip(amount);
    await interaction.reply(`${OK} Skipped ${amount === 1 ? `**${titleOf(track)}**` : `**${amount}** songs`}.`);
  },
});
