import { command } from "aypa";
import { playerOf } from "../../music/players.js";
import { OK } from "../../utils/replies.js";

export default command({
  name: "clear",
  category: "music",
  description: "Remove all songs that come next",
  guildOnly: true,
  async run(interaction) {
    const removed = playerOf(interaction).queue.splice(1);
    await interaction.reply(`${OK} Removed **${removed.length}** ${removed.length === 1 ? "song" : "songs"} from the queue.`);
  },
});
