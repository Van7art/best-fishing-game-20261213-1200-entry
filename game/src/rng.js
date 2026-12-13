// Coral Cove Angler — deterministic random numbers and small maths helpers.
//
// Everything random in the game (which fish bites, how heavy it is, where the
// splash droplets land) flows through one seeded generator. That buys two
// things: a `?seed=` in the URL reproduces a whole day of fishing exactly,
// and the screenshot staging can freeze a scene that looks identical on every
// machine. The generator is mulberry32 — tiny, fast, and good enough for fish.

'use strict';

var CCA = window.CCA || (window.CCA = {});

CCA.makeRng = function (seed) {
  var state = (seed >>> 0) || 1;
  var rng = {
    next: function () {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Float in [min, max).
    range: function (min, max) {
      return min + rng.next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int: function (min, max) {
      return min + Math.floor(rng.next() * (max - min + 1));
    },
    pick: function (list) {
      return list[Math.floor(rng.next() * list.length)];
    },
    chance: function (p) {
      return rng.next() < p;
    },
    // Weighted choice: entries are { item, weight } pairs.
    weighted: function (entries) {
      var total = 0;
      for (var i = 0; i < entries.length; i++) total += entries[i].weight;
      var roll = rng.next() * total;
      for (var j = 0; j < entries.length; j++) {
        roll -= entries[j].weight;
        if (roll <= 0) return entries[j].item;
      }
      return entries[entries.length - 1].item;
    },
    shuffle: function (list) {
      var copy = list.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = Math.floor(rng.next() * (i + 1));
        var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      }
      return copy;
    }
  };
  return rng;
};

// ---- maths helpers shared by the simulation and the renderer -------------

CCA.clamp = function (v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
};

CCA.lerp = function (a, b, t) {
  return a + (b - a) * t;
};

// Frame-rate independent approach: move `current` toward `target` with a
// half-life style smoothing factor so motion feels the same at 30 or 144 Hz.
CCA.damp = function (current, target, lambda, dt) {
  return CCA.lerp(current, target, 1 - Math.exp(-lambda * dt));
};

CCA.smoothstep = function (t) {
  t = CCA.clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

CCA.easeOutCubic = function (t) {
  t = CCA.clamp(t, 0, 1);
  return 1 - Math.pow(1 - t, 3);
};

CCA.easeOutBack = function (t) {
  t = CCA.clamp(t, 0, 1);
  var c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

CCA.dist = function (x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
};

CCA.formatCoins = function (n) {
  return Math.round(n).toLocaleString('en-US');
};

CCA.formatWeight = function (kg) {
  if (kg < 1) return Math.round(kg * 1000) + ' g';
  return kg.toFixed(2) + ' kg';
};

CCA.formatClock = function (seconds) {
  seconds = Math.max(0, Math.ceil(seconds));
  var m = Math.floor(seconds / 60);
  var s = seconds % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
};
