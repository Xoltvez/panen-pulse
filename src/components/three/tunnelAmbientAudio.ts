import type { TunnelWeatherMode } from './buildLeafTunnel';

/**
 * Studio-grade procedural Web Audio API soundscape for the 3D Leaf Inspection Tunnel.
 * Zero external audio files — synthesizes stereo greenhouse reverb, organic rustling
 * highland wind, 3 Indonesian highland bird species (thrush, sunbird trill, distant dove),
 * subtle irrigation water droplets, evening cricket chirp bursts, 3-layer greenhouse roof
 * rainfall with individual droplet patters, and multi-stage rolling valley thunder.
 */
export interface TunnelAmbientAudioController {
  setEnabled: (enabled: boolean) => void;
  setActive: (active: boolean) => void;
  isEnabled: () => boolean;
  setWeather: (mode: TunnelWeatherMode) => void;
  unlockFromGesture: () => void;
  triggerThunder: () => void;
  triggerPhoneFocus: () => void;
  triggerScanSweep: () => void;
  triggerLeafFlip: () => void;
  triggerScanComplete: () => void;
  dispose: () => void;
}

function createNoiseBuffer(
  ctx: AudioContext,
  kind: 'pink' | 'brown' | 'white',
  seconds = 5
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
      if (kind === 'white') {
        out[i] = white * 0.25;
      } else if (kind === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.048;
        b6 = white * 0.115926;
      } else {
        lastBrown = (lastBrown + 0.02 * white) / 1.02;
        out[i] = lastBrown * 2.5;
      }
    }
  }

  return buffer;
}

/** Short stereo outdoor-greenhouse acoustic impulse response for natural depth. */
function createGreenhouseReverbBuffer(ctx: AudioContext): AudioBuffer {
  const seconds = 1.15;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const decay = Math.pow(1 - t, 2.8);
      const raw = (Math.random() * 2 - 1) * decay;
      // Gentle damping so reflections sound like open foliage & arched film, not metallic tin
      lp = lp * 0.62 + raw * 0.38;
      out[i] = lp * 0.55;
    }
  }
  return buffer;
}

