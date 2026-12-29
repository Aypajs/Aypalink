import client from "./client/client.ts";
import { keepMoving } from "./music/card.ts";
import "./music/events.ts";
import { stop } from "./utils/stop.ts";

await client.load(new URL("./commands", import.meta.url), new URL("./events", import.meta.url));
await client.connect();
await client.syncCommands();
keepMoving();

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
// The terminal window was closed.
process.on("SIGHUP", stop);
