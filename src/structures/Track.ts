import { TrackData } from "../types";

/** A track that can be added to a queue. */
export class Track {
  /** The encoded track string, as used by Lavalink. */
  public track: string;
  public title: string;
  /** The id of the track on its source, such as a YouTube video id. */
  public identifier: string;
  public author: string;
  /** The length in milliseconds. Not meaningful for a live stream. */
  public duration: number;
  public isSeekable: boolean;
  /** Whether the track is a live stream. */
  public isStream: boolean;
  /** A link to the track. */
  public uri: string | null;
  /** A link to the artwork. */
  public thumbnail: string | null;
  /** The International Standard Recording Code. */
  public isrc: string | null;
  /** Where the track came from, such as `youtube`. */
  public sourceName: string;
  /** The value that was passed to `manager.resolveTrack()`. */
  public requester: unknown;

  constructor(data: TrackData, requester: unknown = null) {
    this.track = data.encoded;
    this.title = data.info.title;
    this.identifier = data.info.identifier;
    this.author = data.info.author;
    this.duration = data.info.length;
    this.isSeekable = data.info.isSeekable;
    this.isStream = data.info.isStream;
    this.uri = data.info.uri ?? null;
    this.thumbnail = data.info.artworkUrl ?? null;
    this.isrc = data.info.isrc ?? null;
    this.sourceName = data.info.sourceName;
    this.requester = requester;
  }
}
