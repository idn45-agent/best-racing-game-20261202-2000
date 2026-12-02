// Staged screenshot scenes. Each one runs the real race simulation forward with
// a deterministic autopilot and stops at a chosen racing moment, so every
// screenshot is an honest frame of the game itself, never a mock-up.

import { FIXED_STEP } from './config.js';
import { computeRacePositions, createRace, playerCar, showBanner, stepRace } from './raceState.js';
import { computeAiInput } from './aiDrivers.js';
import { sampleTrackAtDistance, wrapAngle } from './trackGeometry.js';

export function stageScreenshotScene(sceneName, seed = 1) {
  if (sceneName === 'start') return stageStartScene(seed);
  if (sceneName === 'dunes') return stageDunesDriftScene(seed);
  if (sceneName === 'results') return stageResultsScene(seed);
  return stageCoverScene(seed);
}

export function stageCoverScene(seed) {
  const race = createRace('harbor', 'kestrel', seed);
  runCountdown(race);
  let best = null;
  let bestScore = -Infinity;
  for (let step = 0; step < 60 * 240; step++) {
    stepRace(race, FIXED_STEP, null, { autopilotPlayer: true });
    const player = playerCar(race);
    if (player.lap !== 2) continue;
    // Score the frame: just past the finish line, fast, with rivals close behind.
    const pastLine = player.trackS;
    if (pastLine > 240) break;
    if (pastLine < 18 || player.speed < 300) continue;
    const nearby = race.cars.filter((c) => !c.isPlayer && Math.hypot(c.x - player.x, c.y - player.y) < 280).length;
    const score = nearby * 60 + player.speed * 0.4 - Math.abs(pastLine - 70) * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = snapshotRace(race);
    }
  }
  const staged = best ?? race;
  showBanner(staged, 'LAP 2/3', 30);
  staged.bannerUntil = staged.raceTime + 30;
  return { race: staged, screen: 'race' };
}

export function stageStartScene(seed) {
  const race = createRace('harbor', 'kestrel', seed);
  runCountdown(race);
  for (let step = 0; step < 58; step++) {
    stepRace(race, FIXED_STEP, null, { autopilotPlayer: true });
  }
  showBanner(race, 'GO!', 30);
  race.bannerUntil = race.raceTime + 30;
  return { race, screen: 'race' };
}

export function stageDunesDriftScene(seed) {
  const race = createRace('dunes', 'minnow', seed);
  runCountdown(race);
  let best = null;
  let bestScore = -Infinity;
  let fallback = null;
  let fallbackScore = -Infinity;
  for (let step = 0; step < 60 * 180 && race.phase === 'racing'; step++) {
    stepRace(race, FIXED_STEP, driftAutopilotInput(race));
    const player = playerCar(race);
    if (race.raceTime < 5) continue;
    computeRacePositions(race);
    if (player.trackS < 320 || player.trackS > race.track.length - 320) continue;
    const nearby = race.cars.filter((c) => !c.isPlayer && Math.hypot(c.x - player.x, c.y - player.y) < 340).length;
    const inCorner = Math.abs(player.trackCurvature) > 0.0022 ? 60 : 0;
    const readableSlip = player.slipAngle >= 0.26 && player.slipAngle <= 0.65;
    const smokeAlive = race.particles.filter((p) => p.kind === 'smoke').length;
    const skidsNear = race.skidMarks.filter((m) => Math.hypot(m.x - player.x, m.y - player.y) < 150).length;
    const nearestRival = Math.min(...race.cars.filter((c) => !c.isPlayer).map((c) => Math.hypot(c.x - player.x, c.y - player.y)));
    const score = player.slipAngle * 1000 + nearby * 55 + player.speed * 0.45 + inCorner
      + Math.min(90, race.skidMarks.length * 0.2) + Math.min(60, smokeAlive * 2) + skidsNear * 3
      + (8 - (player.racePosition ?? 8)) * 25;
    if (readableSlip && player.speed > 235 && race.skidMarks.length >= 20 && smokeAlive >= 6 && skidsNear >= 5 && nearestRival > 30 && score > bestScore) {
      bestScore = score;
      best = snapshotRace(race);
      if (bestScore > 640 && nearby >= 2) break;
    } else if (readableSlip && player.speed > 220 && smokeAlive >= 4 && score > fallbackScore) {
      fallbackScore = score;
      fallback = snapshotRace(race);
    }
  }
  return { race: best ?? fallback ?? race, screen: 'race' };
}

// Autopilot variant that deliberately drifts corners the way a player showing
// off would: handbrake held, nose pointed past the corner tangent, throttle on.
function driftAutopilotInput(race) {
  const player = playerCar(race);
  const base = computeAiInput(player, race);
  if (player.speed <= 180) return base;
  const apex = apexAhead(race.track, player.trackS, 320);
  if (apex.strength <= 0.0024) return base;
  const desiredHeading = apex.angle + Math.sign(apex.curvature) * 0.38;
  const headingError = wrapAngle(desiredHeading - player.heading);
  return {
    throttle: 0.85,
    brake: 0,
    steer: Math.max(-1, Math.min(1, headingError * 3.0)),
    handbrake: true,
  };
}

function apexAhead(track, fromS, reach) {
  let strength = 0;
  let curvature = 0;
  let angle = 0;
  for (let i = 1; i <= 24; i++) {
    const sample = sampleTrackAtDistance(track, fromS + (reach * i) / 24);
    if (Math.abs(sample.curvature) > strength) {
      strength = Math.abs(sample.curvature);
      curvature = sample.curvature;
      angle = sample.angle;
    }
  }
  return { strength, curvature, angle };
}

export function stageResultsScene(seed) {
  const race = createRace('harbor', 'kestrel', seed);
  runCountdown(race);
  for (let step = 0; step < 60 * 600 && race.phase !== 'finished'; step++) {
    stepRace(race, FIXED_STEP, null, { autopilotPlayer: true });
  }
  return { race, screen: 'results' };
}

function runCountdown(race) {
  for (let step = 0; step < 60 * 6 && race.phase === 'countdown'; step++) {
    stepRace(race, FIXED_STEP, null, { autopilotPlayer: true });
  }
}

// Deep-copies the mutable race fields so a chosen frame can be held while the
// search continues past it.
function snapshotRace(race) {
  return {
    ...race,
    cars: race.cars.map((car) => ({ ...car })),
    skidMarks: [...race.skidMarks],
    particles: race.particles.map((p) => ({ ...p })),
    events: [],
  };
}
