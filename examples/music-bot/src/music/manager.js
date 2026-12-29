import { Manager } from "aypalink";
import client from "../client/client.js";

/** Connects to Lavalink, and has the player of each server. */
export default new Manager(
  client,
  [
    {
      id: "main",
      host: process.env.LAVALINK_HOST || "localhost",
      port: Number(process.env.LAVALINK_PORT || 2333),
      password: process.env.LAVALINK_PASSWORD || "youshallnotpass",
      secure: process.env.LAVALINK_SECURE === "true",
    },
  ],
  {
    send: (payload) =>
      client.guilds
        .get(payload.d.guild_id)
        ?.shard.send(payload)
        .catch(console.error),
  }
);
