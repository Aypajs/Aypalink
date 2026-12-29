import client from "./client/client.js";
import { keepMoving } from "./music/card.js";
import "./music/events.js";
import { stop } from "./utils/stop.js";

await client.load(new URL("./commands", import.meta.url), new URL("./events", import.meta.url));
await client.connect();
await client.syncCommands();
keepMoving();

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
// The terminal window was closed.
process.on("SIGHUP", stop);
