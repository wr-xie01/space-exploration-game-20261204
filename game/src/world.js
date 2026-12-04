// The star chart: planets, stations and drifting asteroid belts, all placed from the
// fixed seed, plus a pre-painted background layer (layered starfield + soft nebulae)
// rendered once to an offscreen canvas at half scale.

import { ASTEROID, BELTS, PLANETS, SEED, STATIONS, WORLD } from './config.js';
import { createRandom } from './random.js';

export const EVENT_SURVEYED = 1;
export const EVENT_HIT = 2;
export const EVENT_DESTROYED = 4;
export const EVENT_STRANDED = 8;
export const EVENT_COMPLETE = 16;

export function createWorld() {
  const random = createRandom(SEED);
  const planets = PLANETS.map((p) => ({ ...p, surveyed: false }));
  const stations = STATIONS.map((s) => ({ ...s }));
  const asteroids = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i += 1) {
      const angle = random() * Math.PI * 2;
      const dist = Math.sqrt(random()) * belt.radius;
      const drift = ASTEROID.driftMin + random() * (ASTEROID.driftMax - ASTEROID.driftMin);
      const driftAngle = random() * Math.PI * 2;
      asteroids.push({
        x: belt.cx + Math.cos(angle) * dist,
        y: belt.cy + Math.sin(angle) * dist,
        radius: belt.rockMin + random() * (belt.rockMax - belt.rockMin),
        vx: Math.cos(driftAngle) * drift,
        vy: Math.sin(driftAngle) * drift,
        spin: (random() - 0.5) * 1.2,
        rot: random() * Math.PI * 2,
        shade: 0.55 + random() * 0.45,
      });
    }
  }
  return {
    planets,
    stations,
    asteroids,
    background: paintBackground(random),
    reset() {
      for (const p of planets) p.surveyed = false;
    },
  };
}

/** Paint the backdrop once: three star layers (far/mid/near) and soft nebula blobs. */
function paintBackground(random) {
  const scale = 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(WORLD.width * scale);
  canvas.height = Math.floor(WORLD.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft nebula blobs, drawn first so stars sit on top of them.
  const nebulae = [
    { x: 0.22, y: 0.28, r: 0.30, colour: '88, 60, 180' },
    { x: 0.72, y: 0.62, r: 0.26, colour: '30, 110, 160' },
    { x: 0.55, y: 0.12, r: 0.20, colour: '180, 70, 90' },
    { x: 0.15, y: 0.85, r: 0.24, colour: '40, 140, 110' },
    { x: 0.88, y: 0.25, r: 0.18, colour: '150, 110, 40' },
  ];
  for (const n of nebulae) {
    const x = n.x * canvas.width;
    const y = n.y * canvas.height;
    const r = n.r * canvas.width;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${n.colour}, 0.20)`);
    g.addColorStop(0.6, `rgba(${n.colour}, 0.07)`);
    g.addColorStop(1, `rgba(${n.colour}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Three star layers: many dim far stars, fewer brighter mid ones, a few bright near ones.
  const layers = [
    { count: 900, size: 1.0, alpha: 0.55 },
    { count: 320, size: 1.6, alpha: 0.8 },
    { count: 90, size: 2.4, alpha: 1.0 },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i += 1) {
      const x = random() * canvas.width;
      const y = random() * canvas.height;
      const warm = random() < 0.25;
      ctx.globalAlpha = layer.alpha * (0.5 + random() * 0.5);
      ctx.fillStyle = warm ? '#ffe9c4' : '#dfeaff';
      ctx.beginPath();
      ctx.arc(x, y, layer.size * (0.6 + random() * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return { canvas, scale };
}

/** Advance the drifting asteroids one fixed step; rocks wrap around the chart edges. */
export function stepAsteroids(world, dt) {
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    if (rock.x < -40) rock.x += WORLD.width + 80;
    if (rock.x > WORLD.width + 40) rock.x -= WORLD.width + 80;
    if (rock.y < -40) rock.y += WORLD.height + 80;
    if (rock.y > WORLD.height + 40) rock.y -= WORLD.height + 80;
  }
}

/** The nearest planet to a point, and its distance (centre to centre). */
export function nearestPlanet(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { planet: best, distance: bestDist };
}

/** The nearest station to a point, and its distance (centre to centre). */
export function nearestStation(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const s of world.stations) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return { station: best, distance: bestDist };
}

/** The planet whose disc (plus a small grab margin) contains a world point, if any. */
export function planetAt(world, x, y) {
  for (const p of world.planets) {
    if (Math.hypot(p.x - x, p.y - y) <= p.radius + 26) return p;
  }
  return null;
}
