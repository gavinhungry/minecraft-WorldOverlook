const byId = id => document.getElementById(id);
const scene = byId('scene');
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
    scene.dataset.server = data.players > 0 ? 'occupied' : 'empty';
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
    scene.dataset.server = 'unavailable';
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

// Shadow over the 16px moon, from full to new. Mirror it for waxing nights.
const shadows = [
  '',
  'M16 0H10v3h2v10h-2v3h6z',
  'M16 0H8v16h8z',
  'M16 0H6v3H4v10h2v3h10z',
  'M0 0h16v16H0z'
];

function renderMoon(day) {
  const phase = ((day % 8) + 8) % 8;
  const shade = Math.min(phase, 8 - phase);
  const shadow = byId('moon-shadow');
  shadow.setAttribute('d', shadows[shade]);
  shadow.setAttribute('transform', phase > 4 ? 'translate(228 13) scale(-1 1)' : 'translate(212 13)');
  byId('halo').setAttribute('opacity', .17 * (1 - shade / 4));
}

const bolts = [
  'M0 0l-7 12h5l-10 14h6l-14 22M-5 16l7 5v5l6 6',
  'M0 0l6 10h-4l9 14H5l11 24M5 15l-8 5v4l-8 8',
  'M0 0l-3 9 8 8h-6l-6 13h5l-7 18M-3 9l-8 4-3 7'
];
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
let strikeTimer;

function scheduleStrike() {
  strikeTimer = setTimeout(() => {
    const lightning = byId('lightning');
    // The landscape crops equally on both sides on narrow screens.
    const width = Math.min(320, 82 * scene.clientWidth / scene.clientHeight);
    const x = Math.round(160 + (Math.random() - .5) * width * .8);
    lightning.setAttribute('transform', `translate(${x} 9)`);
    byId('bolt').setAttribute('d', bolts[Math.floor(Math.random() * bolts.length)]);
    const opacity = Math.random() < .25 ? [1, .1, .8, 0] : [1, 0];
    lightning.animate({ opacity }, 150 + Math.random() * 150);
    scheduleStrike();
  }, 5000 + Math.random() * 15000);
}

function updateLightning() {
  if (scene.dataset.weather === 'thunder' && motion.matches) {
    if (!strikeTimer) scheduleStrike();
  } else {
    clearTimeout(strikeTimer);
    strikeTimer = undefined;
    for (const animation of byId('lightning').getAnimations()) animation.cancel();
  }
}
motion.addEventListener('change', updateLightning);

function renderWorld({ time, day, weather, gameMode, difficulty, hardcore }) {
  if (!Number.isInteger(time) || time < 0 || time >= 24000 || !Number.isSafeInteger(day) ||
      !['clear', 'rain', 'thunder'].includes(weather) || typeof hardcore !== 'boolean' ||
      !plainText(gameMode) || !plainText(difficulty)) {
    throw new Error('Unexpected world response');
  }

  scene.dataset.weather = weather;
  if (time >= 23000 || time < 1000) scene.dataset.phase = 'dawn';
  else if (time < 12000) scene.dataset.phase = 'day';
  else if (time < 13500) scene.dataset.phase = 'sunset';
  else scene.dataset.phase = 'night';

  // Each body crosses the sky in half a Minecraft day.
  scene.toggleAttribute('data-sun', time < 12000);
  renderMoon(time < 12000 ? 0 : day);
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
    scene.removeAttribute('data-world-unavailable');
  } catch {
    // Only switch to misty twilight if Geyser is also unavailable.
    scene.setAttribute('data-world-unavailable', '');
    byId('conditions').hidden = true;
    byId('world').hidden = true;
    for (const attr of ['data-phase', 'data-weather', 'data-sun']) scene.removeAttribute(attr);
    renderMoon(0);
    byId('orb').removeAttribute('transform');
  } finally {
    updateLightning();
    checkingWorld = false;
  }
}

byId('refresh').addEventListener('click', () => {
  refresh();
  refreshWorld();
});
// Wait for both initial responses, but cap the time the scene stays hidden.
Promise.race([
  Promise.allSettled([refresh(), refreshWorld()]),
  new Promise(resolve => setTimeout(resolve, 1500))
]).then(() => scene.setAttribute('data-ready', ''));
setInterval(refresh, 60000);
setInterval(refreshWorld, 10000);
