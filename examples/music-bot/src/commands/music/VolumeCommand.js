import { command } from "aypa";
import { playerOf } from "../../music/players.js";
import { volumeIcon } from "../../utils/format.js";

export default command({
  name: "volume",
  category: "music",
  description: "Show or change the volume",
  guildOnly: true,
  options: {
    percent: { type: "integer", description: "100 is normal", min: 0, max: 200 },
  },
  async run(interaction, { percent }) {
    const player = playerOf(interaction);
    const old = player.volume;
    if (percent === undefined)
      return interaction.reply(`${volumeIcon(old)} Current volume is \`${old}\`.`);
    await player.setVolume(percent);
    await interaction.reply(`${volumeIcon(percent)} Volume changed from \`${old}\` to \`${percent}\`.`);
  },
});
