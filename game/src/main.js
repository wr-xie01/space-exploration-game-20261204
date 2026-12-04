// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between six screens: title, play, paused, destroyed, stranded
// and complete.
//
// ?seed=N fixes the chart. ?shot=cover|travel|scan|complete (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

import { FUEL, HULL, RANKS, STEP, STRANDED_REACH, STRANDED_SECONDS, WORLD } from './config.js';
import { createWorld, nearestPlanet, nearestStation, planetAt, stepAsteroids } from './world.js';
import { autopilotControl, collideAsteroids, createShip, refuelTick, resetShip, stepShip } from './ship.js';
import { canScan, createSurvey, resetSurvey, startScan, stepScan } from './survey.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_DESTROYED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_STRANDED, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
// ?seed is accepted for parity with the kit's starter, but the chart itself is
// fixed-seed by design (config.js SEED), so shots are repeatable.

const canvas = document.getElementById('game');
const minimap = document.getElementById('minimap');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas, minimap);
const audio = createAudio();

const state = {
  world,
  ship: createShip(),
  survey: createSurvey(),
  cam: { x: 0, y: 0, w: 1280, h: 800 },
  navMarker: null,
  screen: SCREEN_TITLE,
  elapsed: 0,
  /** Log entries, newest last: { t: mission seconds, text }. */
  log: [],
  /** Seconds since the last asteroid hit (drives the red flash). */
  hitFlash: 0,
  /** True while the ship is refuelling this frame (HUD indicator). */
  refuelling: false,
  /** True while scooping fuel near Gale (HUD indicator). */
  scooping: false,
};

function fmtTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function rankFor(seconds) {
  for (const r of RANKS) {
    if (seconds <= r.maxSeconds) return r.rank;
  }
  return 'C';
}

function addLog(text) {
  state.log.push({ t: state.elapsed, text });
  renderLog();
}

