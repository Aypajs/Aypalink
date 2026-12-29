import { event } from "aypa";
import manager from "../music/manager.ts";

export default event({
  name: "ready",
  once: true,
  run(client) {
    manager.start(client.user.id);
    console.log(`${client.user.tag} is online. Press Ctrl+C to stop.`);
  },
});
