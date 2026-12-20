package dashboard.worldoverlook;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

final class WorldEndpoint {
  private static final String PATH = "/v1/world";
  private HttpServer server;
  private volatile byte[] snapshot;

  InetSocketAddress start(String address, int port) throws IOException {
    server = HttpServer.create(new InetSocketAddress(InetAddress.ofLiteral(address), port), 16);
    server.createContext(PATH, this::handle);
    server.start();
    return server.getAddress();
  }

  void update(long ticks, boolean raining, boolean thundering, String mode,
              String difficulty, boolean hardcore) {
    String weather = !raining ? "clear" : thundering ? "thunder" : "rain";
    // Only fixed enum names, numbers and booleans enter the response.
    String json = String.format(Locale.ROOT, """
        {"time":%d,"day":%d,"weather":"%s","gameMode":"%s","difficulty":"%s","hardcore":%b}
        """, Math.floorMod(ticks, 24000), Math.floorDiv(ticks, 24000), weather,
            mode.toLowerCase(Locale.ROOT), difficulty.toLowerCase(Locale.ROOT), hardcore);
    snapshot = json.getBytes(StandardCharsets.UTF_8);
  }

  void clear() {
    snapshot = null;
  }

  private void handle(HttpExchange exchange) throws IOException {
    try (exchange) {
      exchange.getResponseHeaders().set("Cache-Control", "no-store");
      byte[] body = snapshot;
      if (!PATH.equals(exchange.getRequestURI().getRawPath())) {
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
    clear();
  }
}
