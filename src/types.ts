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
  /** Data attached when the track was played, sent back in events. */
  userData?: { playId?: number };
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

export interface NodeStats {
  players: number;
  playingPlayers: number;
  uptime: number;
  memory: {
    free: number;
    used: number;
    allocated: number;
    reservable: number;
  };
  cpu: {
    cores: number;
    systemLoad: number;
    lavalinkLoad: number;
  };
  /** Null when the node has not been playing long enough to measure. */
  frameStats: {
    sent: number;
    nulled: number;
    deficit: number;
  } | null;
}

/** The data of a Discord VOICE_STATE_UPDATE event. */
export interface VoiceStateUpdate {
  user_id: string;
  channel_id: string | null;
  guild_id?: string;
  session_id: string;
}

/** The data of a Discord VOICE_SERVER_UPDATE event. */
export interface VoiceServerUpdate {
  guild_id: string;
  token: string;
  /** Null while the voice server is unavailable. */
  endpoint: string | null;
}

/** What Lavalink needs to connect to a Discord voice server. */
export interface VoiceState {
  token: string;
  endpoint: string;
  sessionId: string;
  channelId: string;
}

/** A Discord gateway payload that joins, moves or leaves a voice channel. */
export interface VoicePayload {
  op: 4;
  d: {
    guild_id: string;
    channel_id: string | null;
    self_mute: boolean;
    self_deaf: boolean;
  };
}

export interface VoiceChannelStruct {
  guild: string | { id: string };
  voiceChannel: string | { id: string };
  textChannel?: string | object;
  selfMute?: boolean;
  selfDeaf?: boolean;
}

export interface PlayerOptions {
  /** Where to start, in milliseconds. */
  startTime?: number;
  /** Defaults to the current player volume. */
  volume?: number;
  /** Do nothing when a track is already playing. */
  noReplace?: boolean;
  pause?: boolean;
}

export interface PlayerState {
  time: number;
  position: number;
  connected: boolean;
  ping: number;
}

export interface PlayerUpdate {
  track?: { encoded: string | null; userData?: TrackData["userData"] };
  position?: number;
  volume?: number;
  paused?: boolean;
  voice?: VoiceState;
}

export interface NodeOptions {
  id?: string;
  host: string;
  port: number;
  password: string;
  secure?: boolean;
  /** Resume the session, and its players, after a dropped connection. */
  resume?: boolean;
  /** Seconds Lavalink keeps a dropped session alive. Defaults to 120. */
  resumeTimeout?: number;
  /** Failed attempts in a row before giving up. Unlimited by default. */
  retryAmount?: number;
  /** Milliseconds between connection attempts. Defaults to 30 000. */
  retryDelay?: number;
}

export interface TrackEndEvent {
  type: "TrackEndEvent";
  guildId: string;
  track: TrackData;
  reason: "finished" | "loadFailed" | "stopped" | "replaced" | "cleanup";
}

export interface TrackStuckEvent {
  type: "TrackStuckEvent";
  guildId: string;
  track: TrackData;
  thresholdMs: number;
}

export type LavalinkEvent =
  | { type: "TrackStartEvent"; guildId: string; track: TrackData }
  | TrackEndEvent
  | {
      type: "TrackExceptionEvent";
      guildId: string;
      track: TrackData;
      exception: TrackException;
    }
  | TrackStuckEvent
  | {
      type: "WebSocketClosedEvent";
      guildId: string;
      code: number;
      reason: string;
      byRemote: boolean;
    };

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
  /** Sends a payload to the Discord gateway shard of its guild. */
  send: (payload: VoicePayload) => void;
}
