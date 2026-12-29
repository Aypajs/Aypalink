import { EventEmitter } from "events";
import { Manager } from "./Manager";
import { Node } from "./Node";
import { Track } from "./Track";
import {
  LavalinkEvent,
  PlayerOptions,
  PlayerState,
  PlayerUpdate,
  TrackData,
  TrackEndEvent,
  TrackStuckEvent,
  VoiceChannelStruct,
  VoiceState,
} from "../types";

/**
 * Plays music in one guild and holds its queue. Create it with `manager.create()`.
 *
 * @prop { Manager } manager - Manager class
 * @prop { Node } node - Node class
 * @prop { Guild } guild - The guild id for the player.
 * @prop { VoiceChannel } voiceChannel - The voice channel id for the player.
 * @prop { TextChannel } textChannel - The text channel for the player.
 * @prop { State } state - The last player state sent by Lavalink
 * @prop { TrackRepeat } trackRepeat - Whether the current track repeats
 * @prop { QueueRepeat } queueRepeat - Whether finished tracks return to the end of the queue
 * @prop { Playing } playing - Whether a track is playing and not paused
 * @prop { Paused } paused - Whether the player is paused
 * @prop { Track } track - The current track, or null
 * @prop { Voice } voice - The Discord voice connection details
 * @prop { Position } position - The track position in milliseconds
 * @prop { Volume } volume - The volume, 100 by default
 * @prop { Queue } queue - The tracks to play, starting with the current one
 */
export class Player extends EventEmitter {
  public manager: Manager;
  public node: Node;

  public readonly guild: string;
  public voiceChannel?: string;
  public textChannel?: string | object;

  public position = 0;
  public volume = 100;
  public paused = false;
  public playing = false;

  public track: Track | null = null;
  public queue: Track[] = [];

  public trackRepeat = false;
  public queueRepeat = false;

  public state: PlayerState = {
    time: 0,
    position: 0,
    connected: false,
    ping: -1,
  };

  public voice?: VoiceState;

  private sentVoice?: VoiceState;
  /**
   * Started tracks by play id, until their end event arrives. Lavalink
   * encodes the position into the tracks it sends, so the encoded string of
   * an event cannot be compared with the one that was played.
   */
  private readonly plays = new Map<number, Track>();
  /** The id of the latest play. */
  private playId = 0;
  /** The id of a play that threw an exception. */
  private failedId?: number;
  /** Counts play, stop and destroy calls, to notice those made by listeners. */
  private commands = 0;
  private readonly selfMute: boolean;
  private readonly selfDeaf: boolean;

  constructor(node: Node, options: VoiceChannelStruct, manager: Manager) {
    super();

    this.manager = manager;
    this.node = node;
    this.guild = idOf(options.guild);
    this.voiceChannel = idOf(options.voiceChannel);
    this.textChannel = options.textChannel;
    this.selfMute = options.selfMute ?? false;
    this.selfDeaf = options.selfDeaf ?? false;

    this.on("event", (packet: LavalinkEvent): void => this.handleEvent(packet));
    // this event will be useful for creating web player
    this.on("playerUpdate", (packet: { state: PlayerState }): void => {
      this.state = packet.state;
      // Without a voice connection Lavalink can report 0 instead of the position.
      if (packet.state.connected) this.position = packet.state.position;
    });
  }

  /**
   * Play the first track in the queue
   * @param options - Where and how to start
   * @returns {Promise<this | null>} null when the queue is empty
   */
  public async play(options: PlayerOptions = {}): Promise<this | null> {
    const track = this.queue[0];
    if (!track) return null;
    if (options.noReplace && this.track) return this;

    this.commands++;
    const replaced = {
      track: this.track,
      playId: this.playId,
      position: this.position,
      paused: this.paused,
    };
    const playId = this.commands;
    this.plays.set(playId, track);
    this.playId = playId;
    const volume = options.volume ?? this.volume;
    const paused = options.pause ?? false;
    const position = options.startTime ?? 0;
    // Set before the request, as the start event can arrive before its response.
    this.track = track;
    this.position = position;
    this.paused = paused;
    this.playing = !paused;
    try {
      await this.update({
        track: { encoded: track.track, userData: { playId } },
        position,
        volume,
        paused,
      });
    } catch (error) {
      this.plays.delete(playId);
      if (this.playId === playId) {
        this.track = replaced.track;
        this.playId = replaced.playId;
        this.position = replaced.position;
        this.paused = replaced.paused;
        this.playing = replaced.track !== null && !this.paused;
      }
      throw error;
    }

    this.volume = volume;
    // The track may have been stopped or replaced while waiting.
    if (this.playId === playId && this.track) this.position = position;
    return this;
  }

