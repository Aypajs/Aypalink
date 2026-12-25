import WebSocket from "ws";
import { Manager } from "./Manager";
import { NodeOptions, NodeStats } from "../types";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { name, version } = require("../../package.json");

/**
 *
 * @prop { ID } id - The node id, `host:port` by default
 * @prop { Host } host - The host IP to access lavalink
 * @prop { Port } port - The port to connect
 * @prop { Password } password - The password for the node connection
 * @prop { Secure } secure - Whether to connect over TLS
 * @prop { Resume } resume - Whether to resume the session after a dropped connection
 * @prop { ResumeTimeout } resumeTimeout - Seconds Lavalink keeps a dropped session alive
 * @prop { RetryAmount } retryAmount - Failed attempts in a row before giving up, unlimited by default
 * @prop { RetryDelay } retryDelay - Milliseconds between connection attempts
 * @prop { SessionId } sessionId - The Lavalink session id, set once the node is ready
 * @prop { Stats } stats - The node status object
 * @prop { Connected } connected - Whether the node is ready to use
 * @prop { WS } ws - Websocket
 * @prop { Manager } manager - Manager class
 */
export class Node {
  public readonly id: string;
  public host: string;
  public port: number;
  public password: string;
  public secure: boolean;
  public resume: boolean;
  public resumeTimeout: number;
  public retryAmount: number;
  public retryDelay: number;

  public sessionId?: string;
  public stats: NodeStats;
  public connected = false;
  public ws?: WebSocket;
  public manager: Manager;

  private retry?: ReturnType<typeof setTimeout>;
  private attempts = 0;

  constructor(manager: Manager, options: NodeOptions) {
    this.manager = manager;
    this.id = options.id ?? `${options.host}:${options.port}`;
    this.host = options.host;
    this.port = options.port;
    this.password = options.password;
    this.secure = options.secure ?? false;
    this.resume = options.resume ?? false;
    this.resumeTimeout = options.resumeTimeout ?? 120;
    this.retryAmount = options.retryAmount ?? Infinity;
    this.retryDelay = options.retryDelay ?? 30e3;
    this.stats = {
      players: 0,
      playingPlayers: 0,
      uptime: 0,
      memory: { free: 0, used: 0, allocated: 0, reservable: 0 },
      cpu: { cores: 0, systemLoad: 0, lavalinkLoad: 0 },
      frameStats: null,
    };
  }

  /**
   * Open the websocket, replacing any existing connection
   */
  public connect(): void {
    this.closeSocket();

    const headers: Record<string, string> = {
      Authorization: this.password,
      "User-Id": this.manager.user ?? "",
      "Client-Name": `${name}/${version}`,
    };
    if (this.resume && this.sessionId) headers["Session-Id"] = this.sessionId;

    this.ws = new WebSocket(
      `ws${this.secure ? "s" : ""}://${this.host}:${this.port}/v4/websocket`,
      { headers }
    );
    this.ws.on("message", (data) => this.message(data.toString()));
    this.ws.on("close", (code) => this.close(code));
    // ws always emits "close" after "error", so only "close" reconnects.
    this.ws.on("error", (error) => this.manager.reportError(this, error));
  }

  /**
   * Disconnect and remove the node, along with the players it was hosting
   * @param reason -
   */
  public destroy(reason = "destroy"): void {
    this.closeSocket(reason);
    this.manager.nodes.delete(this.id);
    for (const player of [...this.manager.players.values()])
      if (player.node === this) void player.destroy();
  }

  private closeSocket(reason?: string): void {
    clearTimeout(this.retry);
    this.connected = false;
    if (!this.ws) return;

    this.ws.removeAllListeners();
    // Closing a socket that is still connecting emits an error.
    this.ws.on("error", () => undefined);
    this.ws.close(1000, reason);
    this.ws = undefined;
  }

  private message(data: string): void {
    let packet;
    try {
      packet = JSON.parse(data);
    } catch (error) {
      this.manager.reportError(this, error);
      return;
    }

    if (packet.op === "ready") this.ready(packet);
    if (packet.op === "stats") this.stats = packet;
    if (packet.guildId)
      this.manager.players.get(packet.guildId)?.emit(packet.op, packet);

    /**
     *
     * @event raw
     */
    this.manager.emit("raw", { ...packet, node: this });
  }

  private ready(packet: { sessionId: string; resumed: boolean }): void {
    this.sessionId = packet.sessionId;
    this.connected = true;
    this.attempts = 0;

    if (this.resume)
      this.manager
        .request(this, `sessions/${this.sessionId}`, {
          method: "PATCH",
          body: { resuming: true, timeout: this.resumeTimeout },
        })
        .catch((error) => this.manager.reportError(this, error));

    for (const player of this.manager.players.values())
      if (player.node === this)
        player
          .restore(packet.resumed)
          .catch((error) => this.manager.reportError(player, error));

    /**
     *
     * @event ready
     */
    this.manager.emit("ready", this);
  }

  private close(code: number): void {
    this.connected = false;
    this.ws = undefined;

    // Scheduled first so that a listener can cancel it by destroying the node.
    this.reconnect();

    /**
     *
     * @event disconnect
     */
    this.manager.emit("disconnect", code, this);
  }

  private reconnect(): void {
    if (this.attempts >= this.retryAmount) {
      this.attempts = 0;
      this.manager.reportError(
        this,
        new Error(
          `Could not reach node ${this.id} after ${this.retryAmount} retries.`
        )
      );
      return;
    }

    this.attempts++;
    this.retry = setTimeout(() => {
      /**
       *
       * @event reconnecting
       */
      this.manager.emit("reconnecting", this);
      this.connect();
    }, this.retryDelay);
  }
}
