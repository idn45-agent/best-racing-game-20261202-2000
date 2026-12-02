// Heads-up display and menu screens: lap counter, race position, big speed
// readout, full-circuit minimap, banners, the title screen with car and track
// choice, pause overlay and the results table. UI hugs the screen edges so the
// road in the middle is never covered.

import { CAR_CATALOGUE, TOTAL_LAPS, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { computeRacePositions, playerCar } from './raceState.js';
import { speedToKmh } from './carPhysics.js';
import { drawCarSilhouette } from './renderWorld.js';

export function drawRaceHud(ctx, race) {
  const player = playerCar(race);
  const ranked = computeRacePositions(race);
  drawTopLeftPanel(ctx, race, player, ranked);
  drawMinimap(ctx, race);
  drawSpeedometer(ctx, player);
  drawRaceBanner(ctx, race);
  if (race.phase === 'countdown') drawCountdownOverlay(ctx, race);
  if (player.offTrack && race.phase === 'racing') drawOffTrackWarning(ctx);
  if (player.drifting && race.phase === 'racing') drawDriftTag(ctx);
}

export function drawSpeedometer(ctx, player) {
  const kmh = speedToKmh(player.speed);
  const x = VIEW_WIDTH - 196;
  const y = VIEW_HEIGHT - 118;
  panel(ctx, x, y, 180, 102, 0.82);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), x + 126, y + 62);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('km/h', x + 172, y + 62);
  const ratio = Math.min(1, player.speed / player.carType.topSpeed);
  ctx.fillStyle = '#39404c';
  ctx.fillRect(x + 14, y + 78, 152, 10);
  ctx.fillStyle = ratio > 0.85 ? '#e2483d' : '#ffd23d';
  ctx.fillRect(x + 14, y + 78, 152 * ratio, 10);
}

