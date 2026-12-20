World Overlook
==============

World Overlook is a lightweight web dashboard for checking on a Minecraft server
without joining the game.

See how many players are online, which version the server is running, and what
time it is in the overworld. An animated pixel-art landscape changes with the
in-game time and weather. When players are online, the lakeside cabin's windows
light up and smoke rises from its chimney.

![World Overlook](screenshot.png)

How it works
------------

- [dashboard/](dashboard/) is a static website that shows Java and Bedrock
  versions, protocols, default ports and player counts. It uses Paper's total
  and falls back to Geyser's total if `/v1/server` is unavailable.
- [plugin/](plugin/) is a Paper plugin that provides read-only HTTP endpoints
  for overworld and server information.

Getting started
---------------

You'll need a Paper server running Geyser, a web server, JDK 25, Gradle, and
Make. These instructions assume the web server and Minecraft run on the same
host.

### Build and install the plugin

1. Run `make -C plugin` from the repository root.
2. Copy the `WorldOverlook` JAR from `plugin/build/libs/` into your Paper
   server's `plugins/` directory.
3. Restart the Minecraft server.

The plugin listens on `127.0.0.1:19133` by default. You can change the address
and port in `plugins/WorldOverlook/config.yml`.

`GET /v1/server` returns the first two lines of Paper's MOTD as `name` and
`description`, the Java `version` and `protocol`, and aggregate counts:
`players`, `maxPlayers`, `javaPlayers` and `bedrockPlayers`. It publishes no
player names or UUIDs. The edition split requires Geyser-Spigot on the same
Paper server. Without it, all connected players count as Java.

To hide player names from Java server list pings on TCP port 25565, set
`hide-online-players=true` in `server.properties`, leave `enable-query=false`
and restart the server.

### Set up the dashboard

Serve the contents of `dashboard/` from your web server. Configure it to forward
these requests to Geyser and WorldOverlook:

| Path        | Destination                       |
| ----------- | --------------------------------- |
| `/v1/join`  | `http://127.0.0.1:19132/v1/join`  |
| `/v1/server` | `http://127.0.0.1:19133/v1/server` |
| `/v1/world` | `http://127.0.0.1:19133/v1/world` |

Open the dashboard in your browser and check that the player count and overworld
conditions appear. The Java and Bedrock indicators show whether the Paper
and Geyser status endpoints respond, respectively. They don't test public
connectivity to the game ports.
