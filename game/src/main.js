// TIDELINE GP entry point: wires the title screen, race loop, pause and
// results together, handles ?shot= staging for screenshots, and exposes a
// small test hook so headless play-tests can read live race state.

import { FIXED_STEP, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { listAllTracks } from './trackDefinitions.js';
import { buildTrackGeometry } from './trackGeometry.js';
import { createRace, playerCar, stepRace } from './raceState.js';
import { createInputControls, pointInRect, readDrivingInput, takeClick } from './inputControls.js';
import { createEngineAudio } from './engineAudio.js';
import { drawRaceFrame, prerenderTrackWorld } from './renderWorld.js';
import { drawPauseOverlay, drawRaceHud, drawResultsScreen, drawTitleScreen, resultsLayout, titleLayout } from './renderHud.js';
import { stageScreenshotScene } from './screenshotScenes.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = createEngineAudio();
const menuTracks = listAllTracks().map((definition) => buildTrackGeometry(definition));

const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
const shotSeed = Number(query.get('seed') ?? 1) || 1;

const game = {
  screen: 'title',
  selection: { carId: 'kestrel', trackId: 'harbor' },
  race: null,
  worldCanvas: null,
  skidCanvas: null,
  skidState: { stamped: 0 },
  paused: false,
  lastBeepSecond: null,
  accumulator: 0,
  lastTimestamp: 0,
  elapsed: 0,
};

const input = createInputControls(canvas, {
  onKeyDown(key) {
    audio.unlock();
    handleKeyPress(key);
  },
  onPointerDown() {
    audio.unlock();
  },
});

if (shotName) {
  const staged = stageScreenshotScene(shotName, shotSeed);
  adoptRace(staged.race);
  game.screen = staged.screen;
  renderFrame();
  window.__tidelineShotReady = true;
} else {
  requestAnimationFrame(frameLoop);
}

window.__tideline = {
  getState() {
    if (!game.race) return { screen: game.screen };
    const player = playerCar(game.race);
    return {
      screen: game.screen,
      phase: game.race.phase,
      raceTime: game.race.raceTime,
      playerLap: player.lap,
      playerPosition: player.racePosition ?? null,
      playerSpeed: Math.round(player.speed),
      playerProgress: Math.round(player.totalProgress),
      finished: player.finished,
    };
  },
  startRace() {
    startRace();
  },
};

function adoptRace(race) {
  game.race = race;
  game.worldCanvas = prerenderTrackWorld(race.track);
  game.skidCanvas = document.createElement('canvas');
  game.skidCanvas.width = WORLD_WIDTH;
  game.skidCanvas.height = WORLD_HEIGHT;
  game.skidState = { stamped: 0 };
  game.paused = false;
  game.lastBeepSecond = null;
}

function startRace() {
  adoptRace(createRace(game.selection.trackId, game.selection.carId, 7));
  game.screen = 'race';
  announce('Race started. Three laps.');
}

function handleKeyPress(key) {
  if (game.screen === 'title') {
    if (key === 'enter') startRace();
    if (key === '1') game.selection.carId = 'kestrel';
    if (key === '2') game.selection.carId = 'brute';
    if (key === '3') game.selection.carId = 'minnow';
    if (key === 'q') game.selection.trackId = 'harbor';
    if (key === 'e') game.selection.trackId = 'dunes';
    return;
  }
  if (key === 'p' || key === 'escape') game.paused = !game.paused;
  if (key === 'r') startRace();
  if (key === 'enter' && game.screen === 'results') startRace();
}

function handleClicks() {
  const click = takeClick(input);
  if (!click) return;
  if (game.screen === 'title') {
    const layout = titleLayout();
    for (const card of layout.carCards) {
      if (pointInRect(click.x, click.y, { ...card, y: card.y - 62 })) game.selection.carId = card.id;
    }
    for (const card of layout.trackCards) {
      if (pointInRect(click.x, click.y, card)) game.selection.trackId = card.id;
    }
    if (pointInRect(click.x, click.y, layout.startButton)) startRace();
  } else if (game.screen === 'results') {
    if (pointInRect(click.x, click.y, resultsLayout().raceAgainButton)) startRace();
  }
}

function frameLoop(timestamp) {
  requestAnimationFrame(frameLoop);
  const delta = Math.min(0.1, (timestamp - game.lastTimestamp) / 1000 || 0);
  game.lastTimestamp = timestamp;
  game.elapsed += delta;
  handleClicks();
  if (game.screen === 'race' && game.race && !game.paused) {
    game.accumulator += delta;
    while (game.accumulator >= FIXED_STEP) {
      stepGame(FIXED_STEP);
      game.accumulator -= FIXED_STEP;
    }
  }
  renderFrame();
}

function stepGame(dt) {
  const player = playerCar(game.race);
  const cameraX = VIEW_WIDTH / 2;
  const driving = readDrivingInput(input, cameraX, VIEW_WIDTH);
  stepRace(game.race, dt, driving);
  handleRaceEvents();
  if (game.race.phase === 'finished') {
    game.screen = 'results';
    audio.finishJingle();
    announce('Race finished.');
  }
  audio.update(player.speed / player.carType.topSpeed, player.drifting, game.race.phase === 'racing');
  if (player.scraping) audio.scrape();
}

function handleRaceEvents() {
  const race = game.race;
  if (race.phase === 'countdown') {
    const second = Math.ceil(race.countdown);
    if (second !== game.lastBeepSecond && second >= 1 && second <= 3) {
      game.lastBeepSecond = second;
      audio.beep(false);
    }
  }
  for (const event of race.events) {
    if (event === 'go') { audio.beep(true); announce('Go!'); }
    if (event === 'playerLap') announce(`Lap ${Math.min(playerCar(race).lap, 3)} of 3`);
  }
}

function renderFrame() {
  if (game.screen === 'title') {
    drawTitleBackdrop();
    drawTitleScreen(ctx, game.selection, menuTracks, game.elapsed);
    return;
  }
  if (!game.race) return;
  drawRaceFrame(ctx, game.race, game.worldCanvas, game.skidCanvas, game.skidState, game.elapsed);
  drawRaceHud(ctx, game.race);
  if (game.screen === 'results') drawResultsScreen(ctx, game.race);
  if (game.paused) drawPauseOverlay(ctx);
}

function drawTitleBackdrop() {
  const track = menuTracks.find((t) => t.definition.id === game.selection.trackId) ?? menuTracks[0];
  if (!game.worldCanvas || game.worldCanvas.dataset.trackId !== track.definition.id) {
    game.worldCanvas = prerenderTrackWorld(track);
    game.worldCanvas.dataset.trackId = track.definition.id;
  }
  ctx.drawImage(game.worldCanvas, 0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}
