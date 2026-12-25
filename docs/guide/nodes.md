# Nodes and reconnecting

A node is one Lavalink server. One is enough for most bots.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `id` | `host:port` | Name of the node |
| `host` | required | Lavalink host |
| `port` | required | Lavalink port |
| `password` | required | Lavalink password |
| `secure` | `false` | Connect over TLS |
| `resume` | `false` | Keep the music playing through a short connection drop |
| `resumeTimeout` | `120` | Seconds Lavalink waits for the bot to return |
| `retryAmount` | unlimited | Failed attempts in a row before giving up |
| `retryDelay` | `30000` | Milliseconds between attempts |

## When a connection drops

Aypalink emits `disconnect`, waits for `retryDelay`, emits `reconnecting` and tries again. What you hear depends on `resume`:

| | `resume: false` | `resume: true` |
| --- | --- | --- |
| While disconnected | The music stops | The music keeps playing |
| After reconnecting | The track starts again from its last known position | Nothing changes |

To resume, the bot must return within `resumeTimeout`. After that, or if Lavalink itself restarted, the track starts again from its last known position as in the first column.

For a bot that should recover quickly:

```js
const nodes = [
  {
    id: "main",
    host: "localhost",
    port: 2333,
    password: "youshallnotpass",
    resume: true,
    retryDelay: 5_000,
  },
];
```

Keep `retryDelay` shorter than `resumeTimeout`, or the session ends before the first attempt.

While a node is down, `play()`, `pause()` and the other methods that contact it reject. Restarting your bot is different from a dropped connection: players and queues are lost.

## Several nodes

Pass more than one node to spread the load:

```js
const nodes = [
  { id: "eu", host: "eu.example.com", port: 443, password, secure: true },
  { id: "us", host: "us.example.com", port: 443, password, secure: true },
];
```

A new player goes to the connected node with the lowest CPU load, and stays there. If that node goes down, the player waits for it to return and doesn't move to another one.

## Add and remove nodes

```js
// After manager.start()
const node = manager.init({ id: "extra", host: "10.0.0.5", port: 2333, password });

// Disconnects, and destroys the players on this node
node.destroy();
```

If a node used up its `retryAmount`, you get an `error` event and it stops trying. Call `node.connect()` to start again.

## Check on a node

```js
for (const node of manager.nodes.values()) {
  const { players, cpu, memory } = node.stats;
  console.log(node.id, node.connected ? "up" : "down", {
    players,
    cpu: `${Math.round(cpu.systemLoad * 100)}%`,
    memory: `${Math.round(memory.used / 1024 ** 2)} MB`,
  });
}
```

Lavalink sends new stats about once a minute, so these can be zero right after connecting.
