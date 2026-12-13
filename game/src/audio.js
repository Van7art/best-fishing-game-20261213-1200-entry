// Coral Cove Angler — every sound is synthesized with WebAudio.
//
// No audio files ship with the game: splashes are filtered noise bursts, the
// reel is a train of tiny clicks, gulls are little descending chirps, and the
// catch jingle is four triangle-wave notes. The ambience bed is looping
// filtered noise whose gain breathes like surf on the reef. Browsers require
// a user gesture before audio can start, so the context is created lazily on
// the first key press or click; until then every call is a safe no-op.

'use strict';

var CCA = window.CCA || (window.CCA = {});

CCA.audio = (function () {
  var ctx = null;
  var master = null;
  var muted = false;
  var ambienceStarted = false;
  var noiseBuffer = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    // One shared second of white noise, reused by splashes and surf.
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    startAmbience();
    return true;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (!ctx || muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.2, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, filterFreq, gain, type, delay, sweepTo) {
    if (!ctx || muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  function startAmbience() {
    if (!ctx || ambienceStarted) return;
    ambienceStarted = true;
    // Surf: looped noise through a low-pass, gain breathing on an 7s cycle.
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    var g = ctx.createGain();
    g.gain.value = 0.045;
    var lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    var lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(); lfo.start();
    scheduleGull();
  }

  function scheduleGull() {
    if (!ctx) return;
    var wait = 5000 + Math.random() * 9000;
    setTimeout(function () {
      if (!muted) {
        // Two-note gull cry, sliding down.
        tone(1350, 0.22, 'sine', 0.035, 980);
        tone(1250, 0.3, 'sine', 0.03, 860, 0.26);
      }
      scheduleGull();
    }, wait);
  }

  return {
    unlock: function () { ensureContext(); },
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    cast: function () { noise(0.45, 2400, 0.12, 'bandpass', 0, 500); },
    splash: function (big) {
      noise(big ? 0.7 : 0.4, 900, big ? 0.3 : 0.18, 'lowpass', 0, 250);
      noise(0.25, 3200, 0.06, 'highpass', 0.02);
    },
    plip: function () { tone(720, 0.14, 'sine', 0.12, 240); },
    nibble: function () { tone(980, 0.07, 'sine', 0.06, 760); },
    bite: function () {
      tone(1180, 0.12, 'triangle', 0.22);
      tone(1560, 0.18, 'triangle', 0.22, null, 0.1);
    },
    hook: function () { noise(0.18, 1800, 0.16, 'bandpass', 0, 700); },
    reelClick: function () { noise(0.03, 4200, 0.05, 'highpass'); },
    strain: function () { tone(140, 0.16, 'sawtooth', 0.035, 110); },
    snap: function () {
      noise(0.12, 5200, 0.28, 'highpass');
      tone(880, 0.35, 'sine', 0.12, 220, 0.03);
    },
    escape: function () { tone(520, 0.4, 'sine', 0.12, 210); },
    coin: function () {
      tone(1320, 0.09, 'square', 0.07);
      tone(1760, 0.22, 'square', 0.07, null, 0.08);
    },
    buy: function () {
      tone(880, 0.1, 'triangle', 0.16);
      tone(1174, 0.1, 'triangle', 0.16, null, 0.09);
      tone(1568, 0.24, 'triangle', 0.16, null, 0.18);
    },
    denied: function () { tone(220, 0.18, 'square', 0.08, 185); },
    catchJingle: function (rarityRank) {
      var base = [523, 659, 784, 1046, 1318];
      var notes = 3 + Math.min(2, rarityRank - 1);
      for (var i = 0; i < notes; i++) {
        tone(base[i], 0.34, 'triangle', 0.18, null, i * 0.11);
      }
      if (rarityRank >= 4) tone(1568, 0.6, 'triangle', 0.16, null, notes * 0.11);
    },
    quest: function () {
      tone(784, 0.16, 'triangle', 0.16);
      tone(1046, 0.16, 'triangle', 0.16, null, 0.13);
      tone(1318, 0.4, 'triangle', 0.16, null, 0.26);
    },
    uiClick: function () { tone(660, 0.06, 'sine', 0.08, 540); }
  };
})();
