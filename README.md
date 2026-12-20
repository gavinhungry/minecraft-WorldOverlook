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

- [dashboard/](dashboard/) is a static website that gets server status and
  player counts from Geyser.
- [plugin/](plugin/) is a Paper plugin that provides the dashboard with
  overworld information through a read-only HTTP endpoint.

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

### Set up the dashboard

Serve the contents of `dashboard/` from your web server. Configure it to forward
these requests to Geyser and WorldOverlook, respectively:

| Path        | Destination                       |
| ----------- | --------------------------------- |
| `/v1/join`  | `http://127.0.0.1:19132/v1/join`  |
| `/v1/world` | `http://127.0.0.1:19133/v1/world` |

Open the dashboard in your browser and check that the player count and overworld
conditions appear.
