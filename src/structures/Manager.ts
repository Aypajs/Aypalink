import { EventEmitter } from "events";
import {
  NodeOptions,
  ManagerOptions,
  VoiceChannelStruct,
  VoiceStateUpdate,
  StatsTypes,
  LoadResult,
  RequestOptions,
  RoutePlannerStatus,
  TrackData,
} from "../types";
import { Player } from "./Player";
import { Node } from "./Node";
import Response from "./Response";
import Track from "./Track";

/** How long to wait for a REST response. Large playlists can take a while. */
const REQUEST_TIMEOUT = 30e3;

/**
 *
 * @prop { Client } client -
 * @prop { ListOfNodes } listOfNodes - {Private}
 * @prop { Nodes } nodes -
 * @prop { Players } players -
 * @prop { VoiceStates } voiceStates -
 * @prop { VoiceServers } voiceServers -
 * @prop { User } user -
 * @prop { Send } send -
 * @prop { Player } player -
 */
export class Manager extends EventEmitter {
  public readonly client: unknown;

  private listOfNodes: Array<string>;

  public nodes: Map<string, NodeOptions>;
  public players: Map<string, Player>;
  public voiceStates: Map<string, unknown>;
  public voiceServers: Map<string, unknown>;
  public user?: string;
  public send: Function;
  public player?: Player;

  constructor(
    client: unknown,
    nodes: string[],
    options: ManagerOptions = {
      send: undefined,
    }
  ) {
    super();
    if (!client)
      throw new Error("Parameter Client is missing or an error occurred.");
    if (!options.send)
      throw new Error("Send is a required function inside manager class.");

    this.client = client;
    this.listOfNodes = nodes;

    this.nodes = new Map<string, NodeOptions>();
    this.players = new Map<string, Player>();
    this.voiceStates = new Map<string, unknown>();
    this.voiceServers = new Map<string, unknown>();

    this.user = undefined;
    this.send = options.send;
  }

  /**
   *
   * @param options -
   * @returns {Node}
   */
  public init(options: NodeOptions): Node {
    const node = new Node(this, options);
    if (options.id) {
      this.nodes.set(options.id, node);
      node.connect();
      return node;
    }
    this.nodes.set(options.host, node);
    node.connect();
    return node;
  }

  /**
   *
   * @param data -
   * @returns {Player | NodeOptions}
   */
  public create(
    data: VoiceChannelStruct = { guild: { id: "" }, textChannel: "" }
  ): Player | NodeOptions {
    const player = this.players.get(data.guild?.id ?? data.guild);
    if (player) return player;
    this.send({
      op: 4,
      d: {
        guild_id: data.guild?.id ?? data.guild,
        channel_id: data.voiceChannel?.id ?? data.voiceChannel,
        self_mute: data.selfMute ?? false,
        self_deaf: data.selfDeaf ?? false,
      },
    });

    return this.spawnPlayer(data);
  }

  /**
   *
   * @param clientID -
   */
  public start(clientID?: string): void {
    if (!clientID) throw new Error("client id must be a string");
    if (typeof clientID !== "string")
      throw new TypeError("client id must be a string.");
    this.user = clientID;
    this.listOfNodes?.forEach((node) =>
      this.init(node as unknown as NodeOptions)
    );
  }

  /**
   *
   * @param data -
   * @returns {boolean}
   */
  public voiceServersUpdate(data: { guild_id: string }): boolean {
    this.voiceServers.set(data.guild_id, data);
    return this.connectionProcess(data.guild_id);
  }

  /**
   *
   * @param data -
   * @returns {boolean | void}
   */
  public voiceStateUpdate(data: VoiceStateUpdate): boolean | void {
    if (data.user_id !== this.user) return;
    if (data.channel_id) {
      this.voiceStates.set(data.guild_id, data);

      return this.connectionProcess(data.guild_id);
    }
    this.voiceServers.delete(data.guild_id);
    this.voiceStates.delete(data.guild_id);
  }
  /**
   *
   * @param packet -
   * @return {void}
   */
  public packetUpdate(packet: { t: string; d: VoiceStateUpdate }): void {
    if (packet.t === "VOICE_SERVER_UPDATE") this.voiceServersUpdate(packet.d);
    if (packet.t === "VOICE_STATE_UPDATE") this.voiceStateUpdate(packet.d);
  }

  /**
   *
   * @param guildId -
   * @returns {boolean}
   */
  public connectionProcess(guildId: string): boolean {
    const server = this.voiceServers.get(guildId);
    const state = this.voiceStates.get(guildId) as { session_id: string };

    if (!server) return false;
    const player = this.players.get(guildId) as Player;
    if (!player) return false;

    player.connect({
      sessionId: state ? state.session_id : player.VoiceUpdateState!.sessionId,
      event: server,
    });

    return true;
  }

  /**
   *
   * @returns {NodeOptions[]}
   */
  public get leastUsedNodes(): NodeOptions[] {
    return [...this.nodes.values()]
      .filter((node) => (node as Node as { connected: boolean }).connected)
      .sort((a, b) => {
        const aLoad: number = (a as unknown as StatsTypes).stats.cpu
          ? ((a as unknown as StatsTypes).stats.cpu.systemLoad /
              (a as unknown as StatsTypes).stats.cpu.cores) *
            100
          : 0;
        const bLoad: number = (b as unknown as StatsTypes).stats.cpu
          ? ((b as unknown as StatsTypes).stats.cpu.systemLoad /
              (b as unknown as StatsTypes).stats.cpu.cores) *
            100
          : 0;

        return aLoad - bLoad;
      });
  }

  /**
   *
   * @param data -
   * @returns {NodeOptions | Player}
   */
  public spawnPlayer(data: VoiceChannelStruct): NodeOptions | Player {
    const guild = data.guild?.id ?? data.guild;
    const spawnedNodes = this.nodes.get(guild as string);
    if (spawnedNodes) return spawnedNodes;
    if (this.leastUsedNodes.length === 0)
      throw new Error("No nodes are connected.");

    const node = this.nodes.get(
      this.leastUsedNodes[0].id || this.leastUsedNodes[0].host
    );
    if (!node) throw new Error("No nodes are connected.");

    const player = new Player(node as Node, data, this);
    this.players.set(guild, player);

    return player;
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
   * @param encodedTrack -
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
   * @param address -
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
   * @param options -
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

  private bestNode(): NodeOptions {
    const node = this.leastUsedNodes[0];
    if (!node) throw new Error("No nodes are connected.");
    return node;
  }

  /**
   *
   * @param guildId -
   * @returns {Player}
   */
  public get(guildId: string): Player {
    return this.players.get(guildId)!;
  }
}
