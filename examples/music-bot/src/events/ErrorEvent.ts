import { event } from "aypa";

// Without this, an error in a command would stop the bot.
export default event({
  name: "error",
  run(client, error) {
    console.error("[bot error]", error);
  },
});
