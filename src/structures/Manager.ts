import { EventEmitter } from "events";
import {
  NodeOptions,
  ManagerOptions,
  VoiceChannelStruct,
  VoiceServerUpdate,
  VoiceStateUpdate,
  LoadResult,
  RequestOptions,
  RoutePlannerStatus,
  TrackData,
} from "../types";
import { Player, idOf } from "./Player";
import { Node } from "./Node";
import { Response } from "./Response";
import { Track } from "./Track";

/** How long to wait for a REST response. Large playlists can take a while. */
const REQUEST_TIMEOUT = 30e3;

/**
 * Connects to the Lavalink nodes and holds the player of every guild.
 *
 * @prop { Client } client - The Discord client
 * @prop { ListOfNodes } listOfNodes - {Private}
 * @prop { Nodes } nodes - Nodes by id
 * @prop { Players } players - Players by guild id
 * @prop { VoiceStates } voiceStates - The bot's voice states by guild id
 * @prop { VoiceServers } voiceServers - Voice servers by guild id
 * @prop { User } user - The user id of the bot
 * @prop { Send } send - Sends a payload to the Discord gateway
 */
export class Manager extends EventEmitter {
  public readonly client: unknown;

  private listOfNodes: NodeOptions[];

  public nodes = new Map<string, Node>();
  public players = new Map<string, Player>();
  public voiceStates = new Map<string, VoiceStateUpdate>();
  public voiceServers = new Map<string, VoiceServerUpdate>();
  public user?: string;
  public send: ManagerOptions["send"];

  /**
   * @param client - The Discord client. It is only stored, not used.
   * @param nodes - The Lavalink servers to connect to
   * @param options - How to reach the Discord gateway
   */
  constructor(client: unknown, nodes: NodeOptions[], options: ManagerOptions) {
    super();
    if (!client)
      throw new Error("Parameter Client is missing or an error occurred.");
    if (!options?.send)
      throw new Error("Send is a required function inside manager class.");

    this.client = client;
    this.listOfNodes = nodes;
    this.send = options.send;
  }

  /**
   * Add a node and connect to it. A node that already exists is returned as is.
   * @param options - Where the node is and how to connect to it
   * @returns {Node}
   */
  public init(options: NodeOptions): Node {
    const node = new Node(this, options);
    const existing = this.nodes.get(node.id);
    if (existing) return existing;

    this.nodes.set(node.id, node);
    node.connect();
    return node;
  }

  /**
   * Get the player of a guild, or create one and join its voice channel.
   * A player that has left its channel, such as after a kick, joins again.
   * @param data - The guild and the channel to join
   * @returns {Player}
   */
  public create(data: VoiceChannelStruct): Player {
    const guild = idOf(data.guild);
    const voiceChannel = idOf(data.voiceChannel);
    let player = this.players.get(guild);
    if (player?.voiceChannel) return player;

    if (player) player.voiceChannel = voiceChannel;
    else {
      player = new Player(this.bestNode(), data, this);
      this.players.set(guild, player);
    }
    this.send({
      op: 4,
      d: {
        guild_id: guild,
        channel_id: voiceChannel,
        self_mute: data.selfMute ?? false,
        self_deaf: data.selfDeaf ?? false,
      },
    });
    return player;
  }

  /**
   * Connect to the nodes. Call this once the bot has logged in.
   * @param clientID - The user id of the bot
   */
  public start(clientID?: string): void {
    if (!clientID) throw new Error("client id must be a string");
    if (typeof clientID !== "string")
      throw new TypeError("client id must be a string.");
    this.user = clientID;
    this.listOfNodes.forEach((node) => this.init(node));
  }

  /**
   * Handle the data of a VOICE_SERVER_UPDATE event
   * @param data - The `d` field of the packet
   * @returns {boolean} Whether the voice details were passed to a player
   */
  public voiceServersUpdate(data: VoiceServerUpdate): boolean {
    this.voiceServers.set(data.guild_id, data);
    return this.connectionProcess(data.guild_id);
  }

  /**
   * Handle the data of a VOICE_STATE_UPDATE event
   * @param data - The `d` field of the packet
   * @returns {boolean} Whether the voice details were passed to a player
   */
  public voiceStateUpdate(data: VoiceStateUpdate): boolean {
    if (data.user_id !== this.user || !data.guild_id) return false;

    const player = this.players.get(data.guild_id);
    if (player) player.voiceChannel = data.channel_id ?? undefined;

    if (data.channel_id) {
      this.voiceStates.set(data.guild_id, data);
      return this.connectionProcess(data.guild_id);
    }
    this.voiceServers.delete(data.guild_id);
    this.voiceStates.delete(data.guild_id);
    return false;
  }

  /**
   * Pass every raw Discord gateway packet to this method
   * @param packet - The packet. Those unrelated to voice are ignored.
   */
  public packetUpdate(packet: { t?: string | null; d?: unknown }): void {
    if (packet.t === "VOICE_SERVER_UPDATE")
      this.voiceServersUpdate(packet.d as VoiceServerUpdate);
    if (packet.t === "VOICE_STATE_UPDATE")
      this.voiceStateUpdate(packet.d as VoiceStateUpdate);
  }

