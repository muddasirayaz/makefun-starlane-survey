// Screenshot scenes behind ?shot=start|play|scan|end. Each one plays
// the real rules forward from a fresh world with a simple autopilot:
// steer to the nearest undiscovered site, brake as it arrives, scan
// in range, dock to refuel when fuel runs low. Same seed, same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function autopilotInput(world) {
  const state = world.state;
  const ship = state.ship;
  // Docked and still refuelling: stay put until the tank is full.
  if (state.dockedAt && ship.fuel < 92) return { x: 0, y: 0, thrust: false, scan: false };
  let target = null;
  if (ship.fuel < 30) {
    let bestD = Infinity;
    for (const site of state.sites) {
      if (!site.dock) continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < bestD) { bestD = d; target = site; }
    }
  }
  if (!target) {
    const near = world.nearestUndiscovered();
    target = near ? near.site : null;
  }
  if (!target) return { x: 0, y: 0, thrust: false, scan: false };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  // Scan from the edge of range: stop well short of the site itself,
  // so belt rocks and the anomaly core stay at arm's length.
  const scan = dist < 175;
  const stopAt = target.dock ? 55 : 150;
  const wantSpeed = Math.min(260, Math.max(24, (dist - stopAt) * 0.55));
  if (speed > wantSpeed && dist < 520) {
    return { x: -ship.vx, y: -ship.vy, thrust: speed > 36, scan };
  }
  return { x: dx, y: dy, thrust: dist > stopAt, scan };
}

function fly(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps && !world.state.over; i += 1) {
    world.step(STEP, autopilotInput(world), false);
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    fly(world, 17);
    // Leave the ship mid-thrust toward the next site for the frame.
    const input = autopilotInput(world);
    world.state.ship.thrusting = true;
    if (input.x || input.y) world.state.ship.angle = Math.atan2(input.y, input.x);
    return { screen: SCREEN_PLAY, best: world.state.ship.science };
  }
  if (name === 'scan') {
    fly(world, 15);
    // Park beside the nearest site with a fresh scan pulse showing.
    const near = world.nearestUndiscovered();
    if (near) {
      world.state.ship.x = near.site.x - near.site.radius - 90;
      world.state.ship.y = near.site.y + 30;
      world.state.ship.vx = 40;
      world.state.ship.vy = -12;
      world.state.ship.angle = 0.2;
    }
    world.state.scanCooldown = 0;
    world.scan();
    world.state.scanPulse = 0.55;
    world.state.ship.thrusting = true;
    return { screen: SCREEN_PLAY, best: world.state.ship.science };
  }
  if (name === 'end') {
    fly(world, 240);
    return { screen: SCREEN_OVER, best: world.state.ship.science };
  }
  // start: title over a live map, ship at home dock.
  for (let i = 0; i < 3 / STEP; i += 1) world.step(STEP, { x: 0, y: 0, thrust: false, scan: false }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
