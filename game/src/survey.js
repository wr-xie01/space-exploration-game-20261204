// Surveying: fly within scan range of an unsurveyed planet and hold the scan. A scan
// takes SCAN.duration seconds; drifting out of range cancels it. A finished scan logs
// the discovery and banks the planet's data value.

import { SCAN } from './config.js';

export function createSurvey() {
  return {
    /** The planet being scanned, or null. */
    target: null,
    /** 0..1 progress of the current scan. */
    progress: 0,
    surveyedCount: 0,
    data: 0,
  };
}

export function resetSurvey(survey) {
  survey.target = null;
  survey.progress = 0;
  survey.surveyedCount = 0;
  survey.data = 0;
}

/** Can this planet be scanned from the ship's position right now? */
export function canScan(ship, planet) {
  if (!planet || planet.surveyed) return false;
  return Math.hypot(planet.x - ship.x, planet.y - ship.y) <= SCAN.range + planet.radius;
}

/**
 * Begin a scan. Returns false when it cannot start (already surveyed, out of range,
 * or not enough fuel for the scan cost).
 */
export function startScan(survey, ship, planet) {
  if (!canScan(ship, planet)) return false;
  if (ship.fuel < SCAN.cost) return false;
  survey.target = planet;
  survey.progress = 0;
  ship.fuel = Math.max(0, ship.fuel - SCAN.cost);
  return true;
}

/**
 * Advance an in-progress scan one fixed step. Returns the planet when a scan
 * completes this step (the caller logs it), or null. Cancels the scan when the
 * ship drifts out of range.
 */
export function stepScan(survey, ship, dt) {
  if (!survey.target) return null;
  const planet = survey.target;
  if (!canScan(ship, planet)) {
    survey.target = null;
    survey.progress = 0;
    return null;
  }
  survey.progress += dt / SCAN.duration;
  if (survey.progress >= 1) {
    survey.target = null;
    survey.progress = 0;
    planet.surveyed = true;
    survey.surveyedCount += 1;
    survey.data += planet.value;
    return planet;
  }
  return null;
}