export function drawMinimap(ctx, race) {
  const w = 224;
  const h = 168;
  const x = VIEW_WIDTH - w - 16;
  const y = 16;
  panel(ctx, x, y, w, h, 0.82);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(race.track.definition.name.toUpperCase(), x + 10, y + 18);
  drawTrackOutline(ctx, race.track, x + 10, y + 26, w - 20, h - 36);
  for (const car of race.cars) {
    const mx = x + 10 + (car.x / WORLD_WIDTH) * (w - 20);
    const my = y + 26 + (car.y / WORLD_HEIGHT) * (h - 36);
    ctx.fillStyle = car.color;
    ctx.strokeStyle = car.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.4)';
    ctx.lineWidth = car.isPlayer ? 2 : 1;
    ctx.beginPath();
    ctx.arc(mx, my, car.isPlayer ? 5 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawTrackOutline(ctx, track, x, y, w, h) {
  ctx.strokeStyle = '#e8edf2';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((sample, i) => {
    const px = x + (sample.x / WORLD_WIDTH) * w;
    const py = y + (sample.y / WORLD_HEIGHT) * h;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  const start = track.samples[0];
  ctx.fillStyle = '#ffd23d';
  ctx.fillRect(x + (start.x / WORLD_WIDTH) * w - 3, y + (start.y / WORLD_HEIGHT) * h - 3, 6, 6);
}

export function titleLayout() {
  return {
    carCards: CAR_CATALOGUE.map((car, i) => ({ id: car.id, x: 120 + i * 350, y: 300, w: 320, h: 190 })),
    trackCards: [
      { id: 'harbor', x: 260, y: 512, w: 340, h: 96 },
      { id: 'dunes', x: 680, y: 512, w: 340, h: 96 },
    ],
    startButton: { x: 490, y: 626, w: 300, h: 56 },
  };
}

export function drawTitleScreen(ctx, selection, tracks, timeSeconds) {
  ctx.fillStyle = 'rgba(10,14,22,0.88)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('TIDELINE GP', VIEW_WIDTH / 2, 108);
  ctx.fillStyle = '#e8edf2';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('8 cars · 3 laps · brake early, apex clean, drift loud', VIEW_WIDTH / 2, 146);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#aeb9c6';
  ctx.fillText('WASD / arrows drive · Space handbrake drift · R restart · P pause · mouse: hold to accelerate, move to steer', VIEW_WIDTH / 2, 178);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR CAR', VIEW_WIDTH / 2, 232);
  ctx.fillText('CHOOSE YOUR CIRCUIT', VIEW_WIDTH / 2, 506 - 14);
  const layout = titleLayout();
  layout.carCards.forEach((rect, i) => drawCarCard(ctx, rect, CAR_CATALOGUE[i], selection.carId === rect.id));
  layout.trackCards.forEach((rect, i) => drawTrackCard(ctx, rect, tracks[i], selection.trackId === rect.id));
  const pulse = 0.85 + 0.15 * Math.sin(timeSeconds * 4);
  ctx.fillStyle = `rgba(255,210,61,${pulse})`;
  roundRect(ctx, layout.startButton.x, layout.startButton.y, layout.startButton.w, layout.startButton.h, 12);
  ctx.fill();
  ctx.fillStyle = '#231a00';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START RACE', VIEW_WIDTH / 2, layout.startButton.y + 38);
  ctx.fillStyle = '#e8edf2';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO START', VIEW_WIDTH / 2, 706);
}

export function resultsLayout() {
  return { raceAgainButton: { x: 490, y: 596, w: 300, h: 54 } };
}

export function drawResultsScreen(ctx, race) {
  const ranked = computeRacePositions(race);
  const player = playerCar(race);
  ctx.fillStyle = 'rgba(10,14,22,0.78)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawCheckeredBand(ctx, 0, 54, VIEW_WIDTH, 26);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('FINISH', VIEW_WIDTH / 2, 140);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`You finished P${player.racePosition} of 8 · best lap ${formatTime(player.bestLapTime)}`, VIEW_WIDTH / 2, 178);
  const tableX = 340;
  const tableY = 204;
  panel(ctx, tableX, tableY, 600, 368, 0.92);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#aeb9c6';
  ctx.textAlign = 'left';
  ctx.fillText('POS', tableX + 24, tableY + 34);
  ctx.fillText('DRIVER', tableX + 84, tableY + 34);
  ctx.fillText('CAR', tableX + 300, tableY + 34);
  ctx.textAlign = 'right';
  ctx.fillText('TIME', tableX + 560, tableY + 34);
  ranked.forEach((car, i) => {
    const rowY = tableY + 66 + i * 38;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,61,0.16)';
      ctx.fillRect(tableX + 10, rowY - 24, 580, 34);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText(String(i + 1), tableX + 28, rowY);
    ctx.fillStyle = car.color;
    ctx.fillRect(tableX + 62, rowY - 15, 14, 14);
    ctx.fillStyle = car.isPlayer ? '#ffd23d' : '#ffffff';
    ctx.font = car.isPlayer ? '900 19px system-ui, sans-serif' : 'bold 18px system-ui, sans-serif';
    ctx.fillText(car.isPlayer ? 'YOU' : car.name, tableX + 84, rowY);
    ctx.fillStyle = '#c7d0dc';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(car.carType.name, tableX + 300, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `+${Math.max(0, Math.round((player.totalProgress - car.totalProgress) / 90))}s`, tableX + 560, rowY);
  });
  const button = resultsLayout().raceAgainButton;
  ctx.fillStyle = '#ffd23d';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.fillStyle = '#231a00';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RACE AGAIN (R)', VIEW_WIDTH / 2, button.y + 36);
}

export function drawPauseOverlay(ctx) {
  ctx.fillStyle = 'rgba(10,14,22,0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('P or Esc to resume · R to restart', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 32);
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
}

function drawTopLeftPanel(ctx, race, player, ranked) {
  panel(ctx, 16, 16, 300, 148, 0.82);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23d';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 32, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`POS ${player.racePosition}/8`, 190, 56);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#c7d0dc';
  ctx.fillText(`TIME ${formatTime(race.raceTime)}`, 32, 88);
  ctx.fillText(`LAST ${formatTime(player.lastLapTime)}`, 32, 114);
  ctx.fillText(`BEST ${formatTime(player.bestLapTime)}`, 170, 114);
  const leader = ranked[0];
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#8fa0b5';
  ctx.fillText(leader.isPlayer ? 'LEADER: YOU' : `LEADER: ${leader.name}`, 32, 140);
}

function drawRaceBanner(ctx, race) {
  if (!race.banner || race.raceTime > race.bannerUntil) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(10,14,22,0.85)';
  const y = 108;
  ctx.strokeText(race.banner, VIEW_WIDTH / 2, y);
  ctx.fillStyle = race.banner === 'GO!' ? '#2ecc71' : '#ffd23d';
  ctx.fillText(race.banner, VIEW_WIDTH / 2, y);
  ctx.restore();
}

function drawCountdownOverlay(ctx, race) {
  const number = Math.max(1, Math.ceil(race.countdown));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 120px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(10,14,22,0.85)';
  ctx.strokeText(String(number), VIEW_WIDTH / 2, 210);
  ctx.fillStyle = '#e2483d';
  ctx.fillText(String(number), VIEW_WIDTH / 2, 210);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Hold W or mouse to launch on green', VIEW_WIDTH / 2, 248);
  ctx.restore();
}

function drawOffTrackWarning(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = '#ff9d5c';
  ctx.fillText('OFF TRACK', VIEW_WIDTH / 2, VIEW_HEIGHT - 26);
  ctx.restore();
}

function drawDriftTag(ctx) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillStyle = '#7ee2ff';
  ctx.fillText('DRIFT!', 24, VIEW_HEIGHT - 26);
  ctx.restore();
}

function drawCarCard(ctx, rect, car, selected) {
  panel(ctx, rect.x, rect.y - 62, rect.w, rect.h, selected ? 0.95 : 0.72);
  if (selected) {
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 4;
    roundRect(ctx, rect.x, rect.y - 62, rect.w, rect.h, 12);
    ctx.stroke();
  }
  const fake = {
    x: rect.x + rect.w / 2, y: rect.y - 8, heading: 0, revShake: 0,
    carType: car, color: '#ffd23d', accent: '#3a2c00', isPlayer: false,
  };
  drawCarSilhouette(ctx, fake, 2.1);
  ctx.textAlign = 'center';
  ctx.fillStyle = selected ? '#ffd23d' : '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(car.name.toUpperCase(), rect.x + rect.w / 2, rect.y + 44);
  ctx.fillStyle = '#aeb9c6';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(car.blurb, rect.x + rect.w / 2, rect.y + 66);
  const stats = [['SPD', car.stats.speed], ['ACC', car.stats.accel], ['GRP', car.stats.grip], ['DRF', car.stats.drift]];
  stats.forEach(([label, value], i) => {
    const sx = rect.x + 34 + i * 70;
    ctx.fillStyle = '#8fa0b5';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, sx + 14, rect.y + 90);
    for (let b = 0; b < 5; b++) {
      ctx.fillStyle = b < value ? '#ffd23d' : '#39404c';
      ctx.fillRect(sx + b * 7, rect.y + 96, 5, 10);
    }
  });
}

function drawTrackCard(ctx, rect, track, selected) {
  panel(ctx, rect.x, rect.y, rect.w, rect.h, selected ? 0.95 : 0.72);
  if (selected) {
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 4;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.stroke();
  }
  drawTrackOutline(ctx, track, rect.x + 14, rect.y + 12, 110, 72);
  ctx.textAlign = 'left';
  ctx.fillStyle = selected ? '#ffd23d' : '#ffffff';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(track.definition.name, rect.x + 140, rect.y + 38);
  ctx.fillStyle = '#aeb9c6';
  ctx.font = '13px system-ui, sans-serif';
  wrapText(ctx, track.definition.tagline, rect.x + 140, rect.y + 60, 186, 16);
}

function drawCheckeredBand(ctx, x, y, w, h) {
  const cell = 16;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i * cell < w; i++) {
      ctx.fillStyle = (i + row) % 2 === 0 ? '#f6f2ea' : '#171a1f';
      ctx.fillRect(x + i * cell, y + row * (h / 2), cell, h / 2);
    }
  }
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(13,18,28,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cursorY);
}
