import client from "../client/client.ts";
import manager from "../music/manager.ts";

let stopping = false;

/** Leaves the voice channels before the bot goes offline. */
export async function stop(): Promise<void> {
  // Pressing Ctrl+C again stops at once.
  if (stopping) process.exit(1);
  stopping = true;
  console.log("Stopping...");
  setTimeout(() => process.exit(1), 8000).unref();

  await Promise.allSettled([...manager.players.values()].map((player) => player.destroy()));
  if (process.env.REMOVE_COMMANDS_ON_STOP === "true")
    await client.rest
      .put(`/applications/${client.user.id}/commands`, { body: [] })
      .then(() => console.log("The commands are removed. They come back when the bot starts."))
      .catch((error) => console.error("Could not remove the commands:", error));
  client.close();
  process.exit(0);
}