  /**
   * Stop the current track. The queue is kept, so play() starts it again.
   * @returns {Promise<this>}
   */
  public async stop(): Promise<this> {
    const command = ++this.commands;
    await this.update({ track: { encoded: null } });

    // Another track may have been started while waiting.
    if (command === this.commands) this.reset();
    return this;
  }

  /**
   * Skip to a later track, even while track repeat is on
   * @param amount - How many tracks to skip, 1 by default
   * @returns {Promise<this>}
   */
  public async skip(amount = 1): Promise<this> {
    if (!Number.isInteger(amount) || amount < 1 || amount > this.queue.length)
      throw new RangeError("Amount must be from 1 to the queue length.");

    this.dequeue(amount, this.queueRepeat);
    await this.advance();
    return this;
  }

  /**
   * Pause or resume the current track
   * @param state - True to pause, false to resume
   * @returns {Promise<this>}
   */
  public async pause(state: boolean): Promise<this> {
    if (typeof state !== "boolean")
      throw new TypeError("Pause state must be a boolean.");
    if (this.paused === state || !this.track) return this;

    await this.update({ paused: state });

    this.paused = state;
    this.playing = !state && this.track !== null;
    return this;
  }

  /**
   * Seeks the current track to a certain position
   * @param position - The position in milliseconds
   * @returns {Promise<this>}
   */
  public async seek(position: number): Promise<this> {
    if (!Number.isFinite(position) || position < 0)
      throw new RangeError("Position must be zero or more.");

    await this.update({ position: Math.floor(position) });

    this.position = Math.floor(position);
    return this;
  }

  /**
   * Set the volume. It is kept for the following tracks.
   * @param volume - Volume level from 0 to 1000, by default 100
   * @returns {Promise<this>}
   */
  public async setVolume(volume: number): Promise<this> {
    if (!Number.isInteger(volume) || volume < 0 || volume > 1000)
      throw new RangeError("Volume must be a whole number from 0 to 1000.");

    await this.update({ volume });

    this.volume = volume;
    return this;
  }

  /**
   * Turn repeating of the current track on or off
   * @param mode - Whether to repeat
   * @returns {this}
   */
  public setTrackRepeat(mode: boolean): this {
    this.trackRepeat = !!mode;
    return this;
  }

  /**
   * Turn repeating of the whole queue on or off
   * @param mode - Whether to repeat
   * @returns {this}
   */
  public setQueueRepeat(mode: boolean): this {
    this.queueRepeat = !!mode;
    return this;
  }

  /**
   * Turn off both repeat modes
   * @returns {this}
   */
  public removeRepeat(): this {
    this.trackRepeat = false;
    this.queueRepeat = false;
    return this;
  }

  /**
   * Change `textChannel`, which is only stored for your own use
   * @param channel - The channel id
   * @returns {this}
   */
  public setTextChannel(channel: string): this {
    if (typeof channel !== "string")
      throw new RangeError("Channel must be a non-empty string.");

    this.textChannel = channel;
    return this;
  }

  /**
   * Change the stored voice channel id. This does not move the bot.
   * @param channel - The channel id
   * @returns {this}
   */
  public setVoiceChannel(channel: string): this {
    if (typeof channel !== "string")
      throw new RangeError("Channel must be a non-empty string.");

    this.voiceChannel = channel;
    return this;
  }

  /**
   * Connect to the voice channel
   * @param voice - The voice connection details received from Discord
   * @returns {Promise<this>}
   */
  public async connect(voice: VoiceState): Promise<this> {
    this.voice = voice;
    // While the node is down this waits for restore().
    if (!this.node.connected || sameVoice(voice, this.sentVoice)) return this;

    this.sentVoice = voice;
    try {
      await this.update({ voice });
    } catch (error) {
      this.sentVoice = undefined;
      throw error;
    }
    return this;
  }

  /**
   * Bring the node up to date with this player after it reconnects
   * @param resumed - Whether Lavalink still has the player
   */
  public async restore(resumed: boolean): Promise<void> {
    if (resumed) {
      if (this.voice) await this.connect(this.voice);
      return;
    }

    this.sentVoice = this.voice;
    this.plays.clear();
    if (this.track) this.plays.set(this.playId, this.track);
    await this.update({
      voice: this.voice,
      volume: this.volume,
      ...(this.track && {
        track: {
          encoded: this.track.track,
          userData: { playId: this.playId },
        },
        position: this.position,
        paused: this.paused,
      }),
    });
  }

  /**
   * Disconnect from the voice channel
   * @returns {this}
   */
  public disconnect(): this {
    if (!this.voiceChannel) return this;

    this.voiceChannel = undefined;
    this.updateVoiceChannel();
    return this;
  }

  /**
   * Leave the voice channel and remove the player
   */
  public async destroy(): Promise<void> {
    if (this.manager.players.get(this.guild) !== this) return;

    this.commands++;
    this.manager.players.delete(this.guild);
    this.disconnect();
    this.reset();
    this.manager.emit("playerDestroy", this);

    if (this.node.connected)
      await this.manager.request(this.node, this.endpoint, {
        method: "DELETE",
      });
  }

