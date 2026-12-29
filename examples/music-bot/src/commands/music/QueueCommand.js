import { command } from "aypa";
import { playerOf } from "../../music/players.js";
import { lengthOf, titleOf, total } from "../../utils/format.js";
import { COLOR, hint, OK } from "../../utils/replies.js";

export default command({
  name: "queue",
  category: "music",
  description: "Show the queue",
  guildOnly: true,
  async run(interaction) {
    const player = playerOf(interaction);
    const [current, ...next] = player.queue;
    if (!current) throw hint("There is no music in the queue!");
    const lines = next.slice(0, 10).map(
      (track, i) =>
        `\`${i + 1}.\` \`[${lengthOf(track)}]\` **${titleOf(track).slice(0, 80)}**` +
        (track.requester ? ` - <@${track.requester.id}>` : "")
    );
    if (next.length > 10) lines.push(`...and **${next.length - 10}** more`);
    const icon = !player.track ? "⏹" : player.paused ? "⏸" : "▶";
    await interaction.reply({
      content:
        `${icon} **${titleOf(current)}**\n` +
        `${OK} Current Queue | ${next.length} ${next.length === 1 ? "entry" : "entries"} | \`${total(next)}\``,
      embeds: [{ color: COLOR, description: lines.join("\n") || "Nothing comes next." }],
    });
  },
});
