// Circuit geometry: turns spline control points into sampled centreline data
// (position, tangent, curvature, arc length, racing-line offset) that physics,
// AI drivers, race positions and the minimap all share. Pure maths, no DOM.

import { TRACK_HALF_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 64;

export function buildTrackGeometry(definition) {
  const points = definition.controlPoints;
  const raw = [];
  for (let i = 0; i < points.length; i++) {
    const p0 = points[(i - 1 + points.length) % points.length];
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const p3 = points[(i + 2) % points.length];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      raw.push(catmullRomPoint(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
    }
  }
  const samples = raw.map(([x, y]) => ({ x, y, angle: 0, curvature: 0, s: 0, racingOffset: 0 }));
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const turn = wrapAngle(next.angle - prev.angle);
    const span = Math.max(1, distanceAlong(samples, i - 1, i + 1));
    samples[i].curvature = turn / span;
  }
  smoothCurvature(samples, 9);
  computeRacingLineOffsets(samples);
  return { definition, samples, length, halfWidth: TRACK_HALF_WIDTH };
}

export function sampleTrackAtDistance(track, distance) {
  const wrapped = wrapDistance(track, distance);
  const samples = track.samples;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (samples[mid].s <= wrapped) lo = mid;
    else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const segLen = Math.max(0.001, wrapDistance(track, b.s - a.s) || track.length / samples.length);
  const t = Math.min(1, Math.max(0, (wrapped - a.s) / segLen));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle + wrapAngle(b.angle - a.angle) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
    racingOffset: a.racingOffset + (b.racingOffset - a.racingOffset) * t,
    s: wrapped,
    index: lo,
  };
}

export function locateCarOnTrack(track, car) {
  const samples = track.samples;
  const n = samples.length;
  let bestIndex = car.sampleIndex ?? 0;
  let bestDist = Infinity;
  const window = 48;
  for (let k = -window; k <= window; k++) {
    const idx = ((car.sampleIndex ?? 0) + k % n + n) % n;
    const p = samples[idx];
    const d = (p.x - car.x) * (p.x - car.x) + (p.y - car.y) * (p.y - car.y);
    if (d < bestDist) { bestDist = d; bestIndex = idx; }
  }
  const sample = samples[bestIndex];
  const nx = -Math.sin(sample.angle);
  const ny = Math.cos(sample.angle);
  car.sampleIndex = bestIndex;
  car.trackS = sample.s;
  car.lateralOffset = (car.x - sample.x) * nx + (car.y - sample.y) * ny;
  car.trackAngle = sample.angle;
  car.trackCurvature = sample.curvature;
  return car;
}

export function maxCurvatureAhead(track, fromS, aheadDistance) {
  let worst = 0;
  const steps = 24;
  for (let i = 1; i <= steps; i++) {
    const sample = sampleTrackAtDistance(track, fromS + (aheadDistance * i) / steps);
    worst = Math.max(worst, Math.abs(sample.curvature));
  }
  return worst;
}

export function wrapDistance(track, distance) {
  const len = track.length;
  return ((distance % len) + len) % len;
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const blend = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [blend(p0[0], p1[0], p2[0], p3[0]), blend(p0[1], p1[1], p2[1], p3[1])];
}

function distanceAlong(samples, from, to) {
  const n = samples.length;
  const a = samples[((from % n) + n) % n];
  const b = samples[((to % n) + n) % n];
  return Math.hypot(b.x - a.x, b.y - a.y) * 2;
}

function smoothCurvature(samples, radius) {
  const n = samples.length;
  const source = samples.map((s) => s.curvature);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += source[((i + k) % n + n) % n];
    samples[i].curvature = sum / (radius * 2 + 1);
  }
}

// The racing line leans toward the inside of each bend, then smooths so a driver
// following it sweeps wide on entry and clips the apex.
function computeRacingLineOffsets(samples) {
  const n = samples.length;
  const maxOffset = TRACK_HALF_WIDTH * 0.58;
  for (let i = 0; i < n; i++) {
    const ahead = samples[(i + 14) % n].curvature;
    samples[i].racingOffset = clamp(ahead * 2600, -maxOffset, maxOffset);
  }
  for (let pass = 0; pass < 3; pass++) {
    const source = samples.map((s) => s.racingOffset);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -10; k <= 10; k++) sum += source[((i + k) % n + n) % n];
      samples[i].racingOffset = sum / 21;
    }
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
