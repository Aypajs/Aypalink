import { event } from "aypa";
import manager from "../music/manager.ts";

// Aypalink needs what Discord says about voice channels.
export default event({
  name: "raw",
  run(client, packet) {
    manager.packetUpdate(packet);
  },
});
