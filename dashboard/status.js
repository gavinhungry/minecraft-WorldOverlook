const byId = id => document.getElementById(id);
const scene = byId('scene');
const host = location.hostname || 'minecraft.example.com';
byId('address').textContent = host;

function plainText(value) {
  return typeof value === 'string' ? value.replace(/§./gu, '').trim() : '';
}

async function fetchStatus(path, timeout) {
  const response = await fetch(path, {
    cache: 'no-store',
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// Undefined until the first check completes, null when a check fails.
const editions = { java: undefined, bedrock: undefined };

function showState(id, available) {
  const state = byId(id);
  state.className = available ? 'online' : 'error';
  state.textContent = available ? 'Online' : 'Unavailable';
}

function renderServer() {
  const { java, bedrock } = editions;
  const server = java || bedrock;
  if (!server && (java === undefined || bedrock === undefined)) return;

  const name = plainText(java?.name) || plainText(bedrock?.name);
  document.title = name || 'Minecraft';
  byId('server-name').textContent = name || 'Minecraft server';
  byId('message').textContent = server
    ? plainText(java?.description) || plainText(bedrock?.level)
    : 'Couldn’t retrieve server status. Retrying automatically.';
  showState('state', server);
  scene.dataset.server = !server ? 'unavailable' : server.players > 0 ? 'occupied' : 'empty';
  byId('players').textContent = server?.players ?? '—';
  byId('capacity').textContent = server ? `/ ${server.maxPlayers}` : '';
  // Geyser reports a total, not a Bedrock-only count.
  byId('java-players').textContent = java?.javaPlayers ?? '—';
  byId('bedrock-players').textContent = java?.bedrockPlayers ?? '—';
}

async function refreshEdition(edition, path) {
  try {
    const data = await fetchStatus(path, 7000);
    const counts = [data.players, data.maxPlayers, data.protocol];
    if (edition === 'java') counts.push(data.javaPlayers, data.bedrockPlayers);
    if (!counts.every(n => Number.isInteger(n) && n >= 0) || !plainText(data.version) ||
        (edition === 'java' && data.javaPlayers + data.bedrockPlayers !== data.players)) {
      throw new Error(`Unexpected ${path} response`);
    }
    editions[edition] = data;
  } catch (error) {
    console.warn(`${path} status check failed:`, error);
    editions[edition] = null;
  }
  const data = editions[edition];
  showState(`${edition}-state`, data);
  byId(`${edition}-version`).textContent = plainText(data?.version) || '—';
  byId(`${edition}-protocol`).textContent = data?.protocol ?? '—';
  renderServer();
}

function refresh() {
  return Promise.allSettled([
    refreshEdition('java', '/v1/server'),
    refreshEdition('bedrock', '/v1/join')
  ]);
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
    const duration = 150 + Math.random() * 150;
    lightning.animate({ opacity }, duration);
    byId('illumination').animate({ opacity }, duration);
    scheduleStrike();
  }, 5000 + Math.random() * 15000);
}

function updateLightning() {
  if (scene.dataset.weather === 'thunder' && motion.matches) {
    if (!strikeTimer) scheduleStrike();
  } else {
    clearTimeout(strikeTimer);
    strikeTimer = undefined;
    for (const id of ['lightning', 'illumination']) {
      for (const animation of byId(id).getAnimations()) animation.cancel();
    }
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
  byId('weather').title = title(weather);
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
    renderWorld(await fetchStatus('/v1/world', 5000));
    scene.removeAttribute('data-world-unavailable');
  } catch {
    // Only switch to misty twilight if both status checks also failed.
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

// Cap the time the scene stays hidden while the initial checks run.
Promise.race([
  Promise.allSettled([refresh(), refreshWorld()]),
  new Promise(resolve => setTimeout(resolve, 1500))
]).then(() => scene.setAttribute('data-ready', ''));
setInterval(refresh, 15000);
setInterval(refreshWorld, 5000);
