import { Client } from "aypa";

export default new Client(process.env.BOT_TOKEN, {
  intents: ["guilds", "guildVoiceStates"],
});
