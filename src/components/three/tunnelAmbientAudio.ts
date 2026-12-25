import type { TunnelWeatherMode } from './buildLeafTunnel';

/**
 * Zero-asset procedural Web Audio API soundscape for the 3D Leaf Inspection Tunnel.
 * Generates organic highland wind, tropical songbirds, evening crickets, greenhouse
 * rainfall on polycarbonate roof, and synchronized deep rolling thunder.
 */
export interface TunnelAmbientAudioController {
  setEnabled: (enabled: boolean) => void;
  isEnabled: () => boolean;
  setWeather: (mode: TunnelWeatherMode) => void;
  triggerThunder: () => void;
  dispose: () => void;
}

function createNoiseBuffer(
  ctx: AudioContext,
  kind: 'pink' | 'brown',
  seconds = 4
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let lastBrown = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      } else {
        lastBrown = (lastBrown + 0.02 * white) / 1.02;
        out[i] = lastBrown * 2.4;
      }
    }
  }

  return buffer;
}

export function createTunnelAmbientAudio(): TunnelAmbientAudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let windGain: GainNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let rainGain: GainNode | null = null;
  let rainHighGain: GainNode | null = null;
  let cricketGain: GainNode | null = null;
  let birdTimerId: number | null = null;
  let enabled = false;
  let disposed = false;
  let weather: TunnelWeatherMode = 'cerah';

  const applyWeatherMix = () => {
    if (!ctx || !windGain || !windFilter || !rainGain || !rainHighGain || !cricketGain) {
      return;
    }
    const now = ctx.currentTime;
    const ramp = 0.85;

    if (weather === 'cerah') {
      windGain.gain.setTargetAtTime(0.16, now, ramp * 0.4);
      windFilter.frequency.setTargetAtTime(420, now, ramp * 0.4);
      rainGain.gain.setTargetAtTime(0.0001, now, ramp * 0.3);
      rainHighGain.gain.setTargetAtTime(0.0001, now, ramp * 0.3);
      cricketGain.gain.setTargetAtTime(0.0001, now, ramp * 0.3);
    } else if (weather === 'senja') {
      windGain.gain.setTargetAtTime(0.13, now, ramp * 0.4);
      windFilter.frequency.setTargetAtTime(340, now, ramp * 0.4);
      rainGain.gain.setTargetAtTime(0.0001, now, ramp * 0.3);
      rainHighGain.gain.setTargetAtTime(0.0001, now, ramp * 0.3);
      cricketGain.gain.setTargetAtTime(0.032, now, ramp * 0.5);
    } else if (weather === 'hujan') {
      windGain.gain.setTargetAtTime(0.24, now, ramp * 0.4);
      windFilter.frequency.setTargetAtTime(520, now, ramp * 0.4);
      rainGain.gain.setTargetAtTime(0.32, now, ramp * 0.4);
      rainHighGain.gain.setTargetAtTime(0.14, now, ramp * 0.4);
      cricketGain.gain.setTargetAtTime(0.0001, now, ramp * 0.3);
    } else {
      // petir
      windGain.gain.setTargetAtTime(0.36, now, ramp * 0.4);
      windFilter.frequency.setTargetAtTime(640, now, ramp * 0.4);
      rainGain.gain.setTargetAtTime(0.46, now, ramp * 0.4);
      rainHighGain.gain.setTargetAtTime(0.22, now, ramp * 0.4);
      cricketGain.gain.setTargetAtTime(0.0001, now, ramp * 0.3);
    }
  };

  /** Synthesizes a natural melodic 2-3 note tropical highland bird chirp with stereo pan. */
  const playSongbirdChirp = () => {
    if (!ctx || !masterGain || !enabled || disposed) return;
    if (weather === 'hujan' || weather === 'petir') return;

    const now = ctx.currentTime;
    const notes = weather === 'senja' ? 2 : 2 + Math.floor(Math.random() * 2);
    const baseFreq = weather === 'senja' ? 2350 + Math.random() * 550 : 2850 + Math.random() * 1150;
    const panVal = (Math.random() - 0.5) * 1.4;

    const panner =
      typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-0.85, Math.min(0.85, panVal));
      panner.connect(masterGain);
    }
    const dest: AudioNode = panner ?? masterGain;

    for (let n = 0; n < notes; n++) {
      const start = now + n * (0.14 + Math.random() * 0.08);
      const dur = 0.09 + Math.random() * 0.08;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';

      const f0 = baseFreq * (0.94 + Math.random() * 0.18);
      const f1 = f0 * (n % 2 === 0 ? 1.24 : 0.84);
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + dur * 0.72);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.06, start + dur);

      const peak = weather === 'senja' ? 0.026 : 0.038;
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(peak, start + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(env);
      env.connect(dest);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
  };

  const scheduleNextBird = () => {
    if (disposed) return;
    if (birdTimerId !== null) window.clearTimeout(birdTimerId);
    const delayMs = 2400 + Math.random() * 3800;
    birdTimerId = window.setTimeout(() => {
      playSongbirdChirp();
      scheduleNextBird();
    }, delayMs);
  };

  const ensureGraph = () => {
    if (ctx || disposed) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(ctx.destination);

    const pinkBuf = createNoiseBuffer(ctx, 'pink', 4);
    const brownBuf = createNoiseBuffer(ctx, 'brown', 4);

    // 1. Highland breeze rustling greenhouse foliage (LFO-swept bandpass pink noise)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 1.4;

    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.frequency.value = 0.16;
    windLfoGain.gain.value = 135;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    windGain = ctx.createGain();
    windGain.gain.value = 0.16;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSrc.start();

    // 2. Rain on polycarbonate roof (warm low-mid body + crisp droplet patter sheen)
    const rainBodySrc = ctx.createBufferSource();
    rainBodySrc.buffer = brownBuf;
    rainBodySrc.loop = true;
    const rainBodyFilter = ctx.createBiquadFilter();
    rainBodyFilter.type = 'lowpass';
    rainBodyFilter.frequency.value = 1150;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    rainBodySrc.connect(rainBodyFilter);
    rainBodyFilter.connect(rainGain);
    rainGain.connect(masterGain);
    rainBodySrc.start();

    const rainHighSrc = ctx.createBufferSource();
    rainHighSrc.buffer = pinkBuf;
    rainHighSrc.loop = true;
    const rainHighFilter = ctx.createBiquadFilter();
    rainHighFilter.type = 'bandpass';
    rainHighFilter.frequency.value = 3400;
    rainHighFilter.Q.value = 0.7;
    rainHighGain = ctx.createGain();
    rainHighGain.gain.value = 0.0001;
    rainHighSrc.connect(rainHighFilter);
    rainHighFilter.connect(rainHighGain);
    rainHighGain.connect(masterGain);
    rainHighSrc.start();

    // 3. Soft evening highland cricket chorus (Senja mode)
    const cricketOsc = ctx.createOscillator();
    cricketOsc.type = 'sine';
    cricketOsc.frequency.value = 4320;
    const cricketPulse = ctx.createOscillator();
    cricketPulse.frequency.value = 18;
    const cricketPulseDepth = ctx.createGain();
    cricketPulseDepth.gain.value = 0.5;
    const cricketMod = ctx.createGain();
    cricketMod.gain.value = 0.5;
    cricketPulse.connect(cricketPulseDepth);
    cricketPulseDepth.connect(cricketMod.gain);
    cricketGain = ctx.createGain();
    cricketGain.gain.value = 0.0001;
    cricketOsc.connect(cricketMod);
    cricketMod.connect(cricketGain);
    cricketGain.connect(masterGain);
    cricketOsc.start();
    cricketPulse.start();

    applyWeatherMix();
    scheduleNextBird();
  };

  const setEnabled = (next: boolean) => {
    if (disposed) return;
    enabled = next;
    if (next) {
      ensureGraph();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      if (ctx && masterGain) {
        applyWeatherMix();
        masterGain.gain.setTargetAtTime(0.85, ctx.currentTime, 0.25);
        // Immediate gentle welcome chirp in sunny/sunset mode so user hears life right away!
        if (weather === 'cerah' || weather === 'senja') {
          window.setTimeout(() => playSongbirdChirp(), 350);
        }
      }
    } else if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.18);
    }
  };

  const setWeather = (mode: TunnelWeatherMode) => {
    weather = mode;
    applyWeatherMix();
  };

  const triggerThunder = () => {
    if (!ctx || !masterGain || !enabled || disposed) return;
    if (ctx.state === 'suspended') return;

    const now = ctx.currentTime;
    const buf = createNoiseBuffer(ctx, 'brown', 3.4);
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(85, now + 2.6);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.62, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.24, now + 0.45);
    env.gain.linearRampToValueAtTime(0.36, now + 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);

    src.connect(filter);
    filter.connect(env);
    env.connect(masterGain);
    src.start(now);
    src.stop(now + 3.2);
  };

  const dispose = () => {
    disposed = true;
    enabled = false;
    if (birdTimerId !== null) {
      window.clearTimeout(birdTimerId);
      birdTimerId = null;
    }
    if (ctx) {
      void ctx.close().catch(() => undefined);
      ctx = null;
    }
    masterGain = null;
    windGain = null;
    windFilter = null;
    rainGain = null;
    rainHighGain = null;
    cricketGain = null;
  };

  return {
    setEnabled,
    isEnabled: () => enabled,
    setWeather,
    triggerThunder,
    dispose,
  };
}
