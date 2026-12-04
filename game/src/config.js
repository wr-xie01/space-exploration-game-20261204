// Every tuning number and colour for STARLIGHT SURVEY, in one place.
// The chart is a fixed 3600x2400 world; the camera shows a window of it, so no
// rule below depends on the screen size.

export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Fixed seed: the same seed gives the same chart, which is what makes the shots repeatable. */
export const SEED = 20261204;

export const SHIP = {
  radius: 14,
  /** Thrust acceleration, px/s^2. */
  accel: 300,
  /** Turn rate, rad/s. */
  turn: 3.4,
  /** Mild space drag so the ship settles instead of drifting forever. */
  damping: 0.12,
  maxSpeed: 430,
  /** Fuel burned per second of thrust. */
  fuelBurn: 6,
  /** Hull lost per asteroid hit. */
  hitDamage: 12,
  /** Seconds of invulnerability after a hit. */
  invulnerable: 1.0,
};

export const FUEL = {
  max: 100,
  /** Refuel rate at a station, per second (must be close and slow). */
  stationRate: 25,
  stationRange: 90,
  stationMaxSpeed: 60,
  /** Fuel-scoop rate near Gale, per second. */
  scoopRate: 8,
  scoopRange: 200,
};

export const HULL = { max: 100 };

export const SCAN = {
  range: 220,
  /** Seconds a scan takes to complete. */
  duration: 2.5,
  /** Fuel spent to start a scan. */
  cost: 2,
};

export const PLANETS = [
  { id: 'ember', name: 'Ember', kind: 'lava world', colour: '#ff6b35', radius: 46, x: 700, y: 500, value: 180 },
  { id: 'tidepool', name: 'Tidepool', kind: 'ocean world', colour: '#2fa8e0', radius: 52, x: 2900, y: 600, value: 140 },
  { id: 'verdant', name: 'Verdant', kind: 'jungle world', colour: '#4fc94f', radius: 48, x: 2600, y: 1900, value: 120 },
  { id: 'frostbite', name: 'Frostbite', kind: 'ice world', colour: '#bfe8ff', radius: 44, x: 3300, y: 2100, value: 160 },
  { id: 'rust', name: 'Rust', kind: 'desert world', colour: '#d98a4a', radius: 42, x: 900, y: 1900, value: 100 },
  { id: 'gale', name: 'Gale', kind: 'storm gas giant', colour: '#e8c96a', radius: 78, x: 1500, y: 300, value: 150, rings: true, scoop: true },
  { id: 'hollow', name: 'Hollow', kind: 'ringed asteroid world', colour: '#a89a8c', radius: 40, x: 3200, y: 1500, value: 130, rings: true },
  { id: 'aurora', name: 'Aurora', kind: 'crystal world', colour: '#c77dff', radius: 50, x: 500, y: 1100, value: 200 },
];

export const STATIONS = [
  { id: 'meridian', name: 'Meridian Station', colour: '#7fd4ff', radius: 26, x: 1800, y: 1200 },
  { id: 'wayfarer', name: 'Wayfarer Depot', colour: '#ffd166', radius: 24, x: 3000, y: 1950 },
];

/** Two seeded asteroid belts: {cx, cy, radius, count, rockMin, rockMax}. */
export const BELTS = [
  { cx: 1350, cy: 1050, radius: 420, count: 26, rockMin: 8, rockMax: 20 },
  { cx: 2700, cy: 1250, radius: 380, count: 22, rockMin: 8, rockMax: 18 },
];

export const ASTEROID = { driftMin: 6, driftMax: 22 };

/** Ranks by mission time once all 8 planets are surveyed (data total is then always 1180). */
export const RANKS = [
  { maxSeconds: 480, rank: 'S' },
  { maxSeconds: 720, rank: 'A' },
  { maxSeconds: 1080, rank: 'B' },
  { maxSeconds: Infinity, rank: 'C' },
];

/** Seconds adrift with no fuel and no station in reach before the mission is lost. */
export const STRANDED_SECONDS = 30;
/** A station counts as "in reach" while adrift when closer than this. */
export const STRANDED_REACH = 250;

export const PALETTE = {
  space: '#04060f',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelBorder: 'rgba(127, 212, 255, 0.35)',
  text: '#eaf4ff',
  muted: '#9db4cc',
  accent: '#7fd4ff',
  fuel: '#57d977',
  fuelLow: '#ff5d5d',
  hull: '#ffb347',
  data: '#c77dff',
  ship: '#e8f2ff',
  flame: '#ffb347',
  scanRing: '#7dffb0',
  marker: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
