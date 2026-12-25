import { TrackData } from "../types";

export default class Track {
  /** The encoded track string, as used by Lavalink. */
  public track: string;
  public title: string;
  public identifier: string;
  public author: string;
  public duration: number;
  public isSeekable: boolean;
  public isStream: boolean;
  public uri: string | null;
  public thumbnail: string | null;
  public isrc: string | null;
  public sourceName: string;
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
