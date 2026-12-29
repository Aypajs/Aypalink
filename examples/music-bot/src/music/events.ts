import type { Channel } from "aypa";
import type { LavalinkEvent, Node, Player, Track, TrackEndEvent } from "aypalink";
import { titleOf } from "../utils/format.ts";
import { HINT, NO } from "../utils/replies.ts";
import { nowPlaying, showCard } from "./card.ts";
import manager from "./manager.ts";

type ExceptionEvent = Extract<LavalinkEvent, { type: "TrackExceptionEvent" }>;

/** Where someone used /play. */
const channelOf = (player: Player) => player.textChannel as Channel | undefined;

const say = (player: Player, message: string) =>
  channelOf(player)?.send(message).catch(console.error);

manager.on("ready", (node: Node) => console.log(`[node] ${node.id} is ready`));
manager.on("error", (source: unknown, error) => {
  if (error?.type === "WebSocketClosedEvent")
    console.log(`[voice closed] ${error.code} ${error.reason}`);
  else console.error("[error]", error);
});
manager.on("warn", (text: string) => console.warn("[warn]", text));
manager.on("start", (player: Player, track: Track) => {
  console.log("[start]", titleOf(track));
  showCard(player, () => channelOf(player)?.send(nowPlaying(player, track, 0)));
});
manager.on("end", (player: Player, track: Track, packet: TrackEndEvent) =>
  console.log("[end]", titleOf(track), `(${packet.reason})`)
);
manager.on("stuck", (player: Player, track: Track) => console.warn("[stuck]", titleOf(track)));
manager.on("exception", (player: Player, track: Track, packet: ExceptionEvent) => {
  console.error("[exception]", titleOf(track), packet.exception);
  say(player, `${NO} Could not play **${titleOf(track)}**.`);
});
manager.on("queueEnd", (player: Player) => {
  console.log("[queueEnd]");
  say(player, `${HINT} The queue has ended. Add more with \`/play\`, or use \`/leave\`.`);
});
