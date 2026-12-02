// World rendering: the circuit and its scenery are painted once onto an
// offscreen canvas (harbour water and boats, lighthouse, grandstand, market
// stalls, trees, kerbs, start grid, finish gantry), then each frame draws the
// camera view, skid marks, particles and the eight cars over it.

import { VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { createSeededRandom, hashStringToSeed } from './seededRandom.js';
import { sampleTrackAtDistance } from './trackGeometry.js';

export function prerenderTrackWorld(track) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH;
  canvas.height = WORLD_HEIGHT;
  const ctx = canvas.getContext('2d');
  const palette = track.definition.palette;
  const rng = createSeededRandom(hashStringToSeed(track.definition.id));
  paintGroundAndWater(ctx, track, palette, rng);
  paintTrackRibbon(ctx, track, palette, rng);
  paintKerbsAndEdges(ctx, track, palette);
  paintStartGrid(ctx, track, palette);
  drawFinishLine(ctx, track);
  paintScenery(ctx, track, palette, rng);
  drawFinishGantry(ctx, track, palette);
  return canvas;
}

export function drawFinishGantry(ctx, track, palette) {
  // The gantry stands just before the line so the chequered finish strip stays visible.
  const line = sampleTrackAtDistance(track, track.length - 20);
  const nx = -Math.sin(line.angle);
  const ny = Math.cos(line.angle);
  const half = track.halfWidth + 16;
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.angle);
  ctx.fillStyle = '#23272e';
  ctx.fillRect(-6, -half - 8, 12, 16);
  ctx.fillRect(-6, half - 8, 12, 16);
  ctx.fillStyle = palette.kerbA;
  ctx.fillRect(-9, -half, 18, half * 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText('TIDELINE GP', 0, 0);
  ctx.restore();
  ctx.restore();
}

