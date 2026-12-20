package dashboard.worldoverlook;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonParser;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class WorldEndpointTest {
  @Test
  void rejectsInvalidBindAddress() {
    assertThrows(IllegalArgumentException.class, () -> new WorldEndpoint().start("invalid", 0));
  }

  @Test
  void servesAggregateServerDataIndependentlyOfWorld() throws Exception {
    WorldEndpoint endpoint = new WorldEndpoint();
    var bound = endpoint.start("127.0.0.1", 0);
    URI uri = URI.create("http://127.0.0.1:" + bound.getPort() + "/v1/server");
    try (HttpClient client = HttpClient.newHttpClient()) {
      var get = HttpRequest.newBuilder(uri).build();
      var body = HttpResponse.BodyHandlers.ofString();
      assertEquals(503, client.send(get, body).statusCode());
      endpoint.updateServer("§aThe \"Lake\"§r\r\n§lFriends ☀\nExtra", "26.3", 775, 5, 20, 2);
      endpoint.clearWorld();
      var response = client.send(get, body);
      assertEquals(200, response.statusCode());
      assertEquals(JsonParser.parseString("""
          {"name":"The \\"Lake\\"","description":"Friends ☀","version":"26.3","protocol":775,
           "players":5,"maxPlayers":20,"javaPlayers":3,"bedrockPlayers":2}
          """), JsonParser.parseString(response.body()));
      endpoint.updateServer("Java only", "26.3", 775, 4, 20, 0);
      var data = JsonParser.parseString(client.send(get, body).body()).getAsJsonObject();
      assertEquals("", data.get("description").getAsString());
      assertEquals(4, data.get("javaPlayers").getAsInt());
      assertEquals(0, data.get("bedrockPlayers").getAsInt());
      var post = HttpRequest.newBuilder(uri).POST(HttpRequest.BodyPublishers.noBody()).build();
      assertEquals(405, client.send(post, body).statusCode());
      var other = HttpRequest.newBuilder(uri.resolve("/v1/server/extra")).build();
      assertEquals(404, client.send(other, body).statusCode());
    } finally {
      endpoint.stop();
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"127.0.0.1", "0.0.0.0"})
  void servesOnlyPublishedWorldData(String address) throws Exception {
    WorldEndpoint endpoint = new WorldEndpoint();
    var bound = endpoint.start(address, 0);
    URI uri = URI.create("http://127.0.0.1:" + bound.getPort() + "/v1/world");
    try (HttpClient client = HttpClient.newHttpClient()) {
      assertEquals(address.equals("0.0.0.0"), bound.getAddress().isAnyLocalAddress());
      var get = HttpRequest.newBuilder(uri).build();
      var body = HttpResponse.BodyHandlers.ofString();
      assertEquals(503, client.send(get, body).statusCode());
      endpoint.updateWorld(47999, true, true, "SURVIVAL", "HARD", true);
      var response = client.send(get, body);
      assertEquals(200, response.statusCode());
      assertEquals("""
          {"time":23999,"day":1,"weather":"thunder","gameMode":"survival","difficulty":"hard","hardcore":true}
          """, response.body());
      endpoint.updateWorld(48000, false, true, "CREATIVE", "NORMAL", false);
      assertTrue(client.send(get, body).body().contains("\"time\":0,\"day\":2,\"weather\":\"clear\""));
      endpoint.updateWorld(54000, true, false, "CREATIVE", "NORMAL", false);
      assertTrue(client.send(get, body).body().contains("\"weather\":\"rain\""));
      var post = HttpRequest.newBuilder(uri).POST(HttpRequest.BodyPublishers.noBody()).build();
      assertEquals(405, client.send(post, body).statusCode());
      var other = HttpRequest.newBuilder(uri.resolve("/v1/world/extra")).build();
      assertEquals(404, client.send(other, body).statusCode());
      endpoint.clearWorld();
      assertEquals(503, client.send(get, body).statusCode());
    } finally {
      endpoint.stop();
    }
  }
}
