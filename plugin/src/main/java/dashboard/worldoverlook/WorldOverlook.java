package dashboard.worldoverlook;

import java.io.IOException;
import java.util.logging.Level;
import org.bukkit.World;
import org.bukkit.plugin.java.JavaPlugin;

public final class WorldOverlook extends JavaPlugin {
  private final WorldEndpoint endpoint = new WorldEndpoint();
  private String worldName;

  @Override
  public void onEnable() {
    saveDefaultConfig();
    String address = getConfig().getString("bind-address", "127.0.0.1").trim();
    int port = getConfig().getInt("port");
    worldName = getConfig().getString("world", "");
    if (port < 1 || port > 65535) {
      throw new IllegalArgumentException("WorldOverlook port must be between 1 and 65535");
    }
    if (overworld() == null) {
      throw new IllegalArgumentException("No matching overworld. Check WorldOverlook/config.yml");
    }

    try {
      endpoint.start(address, port);
    } catch (IOException | IllegalArgumentException e) {
      getLogger().log(Level.SEVERE, "Could not bind WorldOverlook to " + address + " on TCP port " + port, e);
      getServer().getPluginManager().disablePlugin(this);
      return;
    }
    getServer().getScheduler().runTaskTimer(this, this::publish, 1L, 20L);
    String host = address.contains(":") ? "[" + address + "]" : address;
    getLogger().info("Listening at http://" + host + ":" + port + "/v1/world");
  }

  private World overworld() {
    for (World world : getServer().getWorlds()) {
      if (world.getEnvironment() == World.Environment.NORMAL &&
          (worldName.isEmpty() || world.getName().equals(worldName))) {
        return world;
      }
    }
    return null;
  }

  // Only the synchronous Paper task touches game state.
  private void publish() {
    World world = overworld();
    if (world == null) {
      endpoint.clear();
      return;
    }
    endpoint.update(world.getFullTime(), world.hasStorm(), world.isThundering(),
        getServer().getDefaultGameMode().name(), world.getDifficulty().name(), world.isHardcore());
  }

  @Override
  public void onDisable() {
    endpoint.stop();
  }
}
