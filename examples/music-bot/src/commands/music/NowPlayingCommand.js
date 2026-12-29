import { command } from "aypa";
import { nowPlaying, showCard } from "../../music/card.js";
import { playingOf } from "../../music/players.js";

export default command({
  name: "nowplaying",
  category: "music",
  description: "Show the current song",
  guildOnly: true,
  async run(interaction) {
    const player = playingOf(interaction);
    await interaction.defer();
    await showCard(player, () => interaction.editReply(nowPlaying(player, player.track)));
  },
});
