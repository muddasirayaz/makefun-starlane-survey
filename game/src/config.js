// Starlane Survey tuning: the map, the ship, and what a survey takes.
// One place for every number the world and the renderer share, so a
// screenshot and a real run always play by the same rules.

export const STEP = 1 / 60;
export const MAP_WIDTH = 2400;
export const MAP_HEIGHT = 1600;
export const SCIENCE_TARGET = 500;
export const BEST_KEY = 'starlane-survey-best-science';

export const SHIP = {
  startX: 378,
  startY: 812,
  radius: 16,
  thrust: 260,
  drag: 0.995,
  maxSpeed: 340,
  fuelMax: 100,
  hullMax: 100,
  fuelPerSecond: 3.2,
  scanRange: 190,
  scanCooldown: 1.2,
};

export const SITE_KINDS = {
  planet: 'Planet',
  station: 'Station',
  belt: 'Asteroid belt',
  anomaly: 'Anomaly',
  archive: 'Archive',
};
