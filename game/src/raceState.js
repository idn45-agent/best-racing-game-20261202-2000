// Race state machine: grid placement, countdown lights, lap timing, positions,
// car-to-car contact and the finish. Progress is measured along the spline so
// cutting across the infield can never fake a lap. Pure logic, no DOM.

import { COUNTDOWN_SECONDS, FIELD_SIZE, PLAYER_LIVERY, RIVAL_ROSTER, TOTAL_LAPS, findCarById } from './config.js';
import { createSeededRandom } from './seededRandom.js';
import { findTrackDefinition } from './trackDefinitions.js';
import { buildTrackGeometry, locateCarOnTrack, sampleTrackAtDistance, wrapDistance } from './trackGeometry.js';
import { createCarState, updateCarPhysics } from './carPhysics.js';
import { computeAiInput } from './aiDrivers.js';

export function createRace(trackId, playerCarId, seed = 1) {
  const definition = findTrackDefinition(trackId);
  const track = buildTrackGeometry(definition);
  const rng = createSeededRandom(seed * 7919 + 13);
  const cars = [];
  const gridOrder = buildGridOrder(playerCarId, rng);
  gridOrder.forEach((entry, slot) => {
    const placement = gridPlacement(track, slot);
    const car = createCarState({
      id: entry.id,
      name: entry.name,
      isPlayer: entry.isPlayer,
      carType: findCarById(entry.carId),
      color: entry.color,
      accent: entry.accent,
      skill: entry.skill,
      x: placement.x, y: placement.y,
      heading: placement.angle,
      sampleIndex: placement.index,
      aiSeedOffset: entry.isPlayer ? 0 : rng.range(-9, 9),
      gridSlot: slot,
    });
    locateCarOnTrack(track, car);
    car.lastS = car.trackS;
    car.totalProgress = -wrapDistance(track, track.length - car.trackS) ;
    cars.push(car);
  });
  return {
    trackId, track, cars, seed,
    phase: 'countdown',
    countdown: COUNTDOWN_SECONDS,
    raceTime: 0,
    banner: null,
    bannerUntil: 0,
    finishCounter: 0,
    skidMarks: [],
    particles: [],
    events: [],
  };
}

export function stepRace(race, dt, playerInput, options = {}) {
  race.events.length = 0;
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    for (const car of race.cars) car.revShake = 0.6 + 0.4 * Math.sin(race.countdown * 31 + car.gridSlot);
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.events.push('go');
      showBanner(race, 'GO!', 1.1);
    }
    return race;
  }
  if (race.phase !== 'racing') return race;
  race.raceTime += dt;
  const player = race.cars.find((c) => c.isPlayer);
  for (const car of race.cars) {
    if (car.finished && !car.isPlayer) {
      updateCarPhysics(car, computeAiInput(car, race), race.track, dt);
      continue;
    }
    const input = car.isPlayer
      ? (options.autopilotPlayer ? computeAiInput(car, race, options) : playerInput)
      : computeAiInput(car, race);
    updateCarPhysics(car, input, race.track, dt);
    recordSkidMark(race, car);
    if (car.drifting && race.particles.length < 900) spawnDriftSmoke(race, car);
    if (car.scraping && race.particles.length < 900) spawnScrapeSparks(race, car);
  }
  resolveCarCollisions(race.cars);
  for (const car of race.cars) updateLapProgress(race, car);
  updateParticles(race, dt);
  if (player.finished) {
    race.phase = 'finished';
    race.events.push('playerFinished');
  }
  return race;
}

export function computeRacePositions(race) {
  const ranked = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  ranked.forEach((car, i) => { car.racePosition = i + 1; });
  return ranked;
}

export function playerCar(race) {
  return race.cars.find((c) => c.isPlayer);
}

export function showBanner(race, text, seconds) {
  race.banner = text;
  race.bannerUntil = race.raceTime + seconds;
}

