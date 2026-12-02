// TIDELINE GP — shared tuning constants: world size, race format, car catalogue and palette.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;
export const TRACK_HALF_WIDTH = 58;
export const RUNOFF_WIDTH = 34;
export const TOTAL_LAPS = 3;
export const FIELD_SIZE = 8;
export const FIXED_STEP = 1 / 60;
export const COUNTDOWN_SECONDS = 3.2;

// The three playable cars. Each drives differently: engine pull, top speed, tyre grip,
// steering rate and how eagerly the rear steps out under the handbrake.
export const CAR_CATALOGUE = [
  {
    id: 'kestrel',
    name: 'Kestrel',
    blurb: 'Balanced wedge. Honest grip, eager turn-in.',
    silhouette: 'wedge',
    enginePower: 285,
    topSpeed: 525,
    brakePower: 460,
    grip: 9.2,
    driftGrip: 2.6,
    steeringRate: 2.7,
    length: 30,
    width: 15,
    stats: { speed: 3, accel: 3, grip: 4, drift: 3 },
  },
  {
    id: 'brute',
    name: 'Brute',
    blurb: 'Heavy slab. Fastest straight-line, slow to turn.',
    silhouette: 'slab',
    enginePower: 255,
    topSpeed: 585,
    brakePower: 430,
    grip: 7.4,
    driftGrip: 2.2,
    steeringRate: 2.05,
    length: 33,
    width: 18,
    stats: { speed: 5, accel: 2, grip: 2, drift: 2 },
  },
  {
    id: 'minnow',
    name: 'Minnow',
    blurb: 'Feather hatch. Launches hard, drifts easily.',
    silhouette: 'hatch',
    enginePower: 322,
    topSpeed: 452,
    brakePower: 500,
    grip: 8.1,
    driftGrip: 1.7,
    steeringRate: 3.3,
    length: 26,
    width: 14,
    stats: { speed: 2, accel: 5, grip: 3, drift: 5 },
  },
];

export function findCarById(carId) {
  return CAR_CATALOGUE.find((car) => car.id === carId) ?? CAR_CATALOGUE[0];
}

// Original rival names and liveries for the seven AI drivers.
export const RIVAL_ROSTER = [
  { name: 'Vex Marlow', color: '#e2483d', accent: '#ffd9d4', carId: 'kestrel', skill: 0.985 },
  { name: 'Pippa Quill', color: '#f2a03d', accent: '#fff0d6', carId: 'minnow', skill: 0.965 },
  { name: 'Dario Fenn', color: '#3d7de2', accent: '#d6e7ff', carId: 'brute', skill: 0.975 },
  { name: 'Suki Arata', color: '#39b56a', accent: '#dcffe9', carId: 'kestrel', skill: 0.95 },
  { name: 'Odo Brask', color: '#8a5cf6', accent: '#ece2ff', carId: 'brute', skill: 0.94 },
  { name: 'Lena Voss', color: '#e23d8f', accent: '#ffd9ec', carId: 'minnow', skill: 0.955 },
  { name: 'Tomas Rey', color: '#2fb3b0', accent: '#d2fffd', carId: 'kestrel', skill: 0.925 },
];

export const PLAYER_LIVERY = { name: 'YOU', color: '#ffd23d', accent: '#3a2c00' };
