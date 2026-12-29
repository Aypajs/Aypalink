import { UserError } from "aypa";

// The look of the answers is inspired by https://github.com/jagrosh/MusicBot.
export const OK = "🎶";
export const HINT = "💡";
export const NO = "🚫";
export const SEARCHING = "🔎";
export const COLOR = 0x5865f2;

/** An answer that only the person who used the command sees. */
export const problem = (text: string): UserError => new UserError(`${NO} ${text}`);
export const hint = (text: string): UserError => new UserError(`${HINT} ${text}`);
