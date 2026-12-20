const byId = id => document.getElementById(id);
const host = location.hostname || 'minecraft.example.com';
byId('address').textContent = host;

function plainText(value) {
  return typeof value === 'string' ? value.replace(/§./gu, '').trim() : '';
}

async function refresh() {
  const button = byId('refresh');
  if (button.disabled) return;
  button.disabled = true;
  const state = byId('state');
  try {
    // The web server forwards this path to Geyser on TCP port 19132.
    const response = await fetch('/v1/join', {
      cache: 'no-store',
      signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (![data.players, data.maxPlayers, data.protocol].every(Number.isInteger) ||
        !plainText(data.version)) {
      throw new Error('Unexpected Geyser response');
    }
    byId('players').textContent = data.players;
    byId('capacity').textContent = `/ ${data.maxPlayers}`;
    byId('version').textContent = plainText(data.version);
    byId('protocol').textContent = data.protocol;
    const name = plainText(data.name);
    byId('server-name').textContent = name || 'Minecraft server';
    document.title = name || 'Minecraft';
    byId('message').textContent = plainText(data.level);
    state.className = 'online';
    state.textContent = 'Online';
  } catch (error) {
    console.warn('Server status check failed:', error);
    document.title = 'Minecraft';
    state.className = 'error';
    state.textContent = 'Unavailable';
    byId('message').textContent = 'Couldn’t retrieve server status. Retrying automatically.';
    for (const id of ['players', 'version', 'protocol']) byId(id).textContent = '—';
    byId('capacity').textContent = '';
  } finally {
    const now = new Date();
    const checkedTime = byId('checked-time');
    checkedTime.dateTime = now.toISOString();
    checkedTime.textContent = now.toLocaleTimeString();
    byId('checked').hidden = false;
    button.disabled = false;
  }
}

byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(host);
  } catch {
    window.getSelection()?.selectAllChildren(byId('address'));
  }
});

function renderWorld({ time, day, weather, gameMode, difficulty, hardcore }) {
  if (!Number.isInteger(time) || time < 0 || time >= 24000 || !Number.isSafeInteger(day) ||
      !['clear', 'rain', 'thunder'].includes(weather) || typeof hardcore !== 'boolean' ||
      !plainText(gameMode) || !plainText(difficulty)) {
    throw new Error('Unexpected world response');
  }

  const scene = byId('scene');
  scene.dataset.weather = weather;
  if (time >= 23000 || time < 1000) scene.dataset.phase = 'dawn';
  else if (time < 12000) scene.dataset.phase = 'day';
  else if (time < 13500) scene.dataset.phase = 'sunset';
  else scene.dataset.phase = 'night';

  // Each body crosses the sky in half a Minecraft day.
  scene.toggleAttribute('data-sun', time < 12000);
  const progress = (time % 12000) / 12000;
  const x = Math.round(80 + 160 * progress);
  const y = Math.round(39 - 26 * Math.sin(Math.PI * progress));
  byId('orb').setAttribute('transform', `translate(${x - 220} ${y - 21})`);

  const minutes = Math.floor(((time + 6000) % 24000) * 60 / 1000);
  const hour = Math.floor(minutes / 60);
  const title = text => text[0].toUpperCase() + text.slice(1);
  byId('day').textContent = `Day ${day.toLocaleString()}`;
  byId('clock-time').textContent = `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')}`;
  byId('meridiem').textContent = hour < 12 ? ' AM' : ' PM';
  byId('weather-label').textContent = title(weather);
  byId('weather').dataset.icon = weather === 'clear' ? (time < 12000 ? 'sun' : 'moon') : weather;
  byId('mode').textContent = title(gameMode);
  byId('difficulty').textContent = title(difficulty) + (hardcore ? ' · Hardcore' : '');
  byId('conditions').hidden = false;
  byId('world').hidden = false;
}

let checkingWorld = false;
async function refreshWorld() {
  if (checkingWorld) return;
  checkingWorld = true;
  try {
    const response = await fetch('/v1/world', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderWorld(await response.json());
  } catch {
    // WorldOverlook is optional. Restore the night scene independently of Geyser.
    byId('conditions').hidden = true;
    byId('world').hidden = true;
    for (const attr of ['data-phase', 'data-weather', 'data-sun']) byId('scene').removeAttribute(attr);
    byId('orb').removeAttribute('transform');
  } finally {
    checkingWorld = false;
  }
}

byId('refresh').addEventListener('click', () => {
  refresh();
  refreshWorld();
});
refresh();
refreshWorld();
setInterval(refresh, 60000);
setInterval(refreshWorld, 10000);