  /**
   * Connect a player once both voice events have arrived, in either order
   * @param guildId - The guild id of the player
   * @returns {boolean} Whether the voice details were passed to a player
   */
  public connectionProcess(guildId: string): boolean {
    const player = this.players.get(guildId);
    const server = this.voiceServers.get(guildId);
    const state = this.voiceStates.get(guildId);
    if (!player || !server?.endpoint || !state?.channel_id) return false;

    player
      .connect({
        token: server.token,
        endpoint: server.endpoint,
        sessionId: state.session_id,
        channelId: state.channel_id,
      })
      .catch((error) => this.reportError(player, error));
    return true;
  }

  /**
   * Connected nodes, least loaded first
   * @returns {Node[]}
   */
  public get leastUsedNodes(): Node[] {
    // Cores are 0 until the node has sent its first stats.
    const load = ({ stats: { cpu } }: Node) =>
      cpu.cores ? cpu.systemLoad / cpu.cores : 0;

    return [...this.nodes.values()]
      .filter((node) => node.connected)
      .sort((a, b) => load(a) - load(b));
  }

  /**
   * Load a URL, or search for a track when the query is not a URL
   * @param query - A URL or search terms
   * @param source - The search source, `yt` by default
   * @param requester - Stored as `requester` on every returned track
   * @returns {Promise<Response>}
   */
  public async resolveTrack(
    query: string,
    source = "yt",
    requester: unknown = null
  ): Promise<Response> {
    const identifier = /^https?:\/\//.test(query)
      ? query
      : `${source}search:${query}`;
    const result = await this.request<LoadResult>(
      this.bestNode(),
      "loadtracks",
      { query: { identifier } }
    );

    /**
     *
     * @event debug
     */
    this.emit("debug", result);
    return new Response(result, requester);
  }

  /**
   * Decode an encoded track string
   * @param encodedTrack - The value of `track.track`
   * @returns {Promise<Track>}
   */
  public async decodeTrack(encodedTrack: string): Promise<Track> {
    const result = await this.request<TrackData>(
      this.bestNode(),
      "decodetrack",
      { query: { encodedTrack } }
    );

    /**
     *
     * @event debug
     */
    this.emit("debug", result);
    return new Track(result);
  }

  /**
   * Get the route planner status, or null when the node does not use one
   * @returns {Promise<RoutePlannerStatus | null>}
   */
  public async getRoutePlanner(): Promise<RoutePlannerStatus | null> {
    const status = await this.request<RoutePlannerStatus | undefined>(
      this.bestNode(),
      "routeplanner/status"
    );
    return status ?? null;
  }

  /**
   * Unmark one failed address. Rejects if the node refuses the request.
   * @param address - The IP address to free
   */
  public async unmarkFailedAddress(address: string): Promise<void> {
    await this.request(this.bestNode(), "routeplanner/free/address", {
      method: "POST",
      body: { address },
    });
  }

  /**
   * Unmark every failed address. Rejects if the node refuses the request.
   */
  public async unmarkAllFailedAddress(): Promise<void> {
    await this.request(this.bestNode(), "routeplanner/free/all", {
      method: "POST",
    });
  }

  /**
   * Send a request to the Lavalink v4 REST API
   * @param node - The node to send the request to
   * @param endpoint - The path after `/v4/`
   * @param options - The method, query and body
   * @returns {Promise<T>} The parsed body, or undefined for an empty response
   */
  public async request<T>(
    node: Pick<NodeOptions, "host" | "port" | "password" | "secure">,
    endpoint: string,
    { method = "GET", query, body }: RequestOptions = {}
  ): Promise<T> {
    const url = new URL(
      `http${node.secure ? "s" : ""}://${node.host}:${node.port}/v4/${endpoint}`
    );
    url.search = new URLSearchParams(query).toString();

    const headers: Record<string, string> = { Authorization: node.password };
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    const text = await response.text();

    if (!response.ok)
      throw new Error(
        `Lavalink request failed: ${method} /v4/${endpoint} returned ${response.status}. ${text}`
      );

    return (text ? JSON.parse(text) : undefined) as T;
  }

  /**
   * Emit an error without crashing the process when nothing listens for it
   * @param source - The node or player the error came from
   * @param error - What went wrong
   */
  public reportError(source: Node | Player, error: unknown): void {
    /**
     *
     * @event error
     */
    if (this.listenerCount("error")) this.emit("error", source, error);
    else
      process.emitWarning(
        error instanceof Error ? error : `Aypalink: ${JSON.stringify(error)}`
      );
  }

  private bestNode(): Node {
    const node = this.leastUsedNodes[0];
    if (!node) throw new Error("No nodes are connected.");
    return node;
  }

  /**
   * Get the player of a guild without creating one
   * @param guildId - The guild id
   * @returns {Player | undefined}
   */
  public get(guildId: string): Player | undefined {
    return this.players.get(guildId);
  }
}
