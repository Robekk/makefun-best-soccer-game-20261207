// All sound is synthesized with WebAudio — no audio files, no network.
// Kick thump, whistle, crowd roar, goal jingle and a quiet harbour-town
// bassline that hums under the match. Everything is guarded: if the
// AudioContext cannot start (headless screenshots), the game stays silent.
export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdSource = null;
  let musicTimer = null;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      startCrowdBed();
      startMusic();
      return true;
    } catch {
      return false;
    }
  }

  /** Resume on the first user gesture; safe to call often. */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    started = true;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq, when = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  /** Looping crowd murmur: filtered noise, kept very low. */
  function startCrowdBed() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    crowdSource = ctx.createBufferSource();
    crowdSource.buffer = buf;
    crowdSource.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.018;
    crowdSource.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    crowdSource.start();
  }

  /** A slow four-chord bassline: C – Am – F – G, one bar each. */
  function startMusic() {
    const roots = [130.81, 110.0, 87.31, 98.0]; // C3 A2 F2 G2
    let step = 0;
    const barMs = 2400;
    const tick = () => {
      if (!ctx) return;
      const root = roots[step % roots.length];
      tone(root, 1.1, 'triangle', 0.05);
      tone(root * 1.5, 0.9, 'sine', 0.03, 0.55);
      tone(root * 2, 0.5, 'sine', 0.02, 1.1);
      step++;
      musicTimer = window.setTimeout(tick, barMs);
    };
    tick();
  }

  return {
    unlock,
    get ready() {
      return started && !!ctx;
    },
    kick(power = 0.5) {
      if (!ctx) return;
      tone(150 + power * 60, 0.12, 'sine', 0.25 + power * 0.3, 0, 55);
      noiseBurst(0.06, 0.12 + power * 0.15, 900);
    },
    pass() {
      if (!ctx) return;
      tone(320, 0.08, 'triangle', 0.12, 0, 210);
    },
    whistle(long = false) {
      if (!ctx) return;
      const blows = long ? [0, 0.35, 0.7] : [0];
      for (const w of blows) tone(2350, 0.28, 'square', 0.07, w);
    },
    cheer(big = false) {
      if (!ctx) return;
      noiseBurst(big ? 2.6 : 1.2, big ? 0.5 : 0.28, 1100);
      if (crowdGain) {
        const t = ctx.currentTime;
        crowdGain.gain.cancelScheduledValues(t);
        crowdGain.gain.setValueAtTime(big ? 0.12 : 0.07, t);
        crowdGain.gain.exponentialRampToValueAtTime(0.018, t + (big ? 3.0 : 1.4));
      }
      if (big) {
        // Goal jingle: rising harbour-bells arpeggio.
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, 0.12 + i * 0.11));
      }
    },
    groan() {
      if (!ctx) return;
      noiseBurst(0.9, 0.16, 500);
      tone(220, 0.5, 'sawtooth', 0.04, 0, 160);
    },
    click() {
      if (!ctx) return;
      tone(660, 0.05, 'square', 0.06);
    },
    destroy() {
      if (musicTimer) window.clearTimeout(musicTimer);
      if (crowdSource) {
        try {
          crowdSource.stop();
        } catch {
          /* already stopped */
        }
      }
      if (ctx) ctx.close().catch(() => {});
    },
  };
}
