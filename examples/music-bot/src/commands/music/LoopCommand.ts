import { command } from "aypa";
import { playerOf } from "../../music/players.ts";
import { OK } from "../../utils/replies.ts";

export default command({
  name: "loop",
  category: "music",
  description: "Repeat the song or the queue",
  guildOnly: true,
  options: {
    mode: {
      type: "string",
      description: "What to repeat",
      required: true,
      choices: ["off", "song", "queue"],
    },
  },
  async run(interaction, { mode }) {
    const player = playerOf(interaction).removeRepeat();
    if (mode === "song") player.setTrackRepeat(true);
    if (mode === "queue") player.setQueueRepeat(true);
    await interaction.reply(`${OK} Repeat mode is now \`${mode}\`.`);
  },
});
