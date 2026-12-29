import { titleOf } from "../utils/format.js";
import { HINT, NO } from "../utils/replies.js";
import { nowPlaying, showCard } from "./card.js";
import manager from "./manager.js";

const say = (player, message) =>
  player.textChannel?.send(message).catch(console.error);

manager.on("ready", (node) => console.log(`[node] ${node.id} is ready`));
manager.on("error", (source, error) => {
  if (error?.type === "WebSocketClosedEvent")
    console.log(`[voice closed] ${error.code} ${error.reason}`);
  else console.error("[error]", error);
});
manager.on("warn", (text) => console.warn("[warn]", text));
manager.on("start", (player, track) => {
  console.log("[start]", titleOf(track));
  showCard(player, () => player.textChannel?.send(nowPlaying(player, track, 0)));
});
manager.on("end", (player, track, packet) =>
  console.log("[end]", titleOf(track), `(${packet.reason})`)
);
manager.on("stuck", (player, track) => console.warn("[stuck]", titleOf(track)));
manager.on("exception", (player, track, packet) => {
  console.error("[exception]", titleOf(track), packet.exception);
  say(player, `${NO} Could not play **${titleOf(track)}**.`);
});
manager.on("queueEnd", (player) => {
  console.log("[queueEnd]");
  say(player, `${HINT} The queue has ended. Add more with \`/play\`, or use \`/leave\`.`);
});
