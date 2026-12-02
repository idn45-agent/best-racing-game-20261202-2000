// Vector car physics: heading and velocity are separate, so grip, drift and
// understeer emerge from the model. Entering a corner too fast makes the car run
// wide off the road; braking early keeps it on the apex line. Pure maths, no DOM.

import { RUNOFF_WIDTH } from './config.js';
import { locateCarOnTrack, wrapAngle } from './trackGeometry.js';

export function createCarState(spec) {
  return {
    id: spec.id,
    name: spec.name,
    isPlayer: spec.isPlayer,
    carType: spec.carType,
    color: spec.color,
    accent: spec.accent,
    skill: spec.skill ?? 1,
    x: spec.x, y: spec.y,
    heading: spec.heading,
    vx: 0, vy: 0,
    sampleIndex: spec.sampleIndex ?? 0,
    trackS: 0, lateralOffset: 0, trackAngle: spec.heading, trackCurvature: 0,
    lap: 1, totalProgress: 0, lastS: 0,
    lapStartedAt: 0, lastLapTime: null, bestLapTime: null,
    finished: false, finishTime: null, finishOrder: null,
    speed: 0, slipAngle: 0, drifting: false, offTrack: false, scraping: false,
    wheelSpin: 0, revShake: 0,
    aiSeedOffset: spec.aiSeedOffset ?? 0,
    gridSlot: spec.gridSlot ?? 0,
  };
}

export function updateCarPhysics(car, input, track, dt) {
  const type = car.carType;
  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  const rightX = -forwardY;
  const rightY = forwardX;
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralSpeed = car.vx * rightX + car.vy * rightY;

  // Steering authority grows with speed, then eases off at very high speed.
  const speedRatio = Math.min(1, Math.abs(forwardSpeed) / 140);
  const highSpeedEase = 1 - 0.25 * Math.min(1, Math.abs(forwardSpeed) / type.topSpeed);
  const steerDirection = forwardSpeed < -1 ? -1 : 1;
  car.heading += input.steer * type.steeringRate * speedRatio * highSpeedEase * steerDirection * dt;

  if (input.throttle > 0) {
    const headroom = Math.max(0, 1 - forwardSpeed / type.topSpeed);
    forwardSpeed += type.enginePower * input.throttle * (0.35 + 0.65 * headroom) * dt;
  }
  if (input.brake > 0) {
    if (forwardSpeed > 8) forwardSpeed -= type.brakePower * input.brake * dt;
    else forwardSpeed = Math.max(-90, forwardSpeed - 160 * input.brake * dt);
  }

  // Tyre grip bleeds off sideways velocity. The handbrake slashes grip, which is
  // what lets the rear step out into a readable drift with a real slip angle.
  const grip = applyDriftGrip(type, input.handbrake);
  lateralSpeed *= Math.exp(-grip * dt);
  if (input.handbrake) forwardSpeed *= Math.exp(-0.55 * dt);

  forwardSpeed *= Math.exp(-0.22 * dt);
  lateralSpeed *= Math.exp(-0.4 * dt);

  const newForwardX = Math.cos(car.heading);
  const newForwardY = Math.sin(car.heading);
  car.vx = newForwardX * forwardSpeed + -newForwardY * lateralSpeed;
  car.vy = newForwardY * forwardSpeed + newForwardX * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  locateCarOnTrack(track, car);
  applyRoadSurfaceForces(car, track, dt);

  car.speed = Math.hypot(car.vx, car.vy);
  car.slipAngle = car.speed > 30 ? Math.abs(wrapAngle(Math.atan2(car.vy, car.vx) - car.heading)) : 0;
  car.drifting = car.slipAngle > 0.22 && car.speed > 120;
  car.wheelSpin += car.speed * dt * 0.08;
  return car;
}

export function applyDriftGrip(carType, handbrakeHeld) {
  return handbrakeHeld ? carType.driftGrip : carType.grip;
}

// Off the asphalt the car bogs down in runoff; beyond the runoff a barrier
// scrapes it back onto the circuit with sparks and a heavy speed loss.
function applyRoadSurfaceForces(car, track, dt) {
  const half = track.halfWidth;
  const offset = Math.abs(car.lateralOffset);
  car.offTrack = offset > half;
  car.scraping = false;
  if (car.offTrack) {
    const bog = Math.exp(-1.9 * dt);
    car.vx *= bog;
    car.vy *= bog;
  }
  const barrier = half + RUNOFF_WIDTH;
  if (offset > barrier) {
    const sampleAngle = car.trackAngle;
    const nx = -Math.sin(sampleAngle);
    const ny = Math.cos(sampleAngle);
    const side = Math.sign(car.lateralOffset) || 1;
    const excess = offset - barrier;
    car.x -= nx * side * excess;
    car.y -= ny * side * excess;
    const outward = (car.vx * nx + car.vy * ny) * side;
    if (outward > 0) {
      car.vx -= nx * side * outward * 1.4;
      car.vy -= ny * side * outward * 1.4;
    }
    car.vx *= 0.82;
    car.vy *= 0.82;
    car.scraping = true;
    locateCarOnTrack(track, car);
  }
}

export function speedToKmh(speed) {
  return Math.round(Math.abs(speed) * 0.46);
}