export function createTunnelAmbientAudio(): TunnelAmbientAudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let reverbSend: GainNode | null = null;
  let windLowGain: GainNode | null = null;
  let windRustleGain: GainNode | null = null;
  let windRustleFilter: BiquadFilterNode | null = null;
  let rainWashGain: GainNode | null = null;
  let rainRoofGain: GainNode | null = null;
  let rainSparkleGain: GainNode | null = null;

  let birdTimerId: number | null = null;
  let dropletTimerId: number | null = null;
  let cricketTimerId: number | null = null;
  let raindropTimerId: number | null = null;

  let enabled = true; // Auto-on by default
  let active = false;
  let disposed = false;
  let weather: TunnelWeatherMode = 'cerah';

  const shouldSound = () => enabled && active && !disposed;

  const connectPanned = (node: AudioNode, pan: number, reverbAmount = 0.28) => {
    if (!ctx || !masterGain) return;
    const clampedPan = Math.max(-0.9, Math.min(0.9, pan));
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      node.connect(panner);
      panner.connect(masterGain);
      if (reverbSend && reverbAmount > 0) {
        const send = ctx.createGain();
        send.gain.value = reverbAmount;
        panner.connect(send);
        send.connect(reverbSend);
      }
    } else {
      node.connect(masterGain);
      if (reverbSend && reverbAmount > 0) {
        const send = ctx.createGain();
        send.gain.value = reverbAmount;
        node.connect(send);
        send.connect(reverbSend);
      }
    }
  };

  const applyMasterVolume = () => {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    if (shouldSound()) {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.88, now, 0.28);
    } else {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }
  };

  const applyWeatherMix = () => {
    if (
      !ctx ||
      !windLowGain ||
      !windRustleGain ||
      !windRustleFilter ||
      !rainWashGain ||
      !rainRoofGain ||
      !rainSparkleGain
    ) {
      return;
    }
    const now = ctx.currentTime;
    const tau = 0.42;

    if (weather === 'cerah') {
      windLowGain.gain.setTargetAtTime(0.11, now, tau);
      windRustleGain.gain.setTargetAtTime(0.14, now, tau);
      windRustleFilter.frequency.setTargetAtTime(680, now, tau);
      rainWashGain.gain.setTargetAtTime(0.0001, now, 0.25);
      rainRoofGain.gain.setTargetAtTime(0.0001, now, 0.25);
      rainSparkleGain.gain.setTargetAtTime(0.0001, now, 0.25);
    } else if (weather === 'senja') {
      windLowGain.gain.setTargetAtTime(0.09, now, tau);
      windRustleGain.gain.setTargetAtTime(0.11, now, tau);
      windRustleFilter.frequency.setTargetAtTime(520, now, tau);
      rainWashGain.gain.setTargetAtTime(0.0001, now, 0.25);
      rainRoofGain.gain.setTargetAtTime(0.0001, now, 0.25);
      rainSparkleGain.gain.setTargetAtTime(0.0001, now, 0.25);
    } else if (weather === 'hujan') {
      windLowGain.gain.setTargetAtTime(0.22, now, tau);
      windRustleGain.gain.setTargetAtTime(0.24, now, tau);
      windRustleFilter.frequency.setTargetAtTime(860, now, tau);
      rainWashGain.gain.setTargetAtTime(0.32, now, tau);
      rainRoofGain.gain.setTargetAtTime(0.26, now, tau);
      rainSparkleGain.gain.setTargetAtTime(0.13, now, tau);
    } else {
      // petir
      windLowGain.gain.setTargetAtTime(0.34, now, tau);
      windRustleGain.gain.setTargetAtTime(0.36, now, tau);
      windRustleFilter.frequency.setTargetAtTime(1040, now, tau);
      rainWashGain.gain.setTargetAtTime(0.46, now, tau);
      rainRoofGain.gain.setTargetAtTime(0.38, now, tau);
      rainSparkleGain.gain.setTargetAtTime(0.2, now, tau);
    }
  };

  /** Synthesizes 3 realistic Indonesian highland bird species with FM syrinx vibrato & stereo depth. */
  const playRealisticBird = () => {
    if (!ctx || !shouldSound() || ctx.state !== 'running') return;
    if (weather === 'hujan' || weather === 'petir') return;

    const now = ctx.currentTime;
    const roll = Math.random();
    const pan = (Math.random() - 0.5) * 1.6;
    const distance = 0.55 + Math.random() * 0.45; // 1 = closer, 0.55 = farther in valley

    const voiceOut = ctx.createBiquadFilter();
    voiceOut.type = 'lowpass';
    voiceOut.frequency.value = 2400 + distance * 4200;
    connectPanned(voiceOut, pan, 0.35 + (1 - distance) * 0.35);

    if (roll < 0.48) {
      // Species A: Highland Thrush / Kutilang melodic 3-note liquid phrase
      const phrase = 3 + (Math.random() > 0.55 ? 1 : 0);
      const root = 2500 + Math.random() * 900;
      for (let i = 0; i < phrase; i++) {
        const t0 = now + i * (0.14 + Math.random() * 0.06);
        const dur = 0.1 + Math.random() * 0.08;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const vib = ctx.createOscillator();
        const vibGain = ctx.createGain();
        const env = ctx.createGain();
        const otGain = ctx.createGain();

        osc.type = 'sine';
        overtone.type = 'sine';
        const fStart = root * (0.88 + Math.random() * 0.28);
        const fPeak = fStart * (i % 2 === 0 ? 1.28 : 0.78);
        osc.frequency.setValueAtTime(fStart, t0);
        osc.frequency.exponentialRampToValueAtTime(fPeak, t0 + dur * 0.65);
        osc.frequency.exponentialRampToValueAtTime(fStart * 1.04, t0 + dur);

        overtone.frequency.setValueAtTime(fStart * 2, t0);
        overtone.frequency.exponentialRampToValueAtTime(fPeak * 2, t0 + dur * 0.65);
        otGain.gain.value = 0.14;

        vib.frequency.value = 24 + Math.random() * 10;
        vibGain.gain.value = 45;
        vib.connect(vibGain);
        vibGain.connect(osc.frequency);

        const amp = (weather === 'senja' ? 0.022 : 0.036) * distance;
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(amp, t0 + 0.016);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(env);
        overtone.connect(otGain);
        otGain.connect(env);
        env.connect(voiceOut);

        osc.start(t0);
        overtone.start(t0);
        vib.start(t0);
        osc.stop(t0 + dur + 0.02);
        overtone.stop(t0 + dur + 0.02);
        vib.stop(t0 + dur + 0.02);
      }
    } else if (roll < 0.78) {
      // Species B: Sunbird sparkling high trill
      const chirps = 4 + Math.floor(Math.random() * 3);
      const base = 3600 + Math.random() * 900;
      for (let i = 0; i < chirps; i++) {
        const t0 = now + i * 0.068;
        const dur = 0.052;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * 1.12, t0);
        osc.frequency.exponentialRampToValueAtTime(base * 0.86, t0 + dur);
        const amp = (weather === 'senja' ? 0.016 : 0.026) * distance;
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(amp, t0 + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(env);
        env.connect(voiceOut);
        osc.start(t0);
        osc.stop(t0 + dur + 0.015);
      }
    } else {
      // Species C: Distant highland dove (Tekukur) soft warm 3-beat coo
      const beats = [
        { off: 0, dur: 0.24, f0: 510, f1: 585 },
        { off: 0.32, dur: 0.14, f0: 575, f1: 545 },
        { off: 0.52, dur: 0.34, f0: 550, f1: 485 },
      ];
      beats.forEach((b) => {
        const t0 = now + b.off;
        const osc = ctx!.createOscillator();
        const env = ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(b.f0, t0);
        osc.frequency.exponentialRampToValueAtTime(b.f1, t0 + b.dur);
        const amp = 0.024 * distance;
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(amp, t0 + 0.045);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + b.dur);
        osc.connect(env);
        env.connect(voiceOut);
        osc.start(t0);
        osc.stop(t0 + b.dur + 0.03);
      });
    }
  };

  /** Authentic greenhouse water-droplet / drip-line "plip" acoustics. */
  const playWaterDroplet = () => {
    if (!ctx || !shouldSound() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    const f0 = 780 + Math.random() * 520;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.35, now + 0.028);
    const amp = weather === 'hujan' || weather === 'petir' ? 0.018 : 0.012;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(env);
    connectPanned(env, (Math.random() - 0.5) * 1.3, 0.45);
    osc.start(now);
    osc.stop(now + 0.05);
  };

  /** Authentic rhythmic evening highland cricket stridulation burst (Senja mode). */
  const playCricketBurst = () => {
    if (!ctx || !shouldSound() || ctx.state !== 'running') return;
    if (weather !== 'senja') return;

    const now = ctx.currentTime;
    const pulses = 3 + Math.floor(Math.random() * 3);
    const freq = 4050 + Math.random() * 480;
    const pan = (Math.random() - 0.5) * 1.5;

    for (let i = 0; i < pulses; i++) {
      const t0 = now + i * 0.052;
      const dur = 0.032;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.014, t0 + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(env);
      connectPanned(env, pan, 0.25);
      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    }
  };

  /** Individual crisp raindrop taps on taut greenhouse roof plastic during Hujan / Petir. */
  const playRoofRaindropTap = () => {
    if (!ctx || !shouldSound() || ctx.state !== 'running') return;
    if (weather !== 'hujan' && weather !== 'petir') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    const base = 1100 + Math.random() * 1800;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.48, now + 0.016);
    const amp = weather === 'petir' ? 0.022 : 0.015;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    osc.connect(env);
    connectPanned(env, (Math.random() - 0.5) * 1.8, 0.22);
    osc.start(now);
    osc.stop(now + 0.028);
  };

  const scheduleLoops = () => {
    const loopBirds = () => {
      if (disposed) return;
      birdTimerId = window.setTimeout(() => {
        playRealisticBird();
        loopBirds();
      }, 1700 + Math.random() * 2900);
    };
    const loopDroplets = () => {
      if (disposed) return;
      dropletTimerId = window.setTimeout(() => {
        playWaterDroplet();
        loopDroplets();
      }, 1400 + Math.random() * 2600);
    };
    const loopCrickets = () => {
      if (disposed) return;
      cricketTimerId = window.setTimeout(() => {
        playCricketBurst();
        loopCrickets();
      }, 900 + Math.random() * 1400);
    };
    const loopRainTaps = () => {
      if (disposed) return;
      raindropTimerId = window.setTimeout(() => {
        playRoofRaindropTap();
        loopRainTaps();
      }, weather === 'petir' ? 95 + Math.random() * 130 : 150 + Math.random() * 220);
    };
    loopBirds();
    loopDroplets();
    loopCrickets();
    loopRainTaps();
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

    // Stereo greenhouse reverb bus
    const convolver = ctx.createConvolver();
    convolver.buffer = createGreenhouseReverbBuffer(ctx);
    reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.55;
    reverbSend.connect(convolver);
    convolver.connect(masterGain);

    const pinkBuf = createNoiseBuffer(ctx, 'pink', 5);
    const brownBuf = createNoiseBuffer(ctx, 'brown', 5);
    const whiteBuf = createNoiseBuffer(ctx, 'white', 4);

    // 1A. Warm valley wind floor
    const windLowSrc = ctx.createBufferSource();
    windLowSrc.buffer = brownBuf;
    windLowSrc.loop = true;
    const windLowFilter = ctx.createBiquadFilter();
    windLowFilter.type = 'lowpass';
    windLowFilter.frequency.value = 260;
    const windLowLfo = ctx.createOscillator();
    const windLowLfoGain = ctx.createGain();
    windLowLfo.frequency.value = 0.11;
    windLowLfoGain.gain.value = 85;
    windLowLfo.connect(windLowLfoGain);
    windLowLfoGain.connect(windLowFilter.frequency);
    windLowLfo.start();
    windLowGain = ctx.createGain();
    windLowGain.gain.value = 0.11;
    windLowSrc.connect(windLowFilter);
    windLowFilter.connect(windLowGain);
    windLowGain.connect(masterGain);
    windLowSrc.start();

    // 1B. Crisp rustling tree & tomato foliage gusts
    const windRustleSrc = ctx.createBufferSource();
    windRustleSrc.buffer = pinkBuf;
    windRustleSrc.loop = true;
    windRustleFilter = ctx.createBiquadFilter();
    windRustleFilter.type = 'bandpass';
    windRustleFilter.frequency.value = 680;
    windRustleFilter.Q.value = 0.95;
    const rustleLfo = ctx.createOscillator();
    const rustleLfoGain = ctx.createGain();
    rustleLfo.frequency.value = 0.21;
    rustleLfoGain.gain.value = 220;
    rustleLfo.connect(rustleLfoGain);
    rustleLfoGain.connect(windRustleFilter.frequency);
    rustleLfo.start();
    windRustleGain = ctx.createGain();
    windRustleGain.gain.value = 0.14;
    windRustleSrc.connect(windRustleFilter);
    windRustleFilter.connect(windRustleGain);
    windRustleGain.connect(masterGain);
    windRustleSrc.start();

    // 2A. Distant valley rainfall wash
    const rainWashSrc = ctx.createBufferSource();
    rainWashSrc.buffer = brownBuf;
    rainWashSrc.loop = true;
    const rainWashFilter = ctx.createBiquadFilter();
    rainWashFilter.type = 'lowpass';
    rainWashFilter.frequency.value = 950;
    rainWashGain = ctx.createGain();
    rainWashGain.gain.value = 0.0001;
    rainWashSrc.connect(rainWashFilter);
    rainWashFilter.connect(rainWashGain);
    rainWashGain.connect(masterGain);
    rainWashSrc.start();

    // 2B. Polycarbonate greenhouse roof rainfall body
    const rainRoofSrc = ctx.createBufferSource();
    rainRoofSrc.buffer = pinkBuf;
    rainRoofSrc.loop = true;
    const rainRoofFilter = ctx.createBiquadFilter();
    rainRoofFilter.type = 'bandpass';
    rainRoofFilter.frequency.value = 1850;
    rainRoofFilter.Q.value = 0.55;
    rainRoofGain = ctx.createGain();
    rainRoofGain.gain.value = 0.0001;
    rainRoofSrc.connect(rainRoofFilter);
    rainRoofFilter.connect(rainRoofGain);
    rainRoofGain.connect(masterGain);
    rainRoofSrc.start();

    // 2C. Fine mist & droplet high sparkle
    const rainSparkleSrc = ctx.createBufferSource();
    rainSparkleSrc.buffer = whiteBuf;
    rainSparkleSrc.loop = true;
    const rainSparkleFilter = ctx.createBiquadFilter();
    rainSparkleFilter.type = 'highpass';
    rainSparkleFilter.frequency.value = 4600;
    rainSparkleGain = ctx.createGain();
    rainSparkleGain.gain.value = 0.0001;
    rainSparkleSrc.connect(rainSparkleFilter);
    rainSparkleFilter.connect(rainSparkleGain);
    rainSparkleGain.connect(masterGain);
    rainSparkleSrc.start();

    applyWeatherMix();
    applyMasterVolume();
    scheduleLoops();
  };

  const tryStartOrResume = () => {
    if (!shouldSound()) return;
    ensureGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          applyWeatherMix();
          applyMasterVolume();
          if (weather === 'cerah' || weather === 'senja') {
            window.setTimeout(() => playRealisticBird(), 320);
          }
        })
        .catch(() => undefined);
    } else {
      applyWeatherMix();
      applyMasterVolume();
    }
  };

  const setEnabled = (next: boolean) => {
    if (disposed) return;
    enabled = next;
    if (next) {
      tryStartOrResume();
    } else {
      applyMasterVolume();
    }
  };

  const setActive = (next: boolean) => {
    if (disposed) return;
    const wasActive = active;
    active = next;
    if (next && enabled) {
      tryStartOrResume();
      if (!wasActive && ctx && ctx.state === 'running' && (weather === 'cerah' || weather === 'senja')) {
        window.setTimeout(() => playRealisticBird(), 400);
      }
    } else {
      applyMasterVolume();
    }
  };

  const setWeather = (mode: TunnelWeatherMode) => {
    weather = mode;
    applyWeatherMix();
  };

  const unlockFromGesture = () => {
    if (!shouldSound()) return;
    tryStartOrResume();
  };

  /** Multi-stage realistic thunder: sharp initial sky crack + deep rolling valley sub-bass rumble. */
  const triggerThunder = () => {
    if (!ctx || !masterGain || !shouldSound() || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const pan = (Math.random() - 0.5) * 1.0;

    // Stage 1: Crisp atmospheric lightning crack
    const crackBuf = createNoiseBuffer(ctx, 'pink', 0.8);
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = crackBuf;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1150, now);
    crackFilter.frequency.exponentialRampToValueAtTime(210, now + 0.55);
    crackFilter.Q.value = 0.8;
    const crackEnv = ctx.createGain();
    crackEnv.gain.setValueAtTime(0.001, now);
    crackEnv.gain.linearRampToValueAtTime(0.45, now + 0.025);
    crackEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackEnv);
    connectPanned(crackEnv, pan, 0.5);
    crackSrc.start(now);
    crackSrc.stop(now + 0.7);

    // Stage 2: Deep rolling mountain valley sub-bass thunder
    const rumbleBuf = createNoiseBuffer(ctx, 'brown', 4.2);
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = rumbleBuf;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(340, now + 0.08);
    rumbleFilter.frequency.exponentialRampToValueAtTime(68, now + 3.6);
    const rumbleEnv = ctx.createGain();
    rumbleEnv.gain.setValueAtTime(0.001, now + 0.06);
    rumbleEnv.gain.linearRampToValueAtTime(0.74, now + 0.16);
    rumbleEnv.gain.exponentialRampToValueAtTime(0.28, now + 0.72);
    rumbleEnv.gain.linearRampToValueAtTime(0.46, now + 1.15);
    rumbleEnv.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);
    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleEnv);
    connectPanned(rumbleEnv, pan * 0.6, 0.65);
    rumbleSrc.start(now + 0.05);
    rumbleSrc.stop(now + 4.0);
  };

  /** Crisp smartphone autofocus micro-tick + soft optical lock chime when raising phone at a station. */
  const triggerPhoneFocus = () => {
    if (!ctx || !masterGain || !shouldSound() || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Tiny camera lens focus click
    const tickOsc = ctx.createOscillator();
    const tickEnv = ctx.createGain();
    tickOsc.type = 'triangle';
    tickOsc.frequency.setValueAtTime(1650, now);
    tickOsc.frequency.exponentialRampToValueAtTime(520, now + 0.022);
    tickEnv.gain.setValueAtTime(0.0001, now);
    tickEnv.gain.linearRampToValueAtTime(0.032, now + 0.004);
    tickEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    tickOsc.connect(tickEnv);
    connectPanned(tickEnv, 0.25, 0.12);
    tickOsc.start(now);
    tickOsc.stop(now + 0.035);

    // Subtle soft lock chirp
    const lockOsc = ctx.createOscillator();
    const lockEnv = ctx.createGain();
    lockOsc.type = 'sine';
    lockOsc.frequency.setValueAtTime(1180, now + 0.055);
    lockOsc.frequency.exponentialRampToValueAtTime(1560, now + 0.14);
    lockEnv.gain.setValueAtTime(0.0001, now + 0.055);
    lockEnv.gain.linearRampToValueAtTime(0.026, now + 0.075);
    lockEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    lockOsc.connect(lockEnv);
    connectPanned(lockEnv, 0.25, 0.24);
    lockOsc.start(now + 0.055);
    lockOsc.stop(now + 0.21);
  };

  /** Smooth optical laser-line scanning shimmer synchronized with the phone's green scan beam. */
  const triggerScanSweep = () => {
    if (!ctx || !masterGain || !shouldSound() || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(620, now);
    osc1.frequency.exponentialRampToValueAtTime(1240, now + 0.24);
    osc1.frequency.exponentialRampToValueAtTime(760, now + 0.52);

    osc2.frequency.setValueAtTime(1240, now);
    osc2.frequency.exponentialRampToValueAtTime(2480, now + 0.24);
    osc2.frequency.exponentialRampToValueAtTime(1520, now + 0.52);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 2.2;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.22;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.022, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

    osc1.connect(filter);
    osc2.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);
    connectPanned(env, 0.22, 0.3);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.56);
    osc2.stop(now + 0.56);
  };

  /** Soft botanical leaf-rustle whoosh when the specimen leaf flips to inspect its underside. */
  const triggerLeafFlip = () => {
    if (!ctx || !masterGain || !shouldSound() || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const buf = createNoiseBuffer(ctx, 'pink', 0.35);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(780, now + 0.28);
    filter.Q.value = 1.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.095, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

    src.connect(filter);
    filter.connect(env);
    connectPanned(env, 0.0, 0.2);
    src.start(now);
    src.stop(now + 0.32);
  };

  /** Clean Apple-style 2-note crystalline scan confirmation chime when a leaf scan completes. */
  const triggerScanComplete = () => {
    if (!ctx || !masterGain || !shouldSound() || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const notes = [
      { freq: 1318.5, start: now, dur: 0.16, peak: 0.032 }, // E6
      { freq: 1975.5, start: now + 0.085, dur: 0.28, peak: 0.036 }, // B6
    ];
    notes.forEach((n) => {
      const osc = ctx!.createOscillator();
      const env = ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, n.start);
      env.gain.setValueAtTime(0.0001, n.start);
      env.gain.linearRampToValueAtTime(n.peak, n.start + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, n.start + n.dur);
      osc.connect(env);
      connectPanned(env, 0.25, 0.32);
      osc.start(n.start);
      osc.stop(n.start + n.dur + 0.02);
    });
  };

  const dispose = () => {
    disposed = true;
    enabled = false;
    active = false;
    [birdTimerId, dropletTimerId, cricketTimerId, raindropTimerId].forEach((id) => {
      if (id !== null) window.clearTimeout(id);
    });
    birdTimerId = null;
    dropletTimerId = null;
    cricketTimerId = null;
    raindropTimerId = null;
    if (ctx) {
      void ctx.close().catch(() => undefined);
      ctx = null;
    }
    masterGain = null;
    reverbSend = null;
    windLowGain = null;
    windRustleGain = null;
    windRustleFilter = null;
    rainWashGain = null;
    rainRoofGain = null;
    rainSparkleGain = null;
  };

  return {
    setEnabled,
    setActive,
    isEnabled: () => enabled,
    setWeather,
    unlockFromGesture,
    triggerThunder,
    triggerPhoneFocus,
    triggerScanSweep,
    triggerLeafFlip,
    triggerScanComplete,
    dispose,
  };
}