  private get endpoint(): string {
    return `sessions/${this.node.sessionId}/players/${this.guild}`;
  }

  private async update(body: PlayerUpdate): Promise<void> {
    if (!this.node.connected)
      throw new Error(`Node ${this.node.id} is not connected.`);

    await this.manager.request(this.node, this.endpoint, {
      method: "PATCH",
      body,
    });
  }

  /** Ask Discord to join `voiceChannel`, or to leave when there is none. */
  private updateVoiceChannel(): void {
    this.manager.send({
      op: 4,
      d: {
        guild_id: this.guild,
        channel_id: this.voiceChannel ?? null,
        self_mute: this.selfMute,
        self_deaf: this.selfDeaf,
      },
    });
  }

  private reset(): void {
    this.track = null;
    this.playing = false;
    this.paused = false;
    this.position = 0;
  }

  private handleEvent(packet: LavalinkEvent): void {
    switch (packet.type) {
      case "TrackStartEvent":
        /**
         *
         * @event start
         */
        this.manager.emit("start", this, this.playedTrack(packet.track));
        break;
      case "TrackEndEvent":
        this.trackEnd(packet);
        break;
      case "TrackExceptionEvent":
        this.failedId = packet.track.userData?.playId;

        /**
         *
         * @event exception
         */
        this.manager.emit(
          "exception",
          this,
          this.playedTrack(packet.track),
          packet
        );
        break;
      case "TrackStuckEvent":
        this.trackStuck(packet);
        break;
      case "WebSocketClosedEvent":
        // The same voice details may be needed again to reconnect.
        this.sentVoice = undefined;
        if ([4015, 4009].includes(packet.code)) this.updateVoiceChannel();
        this.manager.reportError(this, packet);
        break;
      default:
        /**
         *
         * @event warn
         */
        this.manager.emit(
          "warn",
          `An unknown event was passed, event: ${
            (packet as { type: string }).type
          }`
        );
    }
  }

  private trackEnd(packet: TrackEndEvent): void {
    const ended = this.playedTrack(packet.track);
    const current = this.isCurrent(packet.track);
    const playId = packet.track.userData?.playId;
    const finished = ["finished", "loadFailed"].includes(packet.reason);
    // A failed track is dropped, as repeating it could loop forever.
    const failed =
      packet.reason === "loadFailed" ||
      (playId !== undefined && playId === this.failedId);
    if (playId !== undefined) this.plays.delete(playId);
    if (current) this.reset();

    if (
      current &&
      finished &&
      !failed &&
      this.trackRepeat &&
      this.queue[0] === ended
    ) {
      this.advance().catch((error) => this.manager.reportError(this, error));
      return;
    }

    const { commands } = this;
    /**
     *
     * @event end
     */
    this.manager.emit("end", this, ended, packet);

    // A listener may have already started, stopped or destroyed the player.
    if (!current || !finished || commands !== this.commands) return;

    if (this.queue[0] === ended) this.dequeue(1, this.queueRepeat && !failed);
    this.advance().catch((error) => this.manager.reportError(this, error));
  }

  private trackStuck(packet: TrackStuckEvent): void {
    const track = this.playedTrack(packet.track);
    const current = this.isCurrent(packet.track);
    const { commands } = this;

    /**
     *
     * @event stuck
     */
    this.manager.emit("stuck", this, track, packet);
    if (!current || commands !== this.commands) return;

    // Lavalink does not end a stuck track by itself.
    if (this.queue[0] === track) this.dequeue(1, false);
    this.advance().catch((error) => this.manager.reportError(this, error));
  }

  private dequeue(amount: number, requeue: boolean): void {
    const removed = this.queue.splice(0, amount);
    if (requeue) this.queue.push(...removed);
  }

  /** Play the first track in the queue, or finish when there is none. */
  private async advance(): Promise<void> {
    if (await this.play()) return;
    if (this.track) await this.stop();

    /**
     *
     * @event queueEnd
     */
    this.manager.emit("queueEnd", this);
  }

  /** The queued track an event is about, which has its requester. */
  private playedTrack(data: TrackData): Track {
    return this.plays.get(data.userData?.playId ?? NaN) ?? new Track(data);
  }

  private isCurrent(data: TrackData): boolean {
    return this.track !== null && data.userData?.playId === this.playId;
  }
}

/** Discord ids can be given directly or as an object that has one. */
export function idOf(value: string | { id: string }): string {
  return typeof value === "string" ? value : value.id;
}

function sameVoice(a: VoiceState, b?: VoiceState): boolean {
  return (
    a.token === b?.token &&
    a.endpoint === b.endpoint &&
    a.sessionId === b.sessionId &&
    a.channelId === b.channelId
  );
}
