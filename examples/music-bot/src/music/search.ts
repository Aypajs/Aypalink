import type { User } from "aypa";
import type { Track } from "aypalink";
import { problem } from "../utils/replies.ts";
import manager from "./manager.ts";

/** Finds the songs for a link or a name. */
export async function search(song: string, user: User): Promise<Track[]> {
  // Takes the link out of pasted text such as <link> or [name](link).
  const query = /https?:\/\/[^\s<>)]+/.exec(song)?.[0] ?? song;
  const result = await manager.resolveTrack(query, "yt", user);
  if (result.exception)
    throw problem(`Error loading: ${result.exception.message}`);
  return result.loadType === "playlist"
    ? result.tracks
    : result.tracks.slice(0, 1);
}
