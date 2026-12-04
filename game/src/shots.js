// The screenshot scenes behind ?shot=cover|travel|scan|complete. Each one stages a real
// game state (never a mock render): planets are surveyed for real, the ship is placed
// with real velocity, and where a shot needs motion an autopilot burst steers it with
// the same steering the play test uses, so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { autopilotControl } from './ship.js';

const VIEW_W = 1280;
const VIEW_H = 800;

/** Run `seconds` of autopilot flight toward a point, flame on, no scans or collisions. */
function autopilotBurst(api, tx, ty, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const ctl = autopilotControl(api.state.ship, tx, ty);
    api.stepKinematics(ctl, STEP);
  }
}

function planet(api, id) {
  return api.state.world.planets.find((p) => p.id === id);
}

/**
 * Set `api`'s game to the named scene and return the screen to show over it.
 * Any other name stages the cover.
 */
export function stageShot(name, api) {
  const state = api.state;
  if (name === 'travel') {
    api.reset();
    api.launch();
    api.markSurveyed('rust', 96);
    const ember = planet(api, 'ember');
    api.setShip({ x: 1250, y: 850, vx: 0, vy: 0, angle: Math.atan2(ember.y - 850, ember.x - 1250), fuel: 66 });
    api.setCamera(430, 460);
    autopilotBurst(api, ember.x, ember.y, 0.6);
    state.ship.thrusting = true;
    state.elapsed = 96;
    return 'play';
  }
  if (name === 'scan') {
    api.reset();
    api.launch();
    api.markSurveyed('ember', 74);
    api.markSurveyed('rust', 151);
    api.markSurveyed('verdant', 238);
    const tidepool = planet(api, 'tidepool');
    api.setShip({ x: 2750, y: 680, vx: 0, vy: 0, angle: Math.atan2(tidepool.y - 680, tidepool.x - 2750), fuel: 55 });
    api.setCamera(2750 - VIEW_W / 2, 680 - VIEW_H / 2);
    state.survey.target = tidepool;
    state.survey.progress = 0.55;
    state.elapsed = 245;
    return 'play';
  }
  if (name === 'complete') {
    api.reset();
    api.launch();
    const order = ['ember', 'rust', 'verdant', 'gale', 'hollow', 'tidepool', 'frostbite', 'aurora'];
    const times = [74, 151, 238, 305, 372, 431, 478, 512];
    order.forEach((id, i) => api.markSurveyed(id, times[i]));
    state.elapsed = 512;
    state.ship.fuel = 41;
    api.setShip({ x: 1870, y: 1240, vx: 0, vy: 0, angle: -Math.PI / 2 });
    api.setCamera(1870 - VIEW_W / 2, 1240 - VIEW_H / 2);
    state.screen = 'complete';
    return 'complete';
  }
  // Cover: ship flying near Aurora, ringed Gale and Ember in frame, one discovery logged.
  // Aurora and Gale sit 800 px apart vertically, so no 800-tall frame holds both whole:
  // Aurora is framed nearly whole at bottom-left, Gale's ringed cap at the top-right corner.
  api.reset();
  api.launch();
  api.markSurveyed('tidepool', 84);
  const aurora = planet(api, 'aurora');
  api.setShip({ x: 760, y: 930, vx: 0, vy: 0, angle: Math.atan2(aurora.y - 930, aurora.x - 760), fuel: 78 });
  api.setCamera(320, 340);
  autopilotBurst(api, aurora.x, aurora.y, 0.6);
  state.ship.thrusting = true;
  state.elapsed = 84;
  return 'play';
}