export function drawStartLights(ctx, track, phase, countdown) {
  const line = sampleTrackAtDistance(track, track.length - 20);
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.angle);
  ctx.translate(17, 0);
  ctx.fillStyle = '#23272e';
  ctx.fillRect(-5, -42, 10, 84);
  const lit = phase === 'countdown' ? Math.min(3, Math.max(0, 4 - Math.ceil(countdown))) : 0;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, -26 + i * 26, 8, 0, Math.PI * 2);
    ctx.fillStyle = phase !== 'countdown' ? '#2ecc71' : (i < lit ? '#e2483d' : '#3a3f47');
    ctx.fill();
    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCarSilhouette(ctx, car, scale = 1) {
  const type = car.carType;
  const L = type.length * scale;
  const W = type.width * scale;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  if (car.revShake) ctx.translate(Math.sin(car.revShake * 40) * 0.7, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 0.52, W * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15181d';
  for (const [wx, wy] of [[L * 0.3, -W * 0.52], [L * 0.3, W * 0.52], [-L * 0.32, -W * 0.52], [-L * 0.32, W * 0.52]]) {
    ctx.fillRect(wx - 4 * scale, wy - 2.4 * scale, 8 * scale, 4.8 * scale);
  }
  ctx.fillStyle = car.color;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (type.silhouette === 'wedge') {
    ctx.moveTo(L * 0.55, 0);
    ctx.lineTo(L * 0.18, -W * 0.5);
    ctx.lineTo(-L * 0.5, -W * 0.42);
    ctx.lineTo(-L * 0.5, W * 0.42);
    ctx.lineTo(L * 0.18, W * 0.5);
  } else if (type.silhouette === 'slab') {
    ctx.moveTo(L * 0.5, -W * 0.34);
    ctx.lineTo(L * 0.42, -W * 0.5);
    ctx.lineTo(-L * 0.5, -W * 0.5);
    ctx.lineTo(-L * 0.5, W * 0.5);
    ctx.lineTo(L * 0.42, W * 0.5);
    ctx.lineTo(L * 0.5, W * 0.34);
  } else {
    ctx.moveTo(L * 0.46, -W * 0.3);
    ctx.lineTo(L * 0.2, -W * 0.5);
    ctx.lineTo(-L * 0.38, -W * 0.5);
    ctx.lineTo(-L * 0.5, -W * 0.2);
    ctx.lineTo(-L * 0.5, W * 0.2);
    ctx.lineTo(-L * 0.38, W * 0.5);
    ctx.lineTo(L * 0.2, W * 0.5);
    ctx.lineTo(L * 0.46, W * 0.3);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = car.accent;
  ctx.fillRect(-L * 0.06, -W * 0.16, L * 0.34, W * 0.32);
  ctx.fillStyle = '#1b2430';
  ctx.beginPath();
  ctx.ellipse(L * 0.05, 0, L * 0.17, W * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(L * 0.42, -W * 0.3, 3.4 * scale, W * 0.16);
  ctx.fillRect(L * 0.42, W * 0.14, 3.4 * scale, W * 0.16);
  ctx.fillStyle = '#23272e';
  ctx.fillRect(-L * 0.54, -W * 0.5, 4 * scale, W);
  ctx.restore();
  if (car.isPlayer) drawPlayerMarker(ctx, car);
}

export function drawRaceFrame(ctx, race, worldCanvas, skidCanvas, skidState, timeSeconds) {
  const player = race.cars.find((c) => c.isPlayer);
  const camera = computeCamera(player, race);
  ctx.fillStyle = race.track.definition.palette.sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(worldCanvas, 0, 0);
  stampNewSkidMarks(skidCanvas, race, skidState);
  ctx.drawImage(skidCanvas, 0, 0);
  drawStartLights(ctx, race.track, race.phase, race.countdown);
  drawParticles(ctx, race.particles);
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCarSilhouette(ctx, car, 1.12);
  ctx.restore();
  drawSpeedStreaks(ctx, player, timeSeconds);
  return camera;
}

export function computeCamera(player, race) {
  const speedRatio = Math.min(1, player.speed / player.carType.topSpeed);
  const zoom = 1.22 - speedRatio * 0.3;
  let x = player.x + player.vx * 0.22;
  let y = player.y + player.vy * 0.22;
  if (player.offTrack || player.scraping) {
    x += Math.sin(race.raceTime * 70) * 3;
    y += Math.cos(race.raceTime * 63) * 3;
  }
  const halfW = VIEW_WIDTH / 2 / zoom;
  const halfH = VIEW_HEIGHT / 2 / zoom;
  x = clamp(x, halfW * 0.55, WORLD_WIDTH - halfW * 0.55);
  y = clamp(y, halfH * 0.55, WORLD_HEIGHT - halfH * 0.55);
  return { x, y, zoom };
}

function drawPlayerMarker(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y - 30);
  ctx.fillStyle = '#ffd23d';
  ctx.strokeStyle = '#7a5c00';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(-8, -4);
  ctx.lineTo(8, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(240,243,247,${alpha * 0.75})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,190,60,${alpha})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
}

function drawSpeedStreaks(ctx, player, timeSeconds) {
  const ratio = player.speed / player.carType.topSpeed;
  if (ratio < 0.55) return;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${(ratio - 0.5) * 0.5})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const edge = i % 4;
    const drift = ((timeSeconds * 900 + i * 173) % 160);
    let x = 0; let y = 0; let dx = 0; let dy = 0;
    if (edge === 0) { x = (i * 211) % VIEW_WIDTH; y = drift; dy = 34; }
    if (edge === 1) { x = (i * 197) % VIEW_WIDTH; y = VIEW_HEIGHT - drift; dy = -34; }
    if (edge === 2) { x = drift; y = (i * 167) % VIEW_HEIGHT; dx = 34; }
    if (edge === 3) { x = VIEW_WIDTH - drift; y = (i * 181) % VIEW_HEIGHT; dx = -34; }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  ctx.restore();
}

function stampNewSkidMarks(skidCanvas, race, skidState) {
  const ctx = skidCanvas.getContext('2d');
  ctx.fillStyle = 'rgba(18,18,20,0.5)';
  while (skidState.stamped < race.skidMarks.length) {
    const mark = race.skidMarks[skidState.stamped];
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.fillRect(-7, -7, 13, 3.4);
    ctx.fillRect(-7, 3.6, 13, 3.4);
    ctx.restore();
    skidState.stamped += 1;
  }
}

function paintGroundAndWater(ctx, track, palette, rng) {
  const harbor = track.definition.theme === 'harbor';
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  grad.addColorStop(0, palette.waterLight);
  grad.addColorStop(1, palette.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Island landmass with a sandy rim.
  ctx.fillStyle = palette.sand;
  islandPath(ctx, 26);
  ctx.fill();
  ctx.fillStyle = palette.grass;
  islandPath(ctx, 0);
  ctx.fill();
  ctx.fillStyle = palette.grassDark;
  for (let i = 0; i < 260; i++) {
    const x = rng.range(120, WORLD_WIDTH - 120);
    const y = rng.range(110, WORLD_HEIGHT - 160);
    if (distanceToTrack(track, x, y) < track.halfWidth + 26) continue;
    ctx.beginPath();
    ctx.ellipse(x, y, rng.range(14, 46), rng.range(8, 22), rng.range(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  if (harbor) paintHarborWater(ctx, track, palette, rng);
  else paintDuneRidges(ctx, palette, rng);
}

function islandPath(ctx, inset) {
  ctx.beginPath();
  ctx.moveTo(120 + inset, 300);
  ctx.bezierCurveTo(300, 90 + inset, 900, 60 + inset, 1400, 110 + inset);
  ctx.bezierCurveTo(2000, 160 + inset, 2280 - inset, 420, 2240 - inset, 900);
  ctx.bezierCurveTo(2200 - inset, 1400, 1900, 1660 - inset, 1300, 1680 - inset);
  ctx.bezierCurveTo(700, 1700 - inset, 220 + inset, 1600 - inset, 150 + inset, 1100);
  ctx.bezierCurveTo(100 + inset, 700, 80 + inset, 480, 120 + inset, 300);
  ctx.closePath();
}

function paintHarborWater(ctx, track, palette, rng) {
  const water = track.definition.landmarks.harborWater;
  const grad = ctx.createLinearGradient(0, water.y, 0, water.y + water.h);
  grad.addColorStop(0, palette.waterLight);
  grad.addColorStop(1, palette.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(water.x, water.y, water.w, water.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const x = rng.range(30, WORLD_WIDTH - 90);
    const y = rng.range(water.y + 16, water.y + water.h - 20);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 22, y - 5, x + 48, y);
    ctx.stroke();
  }
  // Wooden docks and little boats along the harbour edge.
  for (const dockX of [420, 900, 1480, 1960]) {
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(dockX, water.y - 6, 150, 14);
    drawBoat(ctx, dockX + 40, water.y + 52, '#e2483d');
    drawBoat(ctx, dockX + 104, water.y + 88, '#f2a03d');
  }
}

function drawBoat(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.lineTo(16, 12);
  ctx.lineTo(-16, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(0, -26);
  ctx.lineTo(15, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintDuneRidges(ctx, palette, rng) {
  ctx.strokeStyle = 'rgba(180,110,50,0.4)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 30; i++) {
    const x = rng.range(80, WORLD_WIDTH - 240);
    const y = rng.range(80, WORLD_HEIGHT - 120);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 90, y - 26, x + 190, y + 8);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(247,165,77,0.12)';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
}

function paintTrackRibbon(ctx, track, palette, rng) {
  const samples = track.samples;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  strokeCentreline(ctx, track, track.halfWidth * 2 + 14, palette.sand);
  strokeCentreline(ctx, track, track.halfWidth * 2, palette.asphalt);
  // Deterministic asphalt speckle.
  ctx.fillStyle = palette.asphaltLight;
  for (let i = 0; i < 900; i++) {
    const sample = samples[Math.floor(rng.next() * samples.length)];
    const offset = rng.range(-track.halfWidth + 6, track.halfWidth - 6);
    const nx = -Math.sin(sample.angle);
    const ny = Math.cos(sample.angle);
    ctx.fillRect(sample.x + nx * offset, sample.y + ny * offset, 3, 3);
  }
}

function strokeCentreline(ctx, track, width, color) {
  const samples = track.samples;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
  ctx.stroke();
}

function paintKerbsAndEdges(ctx, track, palette) {
  const samples = track.samples;
  for (let i = 0; i < samples.length; i += 2) {
    const sample = samples[i];
    const nearFinish = sample.s < 200 || sample.s > track.length - 200;
    if (Math.abs(sample.curvature) < 0.0012 && !nearFinish) continue;
    const nx = -Math.sin(sample.angle);
    const ny = Math.cos(sample.angle);
    for (const side of [-1, 1]) {
      const cx = sample.x + nx * side * (track.halfWidth + 5);
      const cy = sample.y + ny * side * (track.halfWidth + 5);
      ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? palette.kerbA : palette.kerbB;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(sample.angle);
      ctx.fillRect(-7, -5, 14, 10);
      ctx.restore();
    }
  }
  for (const side of [-1, 1]) {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 4;
    ctx.beginPath();
    samples.forEach((sample, i) => {
      const nx = -Math.sin(sample.angle);
      const ny = Math.cos(sample.angle);
      const x = sample.x + nx * side * (track.halfWidth - 3);
      const y = sample.y + ny * side * (track.halfWidth - 3);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }
}

function paintStartGrid(ctx, track, palette) {
  ctx.fillStyle = palette.line;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2);
    const column = slot % 2 === 0 ? -20 : 20;
    const sample = sampleTrackAtDistance(track, track.length - (46 + row * 44));
    const nx = -Math.sin(sample.angle);
    const ny = Math.cos(sample.angle);
    ctx.save();
    ctx.translate(sample.x + nx * column, sample.y + ny * column);
    ctx.rotate(sample.angle);
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-19, -11, 38, 3);
    ctx.fillRect(-19, 8, 38, 3);
    ctx.fillRect(-19, -11, 3, 22);
    ctx.fillRect(16, -11, 3, 22);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawFinishLine(ctx, track) {
  const line = sampleTrackAtDistance(track, 0);
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.angle);
  const squares = 10;
  const cell = (track.halfWidth * 2) / squares;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < squares; i++) {
      ctx.fillStyle = (i + row) % 2 === 0 ? '#f6f2ea' : '#171a1f';
      ctx.fillRect(row * cell * 0.9 - cell * 0.9, -track.halfWidth + i * cell, cell * 0.9, cell);
    }
  }
  ctx.restore();
}

function paintScenery(ctx, track, palette, rng) {
  const harbor = track.definition.theme === 'harbor';
  for (let i = 0; i < 150; i++) {
    const x = rng.range(150, WORLD_WIDTH - 150);
    const y = rng.range(130, WORLD_HEIGHT - 220);
    if (distanceToTrack(track, x, y) < track.halfWidth + 40) continue;
    if (harbor) drawTree(ctx, x, y, palette, rng);
    else drawDesertProp(ctx, x, y, palette, rng);
  }
  paintTyreStacks(ctx, track, palette);
  if (harbor) {
    drawLighthouse(ctx, track.definition.landmarks.lighthouse);
    drawMarketStalls(ctx, track.definition.landmarks.market, rng);
  } else {
    drawMesa(ctx, track.definition.landmarks.mesa);
    drawRockArch(ctx, track.definition.landmarks.rockArch);
  }
  drawGrandstand(ctx, track.definition.landmarks.grandstand, palette, rng);
}

function drawTree(ctx, x, y, palette, rng) {
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - 3, y, 6, 12);
  ctx.fillStyle = palette.treeDark;
  ctx.beginPath();
  ctx.arc(x, y - 8, rng.range(13, 20), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.tree;
  ctx.beginPath();
  ctx.arc(x - 5, y - 13, rng.range(9, 14), 0, Math.PI * 2);
  ctx.fill();
}

function drawDesertProp(ctx, x, y, palette, rng) {
  if (rng.next() < 0.5) {
    ctx.fillStyle = '#9c6b4a';
    ctx.beginPath();
    ctx.ellipse(x, y, rng.range(14, 30), rng.range(9, 17), rng.range(0, 3), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = palette.treeDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, y - 14);
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x - 9, y - 10);
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 9, y - 14);
    ctx.stroke();
  }
}

function paintTyreStacks(ctx, track, palette) {
  for (let i = 0; i < track.samples.length; i += 90) {
    const sample = track.samples[i];
    if (Math.abs(sample.curvature) < 0.002) continue;
    const nx = -Math.sin(sample.angle);
    const ny = Math.cos(sample.angle);
    const side = sample.curvature > 0 ? -1 : 1;
    const x = sample.x + nx * side * (track.halfWidth + 26);
    const y = sample.y + ny * side * (track.halfWidth + 26);
    for (let t = 0; t < 3; t++) {
      ctx.fillStyle = t % 2 === 0 ? palette.kerbA : palette.kerbB;
      ctx.beginPath();
      ctx.arc(x + t * 9 - 9, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#23272e';
      ctx.beginPath();
      ctx.arc(x + t * 9 - 9, y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLighthouse(ctx, spot) {
  ctx.save();
  ctx.translate(spot.x, spot.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(4, 16, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6f2ea';
  ctx.beginPath();
  ctx.moveTo(-14, 14);
  ctx.lineTo(-9, -34);
  ctx.lineTo(9, -34);
  ctx.lineTo(14, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d83a2e';
  ctx.fillRect(-11.5, -20, 23, 9);
  ctx.fillRect(-13, -2, 26, 9);
  ctx.fillStyle = '#ffd23d';
  ctx.fillRect(-7, -44, 14, 10);
  ctx.fillStyle = '#23272e';
  ctx.beginPath();
  ctx.moveTo(-10, -44);
  ctx.lineTo(0, -54);
  ctx.lineTo(10, -44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMarketStalls(ctx, spot, rng) {
  const colors = ['#e2483d', '#f2a03d', '#39b56a', '#3d7de2'];
  for (let i = 0; i < 5; i++) {
    const x = spot.x + (i % 3) * 44 - 44;
    const y = spot.y + Math.floor(i / 3) * 40 - 20;
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(x - 15, y, 30, 16);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x - 19, y);
    ctx.lineTo(x, y - 13);
    ctx.lineTo(x + 19, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3df';
    for (let j = 0; j < 3; j++) ctx.fillRect(x - 12 + j * 9, y + 4, 6, 6);
  }
}

function drawMesa(ctx, spot) {
  ctx.fillStyle = '#b06a3e';
  ctx.beginPath();
  ctx.moveTo(spot.x - 90, spot.y + 40);
  ctx.lineTo(spot.x - 55, spot.y - 30);
  ctx.lineTo(spot.x + 55, spot.y - 30);
  ctx.lineTo(spot.x + 90, spot.y + 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c47c48';
  ctx.fillRect(spot.x - 55, spot.y - 30, 110, 12);
}

function drawRockArch(ctx, spot) {
  ctx.strokeStyle = '#9c6b4a';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(spot.x, spot.y + 18, 42, Math.PI, 0);
  ctx.stroke();
}

function drawGrandstand(ctx, spot, palette, rng) {
  ctx.save();
  ctx.translate(spot.x, spot.y);
  ctx.fillStyle = '#2c313a';
  ctx.fillRect(-120, -34, 240, 52);
  ctx.fillStyle = palette.kerbA;
  ctx.fillRect(-120, -44, 240, 12);
  const crowd = ['#ffd23d', '#e2483d', '#3d7de2', '#39b56a', '#f6f2ea', '#e23d8f'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = crowd[Math.floor(rng.next() * crowd.length)];
      ctx.fillRect(-112 + i * 9, -26 + row * 13, 6, 8);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIDELINE GP', 0, -36);
  ctx.restore();
}

function distanceToTrack(track, x, y) {
  let best = Infinity;
  for (let i = 0; i < track.samples.length; i += 6) {
    const p = track.samples[i];
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best) best = d;
  }
  return best;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
