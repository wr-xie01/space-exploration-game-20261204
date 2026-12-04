// The survey ship: Newtonian flight — velocity persists, thrust adds to it, a little
// drag keeps it from drifting forever. The ship spawns docked beside Meridian Station.

import { FUEL, SHIP, STATIONS, WORLD } from './config.js';

export function createShip() {
  const home = STATIONS[0];
  return {
    x: home.x + 70,
    y: home.y + 40,
    vx: 0,
    vy: 0,
    /** Facing angle, radians; -PI/2 is up the chart. */
    angle: -Math.PI / 2,
    fuel: FUEL.max,
    hull: 100,
    thrusting: false,
    braking: false,
    invulnerable: 0,
    /** Seconds adrift with no fuel and no station in reach. */
    strandedTime: 0,
  };
}

export function resetShip(ship) {
  const fresh = createShip();
  Object.assign(ship, fresh);
}

/**
 * One fixed step of flight. `ctl` is { turn: -1|0|1, thrust: bool, brake: bool }.
 * Returns the fuel burned this step (0 when not thrusting).
 */
export function stepShip(ship, ctl, dt) {
  ship.angle += ctl.turn * SHIP.turn * dt;
  ship.thrusting = false;
  ship.braking = false;
  let burned = 0;
  if (ctl.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
    burned = SHIP.fuelBurn * dt;
  }
  if (ctl.brake) {
    // Retro-brake: damp velocity hard, no fuel cost.
    const factor = Math.exp(-2.4 * dt);
    ship.vx *= factor;
    ship.vy *= factor;
    ship.braking = true;
  }
  // Mild drag.
  const drag = Math.exp(-SHIP.damping * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The chart has edges: bounce softly off them instead of leaving the map.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  return burned;
}

/** Refuel the ship when it sits slow beside a station, or scoops past Gale. */
export function refuelTick(ship, world, dt) {
  let refuelled = 0;
  const speed = Math.hypot(ship.vx, ship.vy);
  for (const station of world.stations) {
    const d = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (d <= FUEL.stationRange + station.radius && speed <= FUEL.stationMaxSpeed) {
      const gain = Math.min(FUEL.stationRate * dt, FUEL.max - ship.fuel);
      ship.fuel += gain;
      refuelled += gain;
    }
  }
  for (const planet of world.planets) {
    if (!planet.scoop) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (d <= planet.radius + FUEL.scoopRange) {
      const gain = Math.min(FUEL.scoopRate * dt, FUEL.max - ship.fuel);
      ship.fuel += gain;
      refuelled += gain;
    }
  }
  return refuelled;
}

/**
 * Asteroid impacts: a hit costs hull and bounces the ship away. Returns true on a hit.
 * `onHit` runs once per impact (sound / flash).
 */
export function collideAsteroids(ship, world, onHit) {
  if (ship.invulnerable > 0) return false;
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const min = ship.radius + rock.radius;
    if (dist < min && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      // Push the ship out of the rock and reflect its velocity along the normal.
      ship.x = rock.x + nx * (min + 1);
      ship.y = rock.y + ny * (min + 1);
      const along = ship.vx * nx + ship.vy * ny;
      if (along < 0) {
        ship.vx -= 1.7 * along * nx;
        ship.vy -= 1.7 * along * ny;
      }
      ship.hull = Math.max(0, ship.hull - SHIP.hitDamage);
      ship.invulnerable = SHIP.invulnerable;
      if (onHit) onHit();
      return true;
    }
  }
  return false;
}

/**
 * Steer toward a target point the way the autopilot does: a velocity-matching
 * controller — aim for an approach speed that shrinks as the target nears, thrust
 * along the velocity error when roughly aligned, brake when rushing in too fast.
 * Returns a control object in the same shape stepShip takes.
 */
export function autopilotControl(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const dirX = dist > 0.01 ? dx / dist : 0;
  const dirY = dist > 0.01 ? dy / dist : 0;
  // Desired speed: cruise far out, bleed off to a stop beside the target.
  const desiredSpeed = Math.min(SHIP.maxSpeed, Math.max(0, (dist - 60) * 0.9));
  const dvx = dirX * desiredSpeed - ship.vx;
  const dvy = dirY * desiredSpeed - ship.vy;
  const err = Math.hypot(dvx, dvy);
  if (err < 8) return { turn: 0, thrust: false, brake: false };
  const want = Math.atan2(dvy, dvx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const closing = ship.vx * dirX + ship.vy * dirY;
  const brake = closing > desiredSpeed + 60 && dist < 400;
  return { turn, thrust: Math.abs(diff) < 0.5 && !brake, brake };
}
