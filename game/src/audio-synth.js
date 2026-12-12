// audio-synth.js — every sound is synthesized live; no audio files, works offline.
"use strict";
EW.audio = { ctx: null, muted: false };

EW.ensureAudio = function ensureAudioOnFirstGesture() {
  if (!EW.audio.ctx) {
    try { EW.audio.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ }
  }
  if (EW.audio.ctx && EW.audio.ctx.state === "suspended") EW.audio.ctx.resume();
};

EW.tone = function synthTone(freq, dur, type, gain, slideTo, delay) {
  const a = EW.audio;
  if (!a.ctx || a.muted) return;
  const t0 = a.ctx.currentTime + (delay || 0);
  const osc = a.ctx.createOscillator(), g = a.ctx.createGain();
  osc.type = type || "sine"; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain || 0.08, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(a.ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
};

EW.sfx = {
  shard(chain) { EW.tone(880 + chain * 90, 0.12, "triangle", 0.07, 1320 + chain * 90); },
  key()        { EW.tone(660, 0.14, "triangle", 0.09); EW.tone(990, 0.22, "triangle", 0.09, null, 0.1); },
  hurt()       { EW.tone(220, 0.28, "sawtooth", 0.10, 90); },
  dash()       { EW.tone(300, 0.16, "sine", 0.05, 720); },
  flare()      { EW.tone(1200, 0.35, "sine", 0.08, 2400); EW.tone(180, 0.3, "triangle", 0.06, 90); },
  crack()      { EW.tone(140, 0.2, "square", 0.08, 60); EW.tone(90, 0.32, "sawtooth", 0.07, 45, 0.05); },
  deadEnd()    { EW.tone(392, 0.18, "triangle", 0.08); EW.tone(311, 0.3, "triangle", 0.08, null, 0.14); },
  gate()       { EW.tone(523, 0.2, "triangle", 0.09); EW.tone(784, 0.34, "triangle", 0.09, null, 0.12);
                 EW.tone(1046, 0.5, "sine", 0.08, null, 0.24); },
  bell()       { EW.tone(196, 1.4, "sine", 0.14, 194); EW.tone(294, 1.1, "sine", 0.06, 292); },
  draft()      { [523, 659, 784].forEach((f, i) => EW.tone(f, 0.22, "triangle", 0.07, null, i * 0.09)); },
  victory()    { [523, 659, 784, 1046, 1318].forEach((f, i) => EW.tone(f, 0.4, "triangle", 0.09, null, i * 0.13)); },
  lose()       { [440, 349, 262, 196].forEach((f, i) => EW.tone(f, 0.45, "triangle", 0.09, null, i * 0.16)); },
  bump()       { EW.tone(110, 0.07, "sine", 0.035, 80); },
  phase()      { EW.tone(98, 0.9, "sawtooth", 0.10, 196); EW.sfx.bell(); },
};
