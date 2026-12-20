package dashboard.worldoverlook;

import com.google.gson.JsonObject;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

final class WorldEndpoint {
  private static final String WORLD = "/v1/world";
  private static final String SERVER = "/v1/server";
  private HttpServer server;
  private volatile byte[] worldSnapshot;
  private volatile byte[] serverSnapshot;

  InetSocketAddress start(String address, int port) throws IOException {
    server = HttpServer.create(new InetSocketAddress(InetAddress.ofLiteral(address), port), 16);
    server.createContext(WORLD, exchange -> handle(exchange, WORLD, worldSnapshot));
    server.createContext(SERVER, exchange -> handle(exchange, SERVER, serverSnapshot));
    server.start();
    return server.getAddress();
  }

  void updateWorld(long ticks, boolean raining, boolean thundering, String mode,
                   String difficulty, boolean hardcore) {
    String weather = !raining ? "clear" : thundering ? "thunder" : "rain";
    // Only fixed enum names, numbers and booleans enter the response.
    String json = String.format(Locale.ROOT, """
        {"time":%d,"day":%d,"weather":"%s","gameMode":"%s","difficulty":"%s","hardcore":%b}
        """, Math.floorMod(ticks, 24000), Math.floorDiv(ticks, 24000), weather,
            mode.toLowerCase(Locale.ROOT), difficulty.toLowerCase(Locale.ROOT), hardcore);
    worldSnapshot = json.getBytes(StandardCharsets.UTF_8);
  }

  void updateServer(String motd, String version, int protocol, int players, int maxPlayers,
                    int bedrockPlayers) {
    String[] lines = motd.replaceAll("(?i)§[0-9a-fk-orx]", "").split("\\R", 3);
    JsonObject json = new JsonObject();
    json.addProperty("name", lines[0].strip());
    json.addProperty("description", lines.length > 1 ? lines[1].strip() : "");
    json.addProperty("version", version);
    json.addProperty("protocol", protocol);
    json.addProperty("players", players);
    json.addProperty("maxPlayers", maxPlayers);
    json.addProperty("javaPlayers", players - bedrockPlayers);
    json.addProperty("bedrockPlayers", bedrockPlayers);
    serverSnapshot = json.toString().getBytes(StandardCharsets.UTF_8);
  }

  void clearWorld() {
    worldSnapshot = null;
  }

  private void handle(HttpExchange exchange, String path, byte[] body) throws IOException {
    try (exchange) {
      exchange.getResponseHeaders().set("Cache-Control", "no-store");
      if (!path.equals(exchange.getRequestURI().getRawPath())) {
        exchange.sendResponseHeaders(404, -1);
      } else if (!exchange.getRequestMethod().equals("GET")) {
        exchange.getResponseHeaders().set("Allow", "GET");
        exchange.sendResponseHeaders(405, -1);
      } else if (body == null) {
        exchange.sendResponseHeaders(503, -1);
      } else {
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(200, body.length);
        exchange.getResponseBody().write(body);
      }
    }
  }

  void stop() {
    if (server != null) server.stop(0);
    clearWorld();
    serverSnapshot = null;
  }
}
