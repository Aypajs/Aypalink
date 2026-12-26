# Lavalink server

Lavalink is a separate program that downloads and plays the audio. Aypalink tells it what to play. You need version 4.2 or later.

## Configure it

Create a file called `application.yml` in an empty folder:

```yaml
server:
  port: 2333
  address: 127.0.0.1

lavalink:
  plugins:
    - dependency: "dev.lavalink.youtube:youtube-plugin:1.18.2"
      snapshot: false
  server:
    password: "youshallnotpass"
    sources:
      youtube: false

plugins:
  youtube:
    enabled: true
    allowSearch: true
```

Lavalink's own YouTube source is deprecated, so this turns it off and uses the [youtube-source](https://github.com/lavalink-devs/youtube-source) plugin. Check its [releases](https://github.com/lavalink-devs/youtube-source/releases) for the newest version number, because YouTube changes often and old versions stop working.

::: warning YouTube is unreliable
As of December 2026, YouTube blocks many songs even with version 1.18.2 of the plugin. See [YouTube tracks don't load](/guide/troubleshooting#youtube-tracks-don-t-load) for the errors and a way to check the rest of your setup.
:::

::: warning Change the password
Anyone who can reach the port and knows the password can use your server. Choose your own password, and don't open the port to the internet unless you need to.
:::

## Run it

### With Java

1. Install Java 17 or later.
2. Download `Lavalink.jar` from the [Lavalink releases](https://github.com/lavalink-devs/Lavalink/releases) into the same folder.
3. Start it:

```sh
java -jar Lavalink.jar
```

### With Docker

In `application.yml`, set `address: 0.0.0.0` so that the container accepts connections from outside itself. Then save this as `compose.yml` next to it:

```yaml
services:
  lavalink:
    image: ghcr.io/lavalink-devs/lavalink:4
    restart: unless-stopped
    volumes:
      - ./application.yml:/opt/Lavalink/application.yml
    ports:
      - "127.0.0.1:2333:2333"
```

```sh
docker compose up -d
```

If your bot also runs in this compose file, use `lavalink` as the node's `host` instead of `localhost`.

## Connect to it

The port and password go into the node options:

```js
const nodes = [
  { id: "main", host: "localhost", port: 2333, password: "youshallnotpass" },
];
```

Set `secure: true` when the server is behind HTTPS. See [Nodes and reconnecting](/guide/nodes) for every option.
