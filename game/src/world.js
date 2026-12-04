// The survey world: one ship, nine places worth reaching, and the
// resources that make a route a decision. Fuel burns while you thrust,
// docking refuels, scanning a site logs a discovery and pays science.
// Discoveries change the next move: caches refill fuel, charts reveal
// the next site, and the anomaly bites the hull if you linger.

import { MAP_HEIGHT, MAP_WIDTH, SCIENCE_TARGET, SHIP } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERED = 1;
export const EVENT_DOCKED = 2;
export const EVENT_HURT = 4;
export const EVENT_WON = 8;
export const EVENT_LOST = 16;

const SITE_TABLE = [
  { name: 'Port Lumen', kind: 'station', x: 320, y: 800, radius: 34, color: '#ffd166', science: 40, fuelCache: 0, dock: true, find: 'Home dock. Fuel lines hum, charts are blank and waiting.' },
  { name: 'Vesper Prime', kind: 'planet', x: 720, y: 420, radius: 52, color: '#2ec4b6', science: 110, fuelCache: 18, dock: false, find: 'Teal oceans under thin cloud. Fuel cache in orbit: +18.' },
  { name: 'Kite Belt', kind: 'belt', x: 1120, y: 920, radius: 64, color: '#f4a261', science: 90, fuelCache: 0, dock: false, find: 'Amber rocks in a slow river. Rich ore, rough flying.' },
  { name: 'Hollow Moon', kind: 'planet', x: 1520, y: 360, radius: 44, color: '#b388eb', science: 120, fuelCache: 0, dock: false, find: 'A moon that rings when scanned. Something is inside.' },
  { name: 'Brine World', kind: 'planet', x: 1820, y: 1020, radius: 58, color: '#4cc9f0', science: 110, fuelCache: 22, dock: false, find: 'Salt seas, white shores. Skimmers left fuel: +22.' },
  { name: 'Emberfall', kind: 'planet', x: 2120, y: 520, radius: 48, color: '#ef476f', science: 130, fuelCache: 0, dock: false, find: 'Ash storms over red glass plains. Hot, bright, valuable.' },
  { name: 'Quiet Anomaly', kind: 'anomaly', x: 920, y: 1320, radius: 40, color: '#f72585', science: 150, fuelCache: 0, dock: false, find: 'It repeats your scan back, one second late. Do not linger.' },
  { name: 'Sunken Archive', kind: 'archive', x: 520, y: 1240, radius: 38, color: '#a8dadc', science: 100, fuelCache: 0, dock: false, find: 'A drowned library in ice. Its index names every other site.' },
  { name: 'Far Relay', kind: 'station', x: 2020, y: 1400, radius: 32, color: '#ffe66d', science: 80, fuelCache: 0, dock: true, find: 'Far dock. Refuel here and the deep map opens up.' },
];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({ x: random.range(0, MAP_WIDTH), y: random.range(0, MAP_HEIGHT), r: random.range(0.6, 2.2), tw: random.range(0, 6.28) });
  }
  const rocks = [];
  for (let i = 0; i < 46; i += 1) {
    const a = random.range(0, 6.28);
    const d = random.range(20, 110);
    rocks.push({ x: 1120 + Math.cos(a) * d, y: 920 + Math.sin(a) * d * 0.7, r: random.range(3, 9), spin: random.range(0, 6.28) });
  }

  const state = {
    ship: null,
    sites: [],
    stars,
    rocks,
    log: [],
    time: 0,
    over: false,
    won: false,
    scanPulse: 0,
    scanCooldown: 0,
    dockedAt: null,
    hurtFlash: 0,
  };

  function reset() {
    state.ship = {
      x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, science: 0, credits: 120,
      thrusting: false, trail: [],
    };
    state.sites = SITE_TABLE.map((s) => ({ ...s, found: s.name === 'Port Lumen' }));
    state.log = ['Survey launched from Port Lumen. Target: 500 science.'];
    state.time = 0;
    state.over = false;
    state.won = false;
    state.scanPulse = 0;
    state.scanCooldown = 0;
    state.dockedAt = null;
    state.hurtFlash = 0;
  }

  function nearestUndiscovered() {
    let best = null;
    let bestD = Infinity;
    for (const site of state.sites) {
      if (site.found) continue;
      const d = distance(state.ship.x, state.ship.y, site.x, site.y);
      if (d < bestD) { bestD = d; best = site; }
    }
    return best ? { site: best, dist: bestD } : null;
  }

  function siteInScanRange() {
    let best = null;
    let bestD = SHIP.scanRange;
    for (const site of state.sites) {
      if (site.found) continue;
      const d = distance(state.ship.x, state.ship.y, site.x, site.y);
      if (d < bestD) { bestD = d; best = site; }
    }
    return best;
  }

  function scan() {
    if (state.over || state.scanCooldown > 0) return EVENT_NONE;
    state.scanCooldown = SHIP.scanCooldown;
    state.scanPulse = 1;
    const site = siteInScanRange();
    if (!site) {
      state.log.push('Scan: empty space. Fly closer to a marked site.');
      return EVENT_NONE;
    }
    site.found = true;
    state.ship.science += site.science;
    state.ship.credits += 40;
    if (site.fuelCache > 0) state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + site.fuelCache);
    state.log.push(`${site.name}: ${site.find} (+${site.science} science)`);
    if (state.ship.science >= SCIENCE_TARGET) {
      state.over = true;
      state.won = true;
      return EVENT_DISCOVERED | EVENT_WON;
    }
    return EVENT_DISCOVERED;
  }

  // input: {x, y, thrust, scan} with x/y in -1..1 (keyboard) or a
  // normalised thrust vector toward the mouse.
  function step(dt, input, idle) {
    if (state.over) return EVENT_NONE;
    state.time += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.scanPulse > 0) state.scanPulse = Math.max(0, state.scanPulse - dt * 0.7);
    if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt * 2);
    const ship = state.ship;
    let events = EVENT_NONE;

    ship.thrusting = false;
    if (!idle && input && input.thrust && ship.fuel > 0) {
      const len = Math.hypot(input.x, input.y) || 1;
      ship.vx += (input.x / len) * SHIP.thrust * dt;
      ship.vy += (input.y / len) * SHIP.thrust * dt;
      ship.angle = Math.atan2(input.y, input.x);
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
      ship.thrusting = true;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.vx *= Math.pow(SHIP.drag, dt * 60);
    ship.vy *= Math.pow(SHIP.drag, dt * 60);
    ship.x = Math.min(MAP_WIDTH - 20, Math.max(20, ship.x + ship.vx * dt));
    ship.y = Math.min(MAP_HEIGHT - 20, Math.max(20, ship.y + ship.vy * dt));
    if (!ship.thrusting && speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 26) ship.trail.shift();

    // Docking: slow down beside a station to refuel and repair.
    state.dockedAt = null;
    for (const site of state.sites) {
      if (!site.dock) continue;
      if (distance(ship.x, ship.y, site.x, site.y) < site.radius + 46 && speed < 90) {
        state.dockedAt = site;
        if (ship.fuel < SHIP.fuelMax) { ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 14 * dt); events |= EVENT_DOCKED; }
        if (ship.hull < SHIP.hullMax) ship.hull = Math.min(SHIP.hullMax, ship.hull + 6 * dt);
      }
    }

    // Hazards: belt rocks and the anomaly drain hull on contact.
    // Damage is per second, so a careful pilot can cross the belt
    // and scan the anomaly from its edge without melting.
    for (const rock of state.rocks) {
      if (distance(ship.x, ship.y, rock.x, rock.y) < rock.r + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - 7 * dt);
        state.hurtFlash = 1;
        events |= EVENT_HURT;
        ship.vx *= 0.92; ship.vy *= 0.92;
      }
    }
    const anomaly = state.sites.find((s) => s.kind === 'anomaly');
    if (anomaly && distance(ship.x, ship.y, anomaly.x, anomaly.y) < anomaly.radius + 30) {
      ship.hull = Math.max(0, ship.hull - 2.6 * dt);
      state.hurtFlash = Math.max(state.hurtFlash, 0.6);
      events |= EVENT_HURT;
    }

    if (!idle && input && input.scan) events |= scan();

    if (ship.hull <= 0 || (ship.fuel <= 0 && !state.dockedAt && speed < 6)) {
      state.over = true;
      state.won = false;
      state.log.push(ship.hull <= 0 ? 'Hull breached. The survey ends here.' : 'Out of fuel, drifting. The survey ends here.');
      events |= EVENT_LOST;
    }
    return events;
  }

  reset();
  return { state, reset, step, scan, nearestUndiscovered, siteInScanRange };
}