function renderLog() {
  const panel = document.getElementById('log-entries');
  const last = state.log.slice(-5).reverse();
  panel.innerHTML = last
    .map((e) => `<div class="log-entry"><span class="log-time">T+${fmtTime(e.t)}</span> ${escapeHtml(e.text)}</div>`)
    .join('') || '<div class="log-empty">No discoveries yet — fly to a planet and scan it.</div>';
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showScreen(name) {
  state.screen = name;
  for (const id of ['screen-title', 'screen-pause', 'screen-destroyed', 'screen-stranded', 'screen-complete']) {
    document.getElementById(id).classList.toggle('show', `screen-${name}` === id);
  }
}

function fillEndScreen(id, lines) {
  const el = document.getElementById(id);
  el.querySelector('.end-lines').innerHTML = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
}

function updateHUD() {
  const ship = state.ship;
  const survey = state.survey;
  const fuelPct = (ship.fuel / FUEL.max) * 100;
  const hullPct = (ship.hull / HULL.max) * 100;
  const fuelBar = document.getElementById('fuel-bar');
  fuelBar.style.width = `${fuelPct}%`;
  fuelBar.classList.toggle('low', fuelPct < 25);
  document.getElementById('fuel-text').textContent = `FUEL ${Math.round(ship.fuel)}%`;
  const hullBar = document.getElementById('hull-bar');
  hullBar.style.width = `${hullPct}%`;
  hullBar.classList.toggle('low', hullPct < 30);
  document.getElementById('hull-text').textContent = `HULL ${Math.round(ship.hull)}%`;
  document.getElementById('data-value').textContent = String(survey.data);
  document.getElementById('surveyed-value').textContent = `${survey.surveyedCount}/8`;
  document.getElementById('timer-value').textContent = fmtTime(state.elapsed);
  const near = nearestPlanet(world, ship.x, ship.y);
  document.getElementById('nearest-value').textContent = near.planet
    ? `${near.planet.name} · ${Math.round(near.distance)} px${near.planet.surveyed ? ' ✓' : ''}`
    : '—';
  const statusEl = document.getElementById('ship-status');
  if (survey.target) {
    statusEl.textContent = `SCANNING ${survey.target.name}… ${Math.round(survey.progress * 100)}%`;
    statusEl.className = 'scanning';
  } else if (state.refuelling) {
    statusEl.textContent = '⛽ REFUELLING';
    statusEl.className = 'refuelling';
  } else if (state.scooping) {
    statusEl.textContent = '⛽ SCOOPING FUEL FROM GALE';
    statusEl.className = 'refuelling';
  } else if (ship.fuel <= 0) {
    statusEl.textContent = '⚠ NO FUEL — DRIFTING';
    statusEl.className = 'danger';
  } else if (ship.fuel < 20) {
    statusEl.textContent = '⚠ LOW FUEL';
    statusEl.className = 'danger';
  } else {
    statusEl.textContent = '';
    statusEl.className = '';
  }
}

function resetRun() {
  world.reset();
  resetShip(state.ship);
  resetSurvey(state.survey);
  state.navMarker = null;
  state.elapsed = 0;
  state.log = [];
  state.hitFlash = 0;
  state.refuelling = false;
  state.scooping = false;
  state.cam.x = state.ship.x - state.cam.w / 2;
  state.cam.y = state.ship.y - state.cam.h / 2;
  renderLog();
}

function launch() {
  resetRun();
  showScreen(SCREEN_PLAY);
  status.textContent = 'Survey all 8 planets. Fly close and press E or click a planet to scan it.';
  audio.unlock();
}

function endRun(screen, lines) {
  fillEndScreen(screen === SCREEN_COMPLETE ? 'screen-complete' : screen === SCREEN_DESTROYED ? 'screen-destroyed' : 'screen-stranded', lines);
  showScreen(screen);
  audio.thrust(false);
}

/** One fixed simulation step. `ctl` is { turn, thrust, brake }. */
function simulate(dt, ctl) {
  const ship = state.ship;
  stepShip(ship, ctl, dt);
  stepAsteroids(world, dt);
  state.elapsed += dt;

  // Refuel / scoop.
  const fuelBefore = ship.fuel;
  state.refuelling = false;
  state.scooping = false;
  const speed = Math.hypot(ship.vx, ship.vy);
  for (const station of world.stations) {
    if (Math.hypot(station.x - ship.x, station.y - ship.y) <= FUEL.stationRange + station.radius && speed <= FUEL.stationMaxSpeed) {
      state.refuelling = true;
    }
  }
  for (const planet of world.planets) {
    if (planet.scoop && Math.hypot(planet.x - ship.x, planet.y - ship.y) <= planet.radius + FUEL.scoopRange) {
      state.scooping = true;
    }
  }
  refuelTick(ship, world, dt);
  if (ship.fuel > fuelBefore) state.refuelling = state.refuelling || state.scooping;

  // Asteroid impacts.
  if (collideAsteroids(ship, world, () => audio.collision())) {
    state.hitFlash = 0.35;
    addLog(`Hull hit! Asteroid impact — hull ${Math.round(ship.hull)}%.`);
    if (ship.hull <= 0) {
      endRun(SCREEN_DESTROYED, [
        `Ship destroyed by an asteroid.`,
        `Planets surveyed: ${state.survey.surveyedCount}/8 · Data: ${state.survey.data}`,
        `Mission time: ${fmtTime(state.elapsed)}`,
      ]);
      status.textContent = 'Ship destroyed. Press Enter to fly again.';
      return;
    }
  }
  if (state.hitFlash > 0) state.hitFlash -= dt;

  // Scanning.
  const done = stepScan(state.survey, ship, dt);
  if (done) {
    addLog(`Surveyed ${done.name}: ${done.kind}, +${done.value} data`);
    audio.discovery();
    if (state.survey.surveyedCount >= 8) {
      audio.complete();
      endRun(SCREEN_COMPLETE, [
        `MISSION COMPLETE — 8/8 SURVEYED`,
        `Total data: ${state.survey.data}`,
        `Mission time: ${fmtTime(state.elapsed)} · Fuel left: ${Math.round(ship.fuel)}%`,
        `Rank: ${rankFor(state.elapsed)}`,
      ]);
      status.textContent = `Mission complete. Rank ${rankFor(state.elapsed)}. Press Enter to fly again.`;
      return;
    }
  }

  // Stranded: no fuel, and no station close enough to drift into, for 30 seconds.
  if (ship.fuel <= 0) {
    const near = nearestStation(world, ship.x, ship.y);
    if (near.distance > STRANDED_REACH) {
      ship.strandedTime += dt;
      if (ship.strandedTime >= STRANDED_SECONDS) {
        endRun(SCREEN_STRANDED, [
          `Stranded — out of fuel, no station in reach.`,
          `Planets surveyed: ${state.survey.surveyedCount}/8 · Data: ${state.survey.data}`,
          `Mission time: ${fmtTime(state.elapsed)}`,
        ]);
        status.textContent = 'Stranded. Press Enter to fly again.';
        return;
      }
    } else {
      ship.strandedTime = 0;
    }
  } else {
    ship.strandedTime = 0;
  }

  // Low-fuel alarm.
  if (ship.fuel < 20 && ship.fuel > 0) audio.lowFuel(performance.now());

  // Camera: follow the ship with velocity look-ahead, clamped to the chart.
  const targetX = ship.x + ship.vx * 0.35 - state.cam.w / 2;
  const targetY = ship.y + ship.vy * 0.35 - state.cam.h / 2;
  const k = 1 - Math.exp(-6 * dt);
  state.cam.x += (targetX - state.cam.x) * k;
  state.cam.y += (targetY - state.cam.y) * k;
  state.cam.x = Math.max(0, Math.min(WORLD.width - state.cam.w, state.cam.x));
  state.cam.y = Math.max(0, Math.min(WORLD.height - state.cam.h, state.cam.y));
  audio.thrust(ship.thrusting && state.screen === SCREEN_PLAY);
}

// ---- the API the shot stager uses (same state, same helpers, no shortcuts) ----
const api = {
  state,
  reset() {
    resetRun();
  },
  launch() {
    resetRun();
    showScreen(SCREEN_PLAY);
  },
  markSurveyed(id, missionSeconds) {
    const planet = world.planets.find((p) => p.id === id);
    if (!planet || planet.surveyed) return;
    planet.surveyed = true;
    state.survey.surveyedCount += 1;
    state.survey.data += planet.value;
    const saved = state.elapsed;
    state.elapsed = missionSeconds;
    addLog(`Surveyed ${planet.name}: ${planet.kind}, +${planet.value} data`);
    state.elapsed = saved;
  },
  setShip(props) {
    Object.assign(state.ship, props);
  },
  setCamera(x, y) {
    state.cam.x = Math.max(0, Math.min(WORLD.width - state.cam.w, x));
    state.cam.y = Math.max(0, Math.min(WORLD.height - state.cam.h, y));
  },
  stepKinematics(ctl, dt) {
    stepShip(state.ship, ctl, dt);
    stepAsteroids(world, dt);
  },
};

function runShot(name) {
  renderer.resize();
  const screen = stageShot(name, api);
  showScreen(screen);
  if (screen === SCREEN_COMPLETE) {
    fillEndScreen('screen-complete', [
      `MISSION COMPLETE — 8/8 SURVEYED`,
      `Total data: ${state.survey.data}`,
      `Mission time: ${fmtTime(state.elapsed)} · Fuel left: ${Math.round(state.ship.fuel)}%`,
      `Rank: ${rankFor(state.elapsed)}`,
    ]);
  }
  updateHUD();
  let painted = 0;
  function paint() {
    renderer.draw(state, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (state.screen === SCREEN_TITLE || state.screen === SCREEN_DESTROYED || state.screen === SCREEN_STRANDED || state.screen === SCREEN_COMPLETE) {
        launch();
        return;
      }
      if (state.screen === SCREEN_PAUSED) {
        showScreen(SCREEN_PLAY);
        announce('Playing.');
        return;
      }
    }
    if (actions & ACTION_RESTART) {
      launch();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (state.screen === SCREEN_PLAY) {
        showScreen(SCREEN_PAUSED);
        audio.thrust(false);
        announce('Paused.');
      } else if (state.screen === SCREEN_PAUSED) {
        showScreen(SCREEN_PLAY);
        announce('Playing.');
      }
    }
    if (actions & ACTION_SCAN && state.screen === SCREEN_PLAY) {
      const near = nearestPlanet(world, state.ship.x, state.ship.y);
      if (near.planet && canScan(state.ship, near.planet)) {
        if (startScan(state.survey, state.ship, near.planet)) audio.scanPing();
      }
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click || state.screen !== SCREEN_PLAY) return;
    audio.unlock();
    const wx = click.x + state.cam.x;
    const wy = click.y + state.cam.y;
    const planet = planetAt(world, wx, wy);
    if (planet) {
      if (canScan(state.ship, planet)) {
        if (startScan(state.survey, state.ship, planet)) audio.scanPing();
        state.navMarker = null;
        return;
      }
      state.navMarker = { x: planet.x, y: planet.y };
      return;
    }
    state.navMarker = { x: wx, y: wy };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (state.screen === SCREEN_TITLE) {
      // A living backdrop: the camera drifts slowly around Meridian Station.
      const t = now / 1000;
      state.cam.x = Math.max(0, Math.min(WORLD.width - state.cam.w, 1800 + Math.cos(t * 0.05) * 500 - state.cam.w / 2));
      state.cam.y = Math.max(0, Math.min(WORLD.height - state.cam.h, 1200 + Math.sin(t * 0.04) * 350 - state.cam.h / 2));
      stepAsteroids(world, STEP);
      while (accumulator >= STEP) accumulator -= STEP;
    } else if (state.screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        let ctl = input.control();
        // Headless autopilot (used by the play test): steer at a planet and scan it.
        const targetId = window.__autopilot;
        if (typeof targetId === 'string') {
          const target = world.planets.find((p) => p.id === targetId);
          if (target) {
            ctl = autopilotControl(state.ship, target.x, target.y);
            if (!state.survey.target && canScan(state.ship, target)) startScan(state.survey, state.ship, target);
          }
        }
        simulate(STEP, ctl);
        accumulator -= STEP;
        if (state.screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
      audio.thrust(false);
    }
    updateHUD();
    renderer.draw(state, now);
    if (state.hitFlash > 0) {
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = `rgba(255, 40, 40, ${Math.min(0.25, state.hitFlash)})`;
      ctx.fillRect(0, 0, state.cam.w, state.cam.h);
    }
  }

  window.addEventListener('resize', () => {
    renderer.resize();
    state.cam.w = canvas.clientWidth;
    state.cam.h = canvas.clientHeight;
  });
  renderer.resize();
  state.cam.w = canvas.clientWidth;
  state.cam.h = canvas.clientHeight;
  state.cam.x = Math.max(0, Math.min(WORLD.width - state.cam.w, state.ship.x - state.cam.w / 2));
  state.cam.y = Math.max(0, Math.min(WORLD.height - state.cam.h, state.ship.y - state.cam.h / 2));
  renderLog();
  updateHUD();
  announce('Starlight Survey. Press Enter to launch.');
  requestAnimationFrame(frame);
}

// Test hooks: the play test drives and reads the game through these.
window.__game = {
  state,
  launch,
  reset: resetRun,
  fmtTime,
};

if (shot) runShot(shot);
else runGame();
