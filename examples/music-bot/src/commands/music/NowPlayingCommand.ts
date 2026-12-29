import { command } from "aypa";
import { nowPlaying, showCard } from "../../music/card.ts";
import { playingOf } from "../../music/players.ts";

export default command({
  name: "nowplaying",
  category: "music",
  description: "Show the current song",
  guildOnly: true,
  async run(interaction) {
    const { player, track } = playingOf(interaction);
    await interaction.defer();
    await showCard(player, () => interaction.editReply(nowPlaying(player, track)));
  },
});
