import { Player } from "./structures/Player";

export interface TrackData {
  encoded: string;
  info: {
    identifier: string;
    isSeekable: boolean;
    author: string;
    length: number;
    isStream: boolean;
    position: number;
    title: string;
    uri: string | null;
    artworkUrl: string | null;
    isrc: string | null;
    sourceName: string;
  };
}

export interface PlaylistInfo {
  name: string;
  /** Index of the selected track, or -1 if none is selected. */
  selectedTrack: number;
}

export interface TrackException {
  message: string | null;
  severity: "common" | "suspicious" | "fault";
  cause: string;
}

export type LoadResult =
  | { loadType: "track"; data: TrackData }
  | {
      loadType: "playlist";
      data: { info: PlaylistInfo; tracks: TrackData[] };
    }
  | { loadType: "search"; data: TrackData[] }
  | { loadType: "empty"; data: null }
  | { loadType: "error"; data: TrackException };

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Record<string, string>;
  body?: unknown;
}

export interface StatsTypes {
  id?: string;
  host: string;
  connected: boolean;
  stats: {
    cpu: {
      systemLoad: number;
      cores: number;
    };
  };
}

export interface VoiceStateUpdate {
  user_id: string;
  channel_id: string;
  guild_id: string;
}

export interface VoiceChannelStruct {
  guild: {
    id: string;
  };
  textChannel: string | object;
  voiceChannel?: {
    id: string;
  };
  selfMute?: boolean;
  selfDeaf?: boolean;
}

export interface PlayerOptions {
  startTime?: number;
  volume?: number;
  noReplace?: boolean;
  pause?: boolean;
}

export interface NodeOptions {
  id?: string;
  host: string;
  port: number;
  password: string;
  secure?: boolean;
  resumeKey: string | null;
  resumeTimeout?: number;
  retryAmount?: number;
  retryDelay?: number;
}

export interface LavaLinkOptions {
  type: string;
  reason: string;
  code: number;
  guildId: string;
}

export interface RoutePlannerStatus {
  class: string | null;
  details: {
    ipBlock: {
      type: string;
      size: string;
    };
    failingAddresses: {
      failingAddress: string;
      failingTimestamp: number;
      failingTime: string;
    }[];
    rotateIndex?: string;
    ipIndex?: string;
    currentAddress?: string;
    currentAddressIndex?: string;
    blockIndex?: string;
  } | null;
}

export interface ManagerOptions {
  send?: Function;
  player?: Player;
}
