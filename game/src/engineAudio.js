// Synthesised WebAudio sound: an engine hum whose pitch follows road speed,
// tyre-skid noise while drifting, countdown beeps, scrape ticks and a finish
// jingle. Everything is generated in code; there are no audio files.

export function createEngineAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;
  let started = false;

  function ensureContext() {
    if (ctx) return true;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      ctx = new AudioCtor();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band).connect(skidGain).connect(ctx.destination);
      noise.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  return {
    unlock() {
      if (ensureContext() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    update(speedRatio, drifting, racing) {
      if (!started) return;
      const now = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 190, now, 0.05);
      engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0, now, 0.08);
      skidGain.gain.setTargetAtTime(drifting ? 0.06 : 0, now, 0.04);
    },
    beep(high) {
      if (!ensureContext()) return;
      playTone(ctx, high ? 880 : 440, high ? 0.35 : 0.16, 0.08);
    },
    scrape() {
      if (!ensureContext()) return;
      playTone(ctx, 2100, 0.05, 0.03);
    },
    finishJingle() {
      if (!ensureContext()) return;
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => playTone(ctx, freq, 0.22, 0.07), i * 130);
      });
    },
  };
}

function playTone(ctx, frequency, seconds, volume) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}
