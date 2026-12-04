// Painting: the canvas shows the chart through the camera, and the minimap shows the
// whole chart at a glance. DOM owns the HUD, log and screens; this file only draws.

import { PALETTE, SCAN, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'pause';
export const SCREEN_DESTROYED = 'destroyed';
export const SCREEN_STRANDED = 'stranded';
export const SCREEN_COMPLETE = 'complete';

export function createRenderer(canvas, minimap) {
  const ctx = canvas.getContext('2d');
  const mini = minimap.getContext('2d');
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
  }

  function drawBackground(cam, world) {
    const bg = world.background;
    ctx.drawImage(
      bg.canvas,
      cam.x * bg.scale, cam.y * bg.scale, cam.w * bg.scale, cam.h * bg.scale,
      0, 0, cam.w, cam.h,
    );
  }

  function drawPlanet(p, cam, now, scanning) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    if (x < -p.radius - 90 || x > cam.w + p.radius + 90 || y < -p.radius - 90 || y > cam.h + p.radius + 90) return;
    // Rings first, behind the disc.
    if (p.rings) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.45);
      ctx.strokeStyle = p.surveyed ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.95, p.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Sphere with a lit side.
    const g = ctx.createRadialGradient(x - p.radius * 0.35, y - p.radius * 0.4, p.radius * 0.1, x, y, p.radius);
    g.addColorStop(0, lighten(p.colour, 0.55));
    g.addColorStop(0.55, p.colour);
    g.addColorStop(1, darken(p.colour, 0.45));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    // Unsurveyed planets pulse a soft ring, so the eye finds what is left to do.
    if (!p.surveyed) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 450);
      ctx.strokeStyle = `rgba(127, 255, 176, ${0.25 + 0.35 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, p.radius + 8 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Label + value — hidden while this planet is being scanned, because the scan
    // ring and its own "SCANNING …" text already name it (and the ring would cross it).
    if (scanning !== p) {
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(234, 244, 255, 0.92)';
      ctx.fillText(p.name, x, y + p.radius + 18);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = p.surveyed ? '#7dffb0' : 'rgba(157, 180, 204, 0.9)';
      ctx.fillText(p.surveyed ? `✓ surveyed · +${p.value}` : `${p.kind} · ${p.value} data`, x, y + p.radius + 33);
    }
  }

  function drawStation(s, cam, shipNear) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -80 || x > cam.w + 80 || y < -80 || y > cam.h + 80) return;
    if (shipNear) {
      ctx.strokeStyle = 'rgba(87, 217, 119, 0.5)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 90 + s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#1b2c44';
    ctx.strokeStyle = s.colour;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, s.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Docking arms.
    ctx.beginPath();
    ctx.moveTo(x - s.radius - 12, y);
    ctx.lineTo(x + s.radius + 12, y);
    ctx.moveTo(x, y - s.radius - 12);
    ctx.lineTo(x, y + s.radius + 12);
    ctx.stroke();
    ctx.fillStyle = s.colour;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(234, 244, 255, 0.92)';
    ctx.fillText(s.name, x, y + s.radius + 18);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(157, 180, 204, 0.9)';
    ctx.fillText('refuel dock', x, y + s.radius + 33);
  }

  function drawAsteroid(rock, cam) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -40 || x > cam.w + 40 || y < -40 || y > cam.h + 40) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = `rgb(${Math.round(78 * rock.shade)}, ${Math.round(72 * rock.shade)}, ${Math.round(66 * rock.shade)})`;
    ctx.beginPath();
    const points = 7;
    for (let i = 0; i < points; i += 1) {
      const a = (i / points) * Math.PI * 2;
      const r = rock.radius * (0.82 + 0.18 * Math.sin(i * 2.7 + rock.radius));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // A darker crater pit, so the rock reads as a rock and not a flat shard.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, rock.radius * 0.15, rock.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ship, cam, now) {
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    if (ship.invulnerable > 0 && Math.floor(now / 90) % 2 === 0) return; // blink while invulnerable
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Engine flame when thrusting: a flickering triangle behind the dart.
    if (ship.thrusting) {
      const flick = 16 + Math.random() * 10;
      const fg = ctx.createLinearGradient(-14, 0, -14 - flick - 12, 0);
      fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      fg.addColorStop(0.5, 'rgba(255, 150, 60, 0.8)');
      fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(-14 - flick - 10, 0);
      ctx.lineTo(-13, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Dart silhouette: nose, swept wings, tail fins, cockpit.
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = '#8fb8dd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-13, -8);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-13, 8);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawScanRing(state, cam, now) {
    const survey = state.survey;
    if (!survey.target) return;
    const p = survey.target;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const r = p.radius + 16;
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, SCAN.range + p.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + survey.progress * Math.PI * 2);
    ctx.stroke();
    // Sweeping tick.
    const a = -Math.PI / 2 + survey.progress * Math.PI * 2;
    ctx.fillStyle = PALETTE.scanRing;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.scanRing;
    ctx.fillText(`SCANNING ${p.name}… ${Math.round(survey.progress * 100)}%`, x, y - r - 10);
  }

  function drawNavMarker(state, cam) {
    const marker = state.navMarker;
    if (!marker) return;
    const mx = marker.x - cam.x;
    const my = marker.y - cam.y;
    ctx.strokeStyle = PALETTE.marker;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx - 8, my);
    ctx.lineTo(mx, my - 8);
    ctx.lineTo(mx + 8, my);
    ctx.lineTo(mx, my + 8);
    ctx.closePath();
    ctx.stroke();
    const sx = state.ship.x - cam.x;
    const sy = state.ship.y - cam.y;
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawMinimap(state) {
    const w = minimap.width;
    const h = minimap.height;
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    mini.fillStyle = 'rgba(4, 8, 18, 0.9)';
    mini.fillRect(0, 0, w, h);
    mini.strokeStyle = 'rgba(127, 212, 255, 0.25)';
    mini.strokeRect(0.5, 0.5, w - 1, h - 1);
    const now = performance.now();
    for (const p of state.world.planets) {
      const pulse = p.surveyed ? 1 : 0.6 + 0.4 * Math.sin(now / 400);
      mini.globalAlpha = pulse;
      mini.fillStyle = p.colour;
      mini.beginPath();
      mini.arc(p.x * sx, p.y * sy, p.surveyed ? 3 : 4.5, 0, Math.PI * 2);
      mini.fill();
    }
    mini.globalAlpha = 1;
    for (const s of state.world.stations) {
      mini.fillStyle = '#7fd4ff';
      mini.fillRect(s.x * sx - 3, s.y * sy - 3, 6, 6);
    }
    // Ship arrow.
    const ship = state.ship;
    mini.save();
    mini.translate(ship.x * sx, ship.y * sy);
    mini.rotate(ship.angle);
    mini.fillStyle = '#ffffff';
    mini.beginPath();
    mini.moveTo(6, 0);
    mini.lineTo(-4, -4);
    mini.lineTo(-4, 4);
    mini.closePath();
    mini.fill();
    mini.restore();
    // Viewport rectangle.
    const cam = state.cam;
    mini.strokeStyle = 'rgba(234, 244, 255, 0.6)';
    mini.lineWidth = 1;
    mini.strokeRect(cam.x * sx, cam.y * sy, cam.w * sx, cam.h * sy);
  }

  return {
    resize,
    draw(state, now) {
      const cam = state.cam;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cam.w, cam.h);
      ctx.fillStyle = PALETTE.space;
      ctx.fillRect(0, 0, cam.w, cam.h);
      drawBackground(cam, state.world);
      const shipNearStation = state.world.stations.some(
        (s) => Math.hypot(s.x - state.ship.x, s.y - state.ship.y) <= 90 + s.radius + 40,
      );
      for (const s of state.world.stations) drawStation(s, cam, shipNearStation);
      for (const p of state.world.planets) drawPlanet(p, cam, now, state.survey.target);
      for (const rock of state.world.asteroids) drawAsteroid(rock, cam);
      drawNavMarker(state, cam);
      drawShip(state.ship, cam, now);
      drawScanRing(state, cam, now);
      drawMinimap(state);
    },
  };
}

/** Lighten a #rrggbb colour toward white by `amount` (0..1). */
function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + (255 - ((n >> 16) & 255)) * amount);
  const g = Math.min(255, ((n >> 8) & 255) + (255 - ((n >> 8) & 255)) * amount);
  const b = Math.min(255, (n & 255) + (255 - (n & 255)) * amount);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

/** Darken a #rrggbb colour toward black by `amount` (0..1). */
function darken(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) * (1 - amount);
  const g = ((n >> 8) & 255) * (1 - amount);
  const b = (n & 255) * (1 - amount);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}
