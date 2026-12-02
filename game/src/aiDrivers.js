// AI drivers and the autopilot used by staged screenshots and headless tests.
// Each driver chases a point on the racing line ahead, brakes for the corner it
// can see coming, sidesteps rivals, and carries a gentle rubber-band so the
// field stays close for the whole race without ever feeling scripted.

import { maxCurvatureAhead, sampleTrackAtDistance, wrapAngle } from './trackGeometry.js';

export function computeAiInput(car, race, options = {}) {
  const track = race.track;
  const lookAhead = 90 + car.speed * 0.42;
  const target = sampleTrackAtDistance(track, car.trackS + lookAhead);
  let lateralGoal = target.racingOffset + car.aiSeedOffset;
  lateralGoal += avoidRivalOffset(car, race.cars);
  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const goalX = target.x + nx * lateralGoal;
  const goalY = target.y + ny * lateralGoal;
  const desiredHeading = Math.atan2(goalY - car.y, goalX - car.x);
  const headingError = wrapAngle(desiredHeading - car.heading);
  const steer = clamp(headingError * 2.4, -1, 1);

  const cornerSpeed = brakeForCornerAhead(track, car.trackS, car.speed);
  const pace = rubberBandPace(car, race) * car.skill;
  const wanted = cornerSpeed * pace;
  const throttle = car.speed < wanted ? 1 : 0;
  const brake = car.speed > wanted + 26 ? 1 : 0;
  const handbrake = Boolean(options.forceDrift) && Math.abs(headingError) > 0.35 && car.speed > 220;
  return { throttle, brake, steer, handbrake };
}

export function brakeForCornerAhead(track, fromS, currentSpeed) {
  const reach = 130 + currentSpeed * 0.85;
  const worst = maxCurvatureAhead(track, fromS, reach);
  if (worst < 0.0004) return 900;
  // Lateral grip budget: faster corners allow more speed, hairpins demand a crawl.
  const cornerSpeed = Math.sqrt(520 / worst);
  return clamp(cornerSpeed, 95, 620);
}

export function rubberBandPace(car, race) {
  const player = race.cars.find((c) => c.isPlayer);
  if (!player || car.isPlayer) return 1;
  const gap = car.totalProgress - player.totalProgress;
  if (gap > 500) return 0.965;
  if (gap > 220) return 0.985;
  if (gap < -500) return 1.035;
  if (gap < -220) return 1.018;
  return 1;
}

function avoidRivalOffset(car, cars) {
  let offset = 0;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 64 || dist < 0.01) continue;
    const ahead = dx * Math.cos(car.heading) + dy * Math.sin(car.heading);
    if (ahead <= 0) continue;
    const side = dx * -Math.sin(car.heading) + dy * Math.cos(car.heading);
    offset += side >= 0 ? -16 : 16;
  }
  return clamp(offset, -26, 26);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