function buildGridOrder(playerCarId, rng) {
  const entries = RIVAL_ROSTER.map((rival, i) => ({
    id: `rival-${i}`, name: rival.name, isPlayer: false,
    carId: rival.carId, color: rival.color, accent: rival.accent, skill: rival.skill,
  }));
  entries.push({
    id: 'player', name: PLAYER_LIVERY.name, isPlayer: true,
    carId: playerCarId, color: PLAYER_LIVERY.color, accent: PLAYER_LIVERY.accent, skill: 1,
  });
  // Player starts mid-grid so the opening corners are a fight, not a parade.
  entries.sort((a, b) => (a.isPlayer ? 3.5 : rng.next() * 7) - (b.isPlayer ? 3.5 : rng.next() * 7));
  return entries.slice(0, FIELD_SIZE);
}

function gridPlacement(track, slot) {
  const row = Math.floor(slot / 2);
  const column = slot % 2 === 0 ? -20 : 20;
  const back = 46 + row * 44;
  const sample = sampleTrackAtDistance(track, track.length - back);
  const nx = -Math.sin(sample.angle);
  const ny = Math.cos(sample.angle);
  return { x: sample.x + nx * column, y: sample.y + ny * column, angle: sample.angle, index: sample.index };
}

function updateLapProgress(race, car) {
  const track = race.track;
  const previousS = car.lastS;
  const nowS = car.trackS;
  let delta = nowS - previousS;
  if (delta < -track.length / 2) delta += track.length;
  if (delta > track.length / 2) delta -= track.length;
  // Progress only counts forward travel along the spline, in plausible steps.
  if (delta > -30 && delta < 60) car.totalProgress += delta;
  car.lastS = nowS;
  const crossedLine = previousS > track.length * 0.75 && nowS < track.length * 0.25 && car.totalProgress > 0;
  if (crossedLine && !car.crossedStart) {
    // The grid sits behind the line: the first crossing starts lap 1, it does not end it.
    car.crossedStart = true;
    car.lapStartedAt = race.raceTime;
    return;
  }
  if (crossedLine && !car.finished) {
    const lapTime = race.raceTime - car.lapStartedAt;
    if (car.lap >= 1 && lapTime > 5) {
      car.lastLapTime = lapTime;
      if (car.bestLapTime === null || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
    }
    car.lapStartedAt = race.raceTime;
    car.lap += 1;
    if (car.isPlayer) {
      if (car.lap === TOTAL_LAPS) showBanner(race, 'FINAL LAP', 2.2);
      else if (car.lap <= TOTAL_LAPS) showBanner(race, `LAP ${car.lap}/${TOTAL_LAPS}`, 2.2);
      race.events.push('playerLap');
    }
    if (car.lap > TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = race.raceTime;
      race.finishCounter += 1;
      car.finishOrder = race.finishCounter;
      if (car.isPlayer) race.events.push('playerFinished');
    }
  }
}

function resolveCarCollisions(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = (a.carType.length + b.carType.length) * 0.42;
      if (dist >= minDist || dist < 0.01) continue;
      const push = (minDist - dist) / 2;
      const ux = dx / dist;
      const uy = dy / dist;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const closing = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (closing < 0) {
        a.vx += ux * closing * 0.4; a.vy += uy * closing * 0.4;
        b.vx -= ux * closing * 0.4; b.vy -= uy * closing * 0.4;
      }
    }
  }
}

function recordSkidMark(race, car) {
  if (!car.drifting || race.skidMarks.length > 6000) return;
  race.skidMarks.push({ x: car.x, y: car.y, angle: car.heading, life: 1 });
}

function spawnDriftSmoke(race, car) {
  race.particles.push({
    kind: 'smoke', x: car.x - Math.cos(car.heading) * 10, y: car.y - Math.sin(car.heading) * 10,
    vx: -car.vx * 0.12, vy: -car.vy * 0.12, life: 0.9, maxLife: 0.9, size: 7,
  });
}

function spawnScrapeSparks(race, car) {
  for (let i = 0; i < 3; i++) {
    race.particles.push({
      kind: 'spark', x: car.x, y: car.y,
      vx: (Math.sin(car.x * 12.9 + i * 2.4) * 90), vy: (Math.cos(car.y * 7.7 + i) * 90),
      life: 0.35, maxLife: 0.35, size: 2,
    });
  }
}

function updateParticles(race, dt) {
  for (const p of race.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.kind === 'smoke') p.size += dt * 14;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}
