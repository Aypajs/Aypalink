import { command } from "aypa";
import { playerOf } from "../../music/players.js";
import { OK } from "../../utils/replies.js";

export default command({
  name: "leave",
  category: "music",
  description: "Leave the channel and forget the queue",
  guildOnly: true,
  async run(interaction) {
    await playerOf(interaction).destroy();
    await interaction.reply(`${OK} The player has stopped and the queue was cleared.`);
  },
});
