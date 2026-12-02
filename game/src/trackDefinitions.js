// The two circuits of TIDELINE GP, each defined by closed-spline control points.
// Harbor Loop is a harbour circuit: a long dock straight, a lighthouse hairpin and
// tight market S-curves. Ember Dunes is a faster, flowing desert circuit at sunset.

export function buildHarborLoopTrack() {
  return {
    id: 'harbor',
    name: 'Harbor Loop',
    tagline: 'Dock straight, lighthouse hairpin, market S-curves.',
    theme: 'harbor',
    // Control points run clockwise; the first point sits on the start straight.
    controlPoints: [
      [1050, 1420], [1500, 1440], [1850, 1330], [2060, 1080], [1980, 810],
      [1640, 720], [1760, 470], [1560, 260], [1200, 330], [900, 240],
      [560, 330], [470, 560], [680, 730], [520, 940], [340, 1120], [520, 1330],
    ],
    landmarks: {
      lighthouse: { x: 1600, y: 470 },
      grandstand: { x: 1180, y: 1285 },
      market: { x: 610, y: 830 },
      harborWater: { x: 0, y: 1520, w: 2400, h: 280 },
    },
    palette: {
      sky: '#79c7e3', waterDeep: '#1668a0', waterLight: '#3fa7d6',
      grass: '#57a85a', grassDark: '#478f4c', sand: '#e8d29a',
      asphalt: '#3c4148', asphaltLight: '#4a5058', line: '#f4f6f8',
      kerbA: '#d83a2e', kerbB: '#f6f2ea', tree: '#2e7d46', treeDark: '#226638',
    },
  };
}

export function buildEmberDunesTrack() {
  return {
    id: 'dunes',
    name: 'Ember Dunes',
    tagline: 'Fast flowing bends through sunset sand and rock.',
    theme: 'dunes',
    controlPoints: [
      [1000, 1380], [1500, 1420], [1920, 1240], [2080, 900], [1880, 560],
      [1450, 330], [1000, 380], [620, 300], [380, 560], [520, 880],
      [380, 1140], [640, 1330],
    ],
    landmarks: {
      mesa: { x: 1220, y: 900 },
      rockArch: { x: 720, y: 1060 },
      grandstand: { x: 1120, y: 1540 },
    },
    palette: {
      sky: '#f7a54d', waterDeep: '#cf7a42', waterLight: '#e89a58',
      grass: '#e0a75e', grassDark: '#cf9348', sand: '#f0c98a',
      asphalt: '#4a3f3a', asphaltLight: '#5a4d45', line: '#fff3df',
      kerbA: '#b83a2e', kerbB: '#f6e8d2', tree: '#7a8c46', treeDark: '#5f7038',
    },
  };
}

export function listAllTracks() {
  return [buildHarborLoopTrack(), buildEmberDunesTrack()];
}

export function findTrackDefinition(trackId) {
  return trackId === 'dunes' ? buildEmberDunesTrack() : buildHarborLoopTrack();
}
