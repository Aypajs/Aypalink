import { LoadResult, PlaylistInfo, TrackException } from "../types";
import { Track } from "./Track";

/** The result of `manager.resolveTrack()`. */
export class Response {
  /** What was found. */
  public loadType: LoadResult["loadType"];
  /** Every loaded track. Empty when nothing matched or loading failed. */
  public tracks: Track[];
  /** Only set when `loadType` is `playlist`. */
  public playlistInfo: PlaylistInfo | null;
  /** Only set when `loadType` is `error`. */
  public exception: TrackException | null;

  constructor(result: LoadResult, requester: unknown = null) {
    this.loadType = result.loadType;
    this.playlistInfo = result.loadType === "playlist" ? result.data.info : null;
    this.exception = result.loadType === "error" ? result.data : null;
    this.tracks = Response.tracksOf(result).map(
      (track) => new Track(track, requester)
    );
  }

  private static tracksOf(result: LoadResult) {
    switch (result.loadType) {
      case "track":
        return [result.data];
      case "search":
        return result.data;
      case "playlist":
        return result.data.tracks;
      default:
        return [];
    }
  }
}
