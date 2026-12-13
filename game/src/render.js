// Coral Cove Angler — all drawing, procedural, on one 1280x720 canvas.
//
// The scene is a cutaway: bright midday sky and a palm island with a market
// stall above the waterline, turquoise shallows grading to deep blue below
// it, coral heads and light rays in between. Nothing is loaded from disk —
// fish, palms, coral and the angler are all painted from paths, coloured by
// the species table in world.js. Text is deliberately large: the game is
// judged from screenshots, so the HUD, the catch count, the log and the shop
// must read clearly at thumbnail size.

'use strict';

var CCA = window.CCA || (window.CCA = {});

var FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

// ---- small drawing helpers -------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(4, 47, 66, 0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = fill || 'rgba(6, 58, 79, 0.88)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(160, 240, 255, 0.55)';
  ctx.stroke();
  ctx.restore();
}

function txt(ctx, str, x, y, size, colour, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour || '#ffffff';
  ctx.fillText(str, x, y);
}

function txtShadow(ctx, str, x, y, size, colour, align, weight) {
  ctx.save();
  ctx.shadowColor = 'rgba(3, 40, 60, 0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  txt(ctx, str, x, y, size, colour, align, weight);
  ctx.restore();
}

// Deterministic decoration: coral heads, seaweed, shells and rocks placed by
// a fixed seed so the cove looks the same in every screenshot.
CCA.makeDecor = function () {
  var rng = CCA.makeRng(20261213);
  var decor = { corals: [], weeds: [], shells: [], rocks: [], sparkles: [] };
  var coralColours = ['#ff6b9d', '#ff8c42', '#c792ff', '#ff5e5e', '#ffb84d', '#4dd0c4'];
  for (var i = 0; i < 16; i++) {
    decor.corals.push({
      x: 430 + rng.next() * 820,
      y: CCA.SAND_Y + rng.range(-6, 26),
      s: rng.range(0.6, 1.5),
      colour: coralColours[i % coralColours.length],
      kind: i % 3
    });
  }
  for (var j = 0; j < 22; j++) {
    decor.weeds.push({ x: 420 + rng.next() * 840, h: rng.range(46, 120), phase: rng.range(0, 6.28) });
  }
  for (var k = 0; k < 26; k++) {
    decor.shells.push({ x: 400 + rng.next() * 860, y: CCA.SAND_Y + rng.range(14, 58), s: rng.range(4, 10), star: k % 5 === 0 });
  }
  for (var m = 0; m < 9; m++) {
    decor.rocks.push({ x: 440 + rng.next() * 800, y: CCA.SAND_Y + rng.range(0, 30), s: rng.range(16, 44) });
  }
  for (var n = 0; n < 40; n++) {
    decor.sparkles.push({ x: 400 + rng.next() * 860, y: CCA.SURFACE_Y + rng.range(6, 40), phase: rng.range(0, 6.28) });
  }
  return decor;
};

// Where the rod tip is, given the game state. The simulation uses this too,
// so the line always starts exactly where the painted rod ends.
CCA.rodTip = function (G) {
  var handX = 398, handY = 232;
  var angle;
  if (G.state === 'charging') angle = -0.62 - G.power * 0.005;
  else if (G.state === 'reeling') angle = -0.52 + Math.sin(G.t * 9) * 0.03;
  else if (G.state === 'flying') angle = -0.18;
  else if (G.state === 'bite') angle = -0.66;
  else angle = -0.55 + Math.sin(G.t * 1.4) * 0.02;
  var len = 168;
  var bend = G.state === 'reeling' ? 26 + G.fight.tension * 0.35 : 8;
  return {
    handX: handX, handY: handY, angle: angle,
    x: handX + Math.cos(angle) * len,
    y: handY + Math.sin(angle) * len + bend
  };
};

// Clickable regions, shared by the painter (which draws them) and the input
// handler (which hit-tests them), so a button can never drift from its art.
CCA.buttonsFor = function (G) {
  var buttons = [];
  if (G.state === 'title') {
    buttons.push({ id: 'start', x: 490, y: 356, w: 300, h: 64, label: 'Start Fishing' });
    return buttons;
  }
  if (G.state === 'dayend') {
    buttons.push({ id: 'newday', x: 490, y: 592, w: 300, h: 58, label: 'Fish Another Day' });
    return buttons;
  }
  buttons.push({ id: 'shop', x: 1012, y: 8, w: 82, h: 42, label: 'Shop' });
  buttons.push({ id: 'log', x: 1100, y: 8, w: 64, h: 42, label: 'Log' });
  buttons.push({ id: 'pause', x: 1170, y: 8, w: 46, h: 42, label: G.paused ? '▶' : '❚❚' });
  buttons.push({ id: 'mute', x: 1222, y: 8, w: 46, h: 42, label: G.muted ? '✕' : '♪' });
  if (G.state === 'shop') {
    for (var i = 0; i < CCA.SHOP.length; i++) {
      buttons.push({ id: 'buy:' + CCA.SHOP[i].id, x: 1052, y: 176 + i * 108, w: 168, h: 56, label: 'Buy' });
    }
    buttons.push({ id: 'closeshop', x: 1052, y: 612, w: 168, h: 46, label: 'Back to Dock' });
  }
  if (G.state === 'caught') {
    buttons.push({ id: 'continue', x: 540, y: 598, w: 280, h: 54, label: 'Keep Fishing' });
  }
  return buttons;
};

// ---- the fish painter ------------------------------------------------------
// One parametric fish: body proportions from `shape`, markings from
// `pattern`, colours from the species row. `dir` is +1 facing right, -1 left;
// `wiggle` is a phase so tails beat while swimming and thrash on the line.

var SHAPES = {
  slim: { h: 0.34, tail: 0.34 }, round: { h: 0.48, tail: 0.32 },
  disc: { h: 0.66, tail: 0.26 }, ball: { h: 0.74, tail: 0.22 },
  long: { h: 0.24, tail: 0.3 }
};

CCA.drawFish = function (ctx, species, x, y, length, dir, wiggle, shiny) {
  var shape = SHAPES[species.shape] || SHAPES.slim;
  var L = length, H = length * shape.h;
  var beat = Math.sin(wiggle) * H * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (shiny) {
    ctx.shadowColor = 'rgba(255, 217, 77, 0.95)';
    ctx.shadowBlur = 26;
  }

  // Tail fin, beating opposite the body's sway.
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.quadraticCurveTo(-L * (0.38 + shape.tail), -H * 0.62 + beat, -L * (0.42 + shape.tail), -H * 0.08 + beat);
  ctx.quadraticCurveTo(-L * (0.42 + shape.tail), H * 0.08 + beat, -L * (0.38 + shape.tail), H * 0.62 + beat);
  ctx.quadraticCurveTo(-L * 0.38, H * 0.2, -L * 0.38, 0);
  ctx.closePath();
  ctx.fillStyle = species.accent;
  ctx.globalAlpha = 0.92;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-L * 0.22, -H * 0.4);
  ctx.quadraticCurveTo(0, -H * 0.78, L * 0.2, -H * 0.42);
  ctx.quadraticCurveTo(0, -H * 0.3, -L * 0.22, -H * 0.4);
  ctx.closePath();
  ctx.fillStyle = species.accent;
  ctx.fill();

  // Body: a plump almond, nose at +x.
  var bodyPath = function () {
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.34, -H * 0.52, -L * 0.1, -H * 0.55, -L * 0.42, -H * 0.14);
    ctx.bezierCurveTo(-L * 0.46, 0, -L * 0.46, 0, -L * 0.42, H * 0.14);
    ctx.bezierCurveTo(-L * 0.1, H * 0.55, L * 0.34, H * 0.52, L * 0.5, 0);
    ctx.closePath();
  };
  var grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, species.top);
  grad.addColorStop(0.55, species.top);
  grad.addColorStop(1, species.belly);
  bodyPath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, L * 0.012);
  ctx.strokeStyle = 'rgba(6, 50, 70, 0.35)';
  ctx.stroke();

  // Markings, clipped inside the body.
  ctx.save();
  bodyPath();
  ctx.clip();
  var i, px;
  if (species.pattern === 'stripes') {
    ctx.fillStyle = species.accent;
    ctx.globalAlpha = 0.55;
    for (i = 0; i < 5; i++) {
      px = -L * 0.32 + i * L * 0.16;
      ctx.beginPath();
      ctx.ellipse(px, 0, L * 0.028, H * 0.55, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'bands') {
    ctx.fillStyle = species.accent;
    ctx.globalAlpha = 0.95;
    var bands = [[0.3, 0.075], [0.02, 0.1], [-0.28, 0.07]];
    for (i = 0; i < bands.length; i++) {
      ctx.beginPath();
      ctx.ellipse(L * bands[i][0], 0, L * bands[i][1], H * 0.56, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#12303f';
    for (i = 0; i < bands.length; i++) {
      ctx.beginPath();
      ctx.ellipse(L * (bands[i][0] - bands[i][1] - 0.015), 0, L * 0.014, H * 0.56, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = species.accent;
    ctx.globalAlpha = 0.6;
    var seed = 7;
    for (i = 0; i < species.id.length; i++) seed = (seed * 31 + species.id.charCodeAt(i)) >>> 0;
    var spotRng = CCA.makeRng(seed);
    for (i = 0; i < 16; i++) {
      px = spotRng.range(-L * 0.38, L * 0.4);
      var py = spotRng.range(-H * 0.38, H * 0.38);
      ctx.beginPath();
      ctx.arc(px, py, spotRng.range(L * 0.016, L * 0.04), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'spines') {
    ctx.strokeStyle = species.accent;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(1.5, L * 0.014);
    for (i = 0; i < 9; i++) {
      var a = -2.5 + i * 0.42;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * L * 0.3, Math.sin(a) * H * 0.42);
      ctx.lineTo(Math.cos(a) * L * 0.46, Math.sin(a) * H * 0.72);
      ctx.stroke();
    }
    ctx.fillStyle = species.accent;
    ctx.globalAlpha = 0.45;
    for (i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(-L * 0.25 + i * L * 0.17, 0, L * 0.03, H * 0.55, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Belly sheen.
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(L * 0.05, H * 0.3, L * 0.34, H * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;

  // Pectoral fin, fluttering.
  ctx.save();
  ctx.translate(L * 0.14, H * 0.16);
  ctx.rotate(0.7 + Math.sin(wiggle * 1.6) * 0.35);
  ctx.beginPath();
  ctx.ellipse(L * 0.09, 0, L * 0.1, H * 0.16, 0, 0, Math.PI * 2);
  ctx.fillStyle = species.accent;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;

  // Gill curve, eye, mouth.
  ctx.beginPath();
  ctx.arc(L * 0.26, 0, H * 0.34, -1.15, 1.15);
  ctx.strokeStyle = 'rgba(6, 50, 70, 0.4)';
  ctx.lineWidth = Math.max(1.5, L * 0.012);
  ctx.stroke();
  var eyeR = Math.max(2.4, L * 0.038);
  ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.12, eyeR, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.arc(L * 0.375, -H * 0.12, eyeR * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = '#10222e'; ctx.fill();
  ctx.beginPath(); ctx.arc(L * 0.39, -H * 0.16, eyeR * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath();
  ctx.arc(L * 0.47, H * 0.06, L * 0.035, 0.4, 2.4);
  ctx.strokeStyle = 'rgba(6, 50, 70, 0.65)';
  ctx.lineWidth = Math.max(1.6, L * 0.014);
  ctx.stroke();

  ctx.restore();
};

// ---- scenery ---------------------------------------------------------------

function drawSky(ctx, G) {
  var grad = ctx.createLinearGradient(0, 0, 0, CCA.SURFACE_Y);
  grad.addColorStop(0, '#3ec6f0');
  grad.addColorStop(0.6, '#8fe3ff');
  grad.addColorStop(1, '#d8f7ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CCA.W, CCA.SURFACE_Y);

  // Sun with a soft halo, high over the drop-off.
  var sunX = 1090, sunY = 92;
  var halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255, 244, 170, 0.95)');
  halo.addColorStop(0.35, 'rgba(255, 236, 150, 0.45)');
  halo.addColorStop(1, 'rgba(255, 236, 150, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3b0'; ctx.fill();
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe873'; ctx.fill();

  // Puffy trade-wind clouds drifting slowly right.
  for (var i = 0; i < G.clouds.length; i++) {
    var c = G.clouds[i];
    var cx = ((c.x + G.t * c.speed) % 1420) - 70;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    var puffs = [[0, 0, 34], [34, -8, 42], [72, 0, 32], [36, 10, 38]];
    for (var p = 0; p < puffs.length; p++) {
      ctx.beginPath();
      ctx.arc(cx + puffs[p][0] * c.s, c.y + puffs[p][1] * c.s, puffs[p][2] * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distant green islands on the horizon.
  ctx.fillStyle = '#3fae8a';
  ctx.beginPath();
  ctx.ellipse(700, CCA.SURFACE_Y + 4, 190, 34, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57c49a';
  ctx.beginPath();
  ctx.ellipse(1120, CCA.SURFACE_Y + 4, 150, 26, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // A little sailboat anchored over the garden.
  var bx = 1046 + Math.sin(G.t * 0.7) * 3, by = CCA.SURFACE_Y - 4 + Math.sin(G.t * 1.3) * 2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(bx, by - 74); ctx.lineTo(bx, by - 8); ctx.lineTo(bx + 44, by - 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(bx - 4, by - 62); ctx.lineTo(bx - 4, by - 8); ctx.lineTo(bx - 34, by - 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(bx, by - 78); ctx.lineTo(bx, by); ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(bx - 42, by); ctx.lineTo(bx + 50, by); ctx.lineTo(bx + 36, by + 14); ctx.lineTo(bx - 28, by + 14);
  ctx.closePath(); ctx.fill();

  // Gulls wheeling.
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (var b = 0; b < G.birds.length; b++) {
    var bird = G.birds[b];
    var gx = ((bird.x + G.t * bird.speed) % 1400) - 60;
    var gy = bird.y + Math.sin(G.t * 1.7 + bird.phase) * 8;
    var flap = Math.sin(G.t * 7 + bird.phase) * 7;
    ctx.beginPath();
    ctx.moveTo(gx - 14, gy + flap);
    ctx.quadraticCurveTo(gx - 5, gy - 5, gx, gy);
    ctx.quadraticCurveTo(gx + 5, gy - 5, gx + 14, gy + flap);
    ctx.stroke();
  }
}

function drawSea(ctx, G) {
  var grad = ctx.createLinearGradient(0, CCA.SURFACE_Y, 0, CCA.H);
  grad.addColorStop(0, '#2fd8c8');
  grad.addColorStop(0.35, '#17b3d9');
  grad.addColorStop(0.75, '#0d7fc4');
  grad.addColorStop(1, '#0a5d9e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, CCA.SURFACE_Y, CCA.W, CCA.H - CCA.SURFACE_Y);

  // Sun rays slanting through the water.
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#eaffff';
  for (var i = 0; i < 6; i++) {
    var rx = 520 + i * 130 + Math.sin(G.t * 0.4 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(rx, CCA.SURFACE_Y);
    ctx.lineTo(rx + 46, CCA.SURFACE_Y);
    ctx.lineTo(rx - 60, CCA.H);
    ctx.lineTo(rx - 130, CCA.H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sandy seabed with a soft top edge.
  ctx.beginPath();
  ctx.moveTo(0, CCA.SAND_Y + 18);
  for (var x = 0; x <= CCA.W; x += 64) {
    ctx.quadraticCurveTo(x + 32, CCA.SAND_Y + Math.sin(x * 0.02) * 7, x + 64, CCA.SAND_Y + 14);
  }
  ctx.lineTo(CCA.W, CCA.H); ctx.lineTo(0, CCA.H);
  ctx.closePath();
  var sand = ctx.createLinearGradient(0, CCA.SAND_Y, 0, CCA.H);
  sand.addColorStop(0, '#f7e3ac');
  sand.addColorStop(1, '#e8c98a');
  ctx.fillStyle = sand;
  ctx.fill();

  // Caustic light dapples on the sand.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#fffbe8';
  for (var s = 0; s < G.decor.sparkles.length; s++) {
    var sp = G.decor.sparkles[s];
    var a = 0.5 + 0.5 * Math.sin(G.t * 2.2 + sp.phase);
    ctx.beginPath();
    ctx.ellipse(sp.x, CCA.SAND_Y + 26 + (s % 5) * 9, 16 * a + 5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Rocks, shells, starfish.
  var i2;
  for (i2 = 0; i2 < G.decor.rocks.length; i2++) {
    var rock = G.decor.rocks[i2];
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y + 8, rock.s, rock.s * 0.5, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#7d93a8'; ctx.fill();
    ctx.beginPath();
    ctx.ellipse(rock.x - rock.s * 0.3, rock.y + 2, rock.s * 0.5, rock.s * 0.28, -0.3, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#9db4c6'; ctx.fill();
  }
  for (i2 = 0; i2 < G.decor.shells.length; i2++) {
    var shell = G.decor.shells[i2];
    if (shell.star) {
      ctx.save();
      ctx.translate(shell.x, shell.y);
      ctx.fillStyle = '#ff9d5c';
      ctx.beginPath();
      for (var p = 0; p < 10; p++) {
        var ang = p * Math.PI / 5 - Math.PI / 2;
        var rad = p % 2 === 0 ? shell.s : shell.s * 0.45;
        if (p === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.ellipse(shell.x, shell.y, shell.s, shell.s * 0.62, 0.4, 0, Math.PI * 2);
      ctx.fillStyle = i2 % 2 ? '#ffd9e8' : '#fff3e0';
      ctx.fill();
    }
  }

  // Seaweed swaying in the current.
  ctx.lineCap = 'round';
  for (i2 = 0; i2 < G.decor.weeds.length; i2++) {
    var weed = G.decor.weeds[i2];
    var sway = Math.sin(G.t * 1.3 + weed.phase) * 12;
    ctx.strokeStyle = i2 % 2 ? '#1d9e75' : '#27b886';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(weed.x, CCA.SAND_Y + 22);
    ctx.bezierCurveTo(weed.x - 8, CCA.SAND_Y + 22 - weed.h * 0.4,
      weed.x + sway, CCA.SAND_Y + 22 - weed.h * 0.7,
      weed.x + sway * 1.4, CCA.SAND_Y + 22 - weed.h);
    ctx.stroke();
  }

  // Coral heads: branching, fan and brain shapes.
  for (i2 = 0; i2 < G.decor.corals.length; i2++) {
    drawCoral(ctx, G.decor.corals[i2], G.t);
  }

  // Surface sparkle and the waterline itself.
  ctx.save();
  for (i2 = 0; i2 < G.decor.sparkles.length; i2++) {
    var glint = G.decor.sparkles[i2];
    var alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(G.t * 3 + glint.phase));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(glint.x, glint.y, 13, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  for (var wx = 0; wx <= CCA.W; wx += 16) {
    var wy = CCA.SURFACE_Y + Math.sin(wx * 0.045 + G.t * 2.4) * 2.6;
    if (wx === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawCoral(ctx, coral, t) {
  ctx.save();
  ctx.translate(coral.x, coral.y + 16);
  ctx.scale(coral.s, coral.s);
  ctx.strokeStyle = coral.colour;
  ctx.fillStyle = coral.colour;
  ctx.lineCap = 'round';
  if (coral.kind === 0) {
    // Branching staghorn.
    ctx.lineWidth = 7;
    var branches = [[0, 0, -6, -34], [-6, -34, -20, -56], [-6, -34, 4, -62],
                    [4, -62, -4, -82], [4, -62, 16, -78], [0, 0, 14, -30], [14, -30, 26, -48]];
    for (var i = 0; i < branches.length; i++) {
      ctx.beginPath();
      ctx.moveTo(branches[i][0], branches[i][1]);
      ctx.lineTo(branches[i][2], branches[i][3]);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(branches[i][2], branches[i][3], 4.6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = coral.colour;
    }
  } else if (coral.kind === 1) {
    // Sea fan.
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-34, -18, -30, -66, 0, -78);
    ctx.bezierCurveTo(30, -66, 34, -18, 0, 0);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    for (var f = -3; f <= 3; f++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(f * 8, -40, f * 9, -72 + Math.abs(f) * 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    // Brain coral dome with anemone dots.
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 24, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.4;
    for (var r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.ellipse(0, -2, 26 - r * 8, 17 - r * 5, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    for (var d = 0; d < 7; d++) {
      var dx = -24 + d * 8, dy = -14 - Math.sin(d * 1.3 + t * 2) * 2;
      ctx.beginPath(); ctx.arc(dx, dy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawIsland(ctx, G) {
  // Sand spit sweeping in from the left.
  ctx.beginPath();
  ctx.moveTo(-20, CCA.SURFACE_Y + 26);
  ctx.bezierCurveTo(120, CCA.SURFACE_Y - 34, 300, CCA.SURFACE_Y - 30, 452, CCA.SURFACE_Y + 16);
  ctx.bezierCurveTo(360, CCA.SURFACE_Y + 44, 120, CCA.SURFACE_Y + 52, -20, CCA.SURFACE_Y + 46);
  ctx.closePath();
  var sand = ctx.createLinearGradient(0, CCA.SURFACE_Y - 40, 0, CCA.SURFACE_Y + 50);
  sand.addColorStop(0, '#ffe9b0');
  sand.addColorStop(1, '#f2cf8a');
  ctx.fillStyle = sand;
  ctx.fill();
  // Grassy crown.
  ctx.beginPath();
  ctx.ellipse(120, CCA.SURFACE_Y - 26, 150, 26, -0.04, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#3fbf72';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(120, CCA.SURFACE_Y - 30, 118, 20, -0.04, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#57d68a';
  ctx.fill();

  drawPalm(ctx, 62, CCA.SURFACE_Y - 30, 1.05, G.t);
  drawPalm(ctx, 196, CCA.SURFACE_Y - 36, 0.8, G.t + 2);

  // Market stall: striped awning, crates of fish, hand-painted sign.
  var sx = 96, sy = CCA.SURFACE_Y - 44;
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(sx, sy - 64, 7, 64);
  ctx.fillRect(sx + 118, sy - 64, 7, 64);
  ctx.fillStyle = '#a06a3a';
  ctx.fillRect(sx - 8, sy - 26, 142, 10);
  ctx.fillRect(sx - 8, sy - 16, 142, 16);
  // Awning stripes.
  for (var i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5e5e';
    ctx.beginPath();
    ctx.moveTo(sx - 16 + i * 22, sy - 86);
    ctx.lineTo(sx + 6 + i * 22, sy - 86);
    ctx.lineTo(sx + 12 + i * 22, sy - 62);
    ctx.lineTo(sx - 10 + i * 22, sy - 62);
    ctx.closePath(); ctx.fill();
  }
  // Crates with today's fish glinting.
  var crateCols = ['#57b6ff', '#ffb84d', '#7dffb0'];
  for (i = 0; i < 3; i++) {
    var cx = sx + 2 + i * 42;
    ctx.fillStyle = '#c98d4e';
    ctx.fillRect(cx, sy - 42, 38, 17);
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2;
    ctx.strokeRect(cx, sy - 42, 38, 17);
    ctx.fillStyle = crateCols[i];
    ctx.beginPath(); ctx.ellipse(cx + 13, sy - 44, 11, 4.4, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 26, sy - 46, 10, 4, 0.2, 0, Math.PI * 2); ctx.fill();
  }
  // Sign.
  rr(ctx, sx + 18, sy - 112, 92, 26, 7);
  ctx.fillStyle = '#6e451f'; ctx.fill();
  txt(ctx, 'MARKET', sx + 64, sy - 98, 17, '#ffe9b0', 'center', 800);

  // Wooden dock reaching over the shallows, posts into the water.
  var dockY = CCA.SURFACE_Y - 8;
  ctx.fillStyle = '#7a4a21';
  var posts = [300, 356, 412, 452];
  for (i = 0; i < posts.length; i++) ctx.fillRect(posts[i], dockY, 10, 58);
  ctx.fillStyle = '#a06a3a';
  ctx.fillRect(282, dockY - 10, 196, 12);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 2;
  for (i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(282 + i * 26, dockY - 10);
    ctx.lineTo(282 + i * 26, dockY + 2);
    ctx.stroke();
  }
  // Bucket and coiled rope beside the angler.
  ctx.fillStyle = '#e84c3d';
  ctx.beginPath();
  ctx.moveTo(316, dockY - 34); ctx.lineTo(344, dockY - 34); ctx.lineTo(340, dockY - 10); ctx.lineTo(320, dockY - 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd9d4';
  ctx.fillRect(316, dockY - 38, 28, 6);
  ctx.strokeStyle = '#d9b878'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(446, dockY - 12, 16, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(446, dockY - 16, 11, 4.4, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawPalm(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Curved trunk with ring marks.
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(16, -70, 44, -128);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,55,25,0.6)';
  ctx.lineWidth = 2.4;
  for (var i = 1; i < 6; i++) {
    var px = 44 * (i / 6) * (i / 6) + 8 * (i / 6);
    var py = -128 * (i / 6);
    ctx.beginPath(); ctx.moveTo(px - 6, py); ctx.lineTo(px + 7, py - 3); ctx.stroke();
  }
  // Fronds, gently waving.
  var topX = 44, topY = -128;
  for (var f = 0; f < 7; f++) {
    var ang = -2.9 + f * 0.48 + Math.sin(t * 1.1 + f) * 0.045;
    var len = 86 - Math.abs(f - 3) * 7;
    var ex = topX + Math.cos(ang) * len;
    var ey = topY + Math.sin(ang) * len * 0.62 + 30;
    ctx.strokeStyle = f % 2 ? '#1d9e5f' : '#27b86e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(ang) * len * 0.55, topY + Math.sin(ang) * len * 0.5 - 14, ex, ey);
    ctx.stroke();
  }
  // Coconuts.
  ctx.fillStyle = '#6e8a3a';
  ctx.beginPath(); ctx.arc(topX - 8, topY + 8, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(topX + 7, topY + 10, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawAngler(ctx, G) {
  var tip = CCA.rodTip(G);
  var baseY = CCA.SURFACE_Y - 18;   // feet on the dock
  var lean = G.state === 'reeling' ? -7 : (G.state === 'charging' ? 4 : 0);
  var hipX = CCA.DOCK_X + lean, hipY = baseY - 52;
  var shoulderX = hipX + 4, shoulderY = hipY - 46;

  ctx.lineCap = 'round';
  // Legs and sandals.
  ctx.strokeStyle = '#b5713f';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(hipX - 4, hipY); ctx.lineTo(hipX - 12, baseY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX + 8, hipY); ctx.lineTo(hipX + 18, baseY - 4); ctx.stroke();
  ctx.fillStyle = '#6e451f';
  ctx.beginPath(); ctx.ellipse(hipX - 10, baseY - 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hipX + 21, baseY - 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Shorts.
  ctx.fillStyle = '#ff7a45';
  rr(ctx, hipX - 15, hipY - 16, 34, 30, 7); ctx.fill();
  // Shirt.
  ctx.fillStyle = '#0e9db5';
  ctx.beginPath();
  ctx.moveTo(hipX - 15, hipY - 12);
  ctx.lineTo(shoulderX - 14, shoulderY - 4);
  ctx.quadraticCurveTo(shoulderX + 4, shoulderY - 14, shoulderX + 16, shoulderY - 2);
  ctx.lineTo(hipX + 19, hipY - 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(hipX - 15, hipY - 20, 34, 6);
  // Head, hair, straw hat.
  var headX = shoulderX + 5, headY = shoulderY - 26;
  ctx.beginPath(); ctx.arc(headX, headY, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#c9824e'; ctx.fill();
  ctx.beginPath(); ctx.arc(headX + 6, headY + 1, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = '#26313a'; ctx.fill();
  ctx.beginPath();
  ctx.arc(headX + 5, headY + 6, 5, 0.15, Math.PI * 0.75);
  ctx.strokeStyle = '#7a4322'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(headX, headY - 11, 27, 7.5, -0.08, 0, Math.PI * 2);
  ctx.fillStyle = '#f2d06b'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX, headY - 16, 15, 9, -0.08, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#f7dc85'; ctx.fill();
  ctx.fillStyle = '#e84c3d';
  ctx.fillRect(headX - 15, headY - 15, 30, 5);

  // Rod: butt at the hands, bending toward the tip under load.
  var buttX = tip.handX - Math.cos(tip.angle) * 34;
  var buttY = tip.handY - Math.sin(tip.angle) * 34;
  ctx.strokeStyle = '#5d3a1a';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(buttX, buttY); ctx.lineTo(tip.handX, tip.handY); ctx.stroke();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(tip.handX, tip.handY);
  ctx.quadraticCurveTo(
    tip.handX + Math.cos(tip.angle) * 92,
    tip.handY + Math.sin(tip.angle) * 92,
    tip.x, tip.y);
  ctx.stroke();
  // Reel.
  ctx.beginPath(); ctx.arc(tip.handX - 2, tip.handY + 11, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#37474f'; ctx.fill();
  ctx.beginPath(); ctx.arc(tip.handX - 2, tip.handY + 11, 4.4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd94d'; ctx.fill();

  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#c9824e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 10, shoulderY + 4);
  ctx.quadraticCurveTo(shoulderX + 26, shoulderY + 22, tip.handX, tip.handY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(shoulderX + 6, shoulderY + 8);
  ctx.quadraticCurveTo(shoulderX + 16, shoulderY + 34, buttX + 6, buttY + 4);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(tip.handX, tip.handY, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = '#c9824e'; ctx.fill();
}

// ---- tackle, target and wildlife -------------------------------------------

function drawLineTo(ctx, G, x, y, sag) {
  var tip = CCA.rodTip(G);
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + x) / 2, (tip.y + y) / 2 + (sag || 0), x, y);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + x) / 2, (tip.y + y) / 2 + (sag || 0), x, y);
  ctx.strokeStyle = 'rgba(10,70,100,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawBobber(ctx, x, y, dip) {
  ctx.save();
  ctx.translate(x, y + (dip || 0));
  ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#ff4757'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(6,50,70,0.45)';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(-2.4, -22, 4.8, 13);
  ctx.beginPath(); ctx.arc(0, -24, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Ripples.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.4;
  for (var i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.ellipse(x, CCA.SURFACE_Y + 4, 22 + i * 16, 5 + i * 3.4, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.75 - i * 0.3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTarget(ctx, G) {
  var zone = CCA.zoneAt(G.aimX);
  var pulse = 1 + Math.sin(G.t * 4) * 0.07;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.ellipse(G.aimX, CCA.SURFACE_Y + 5, 62 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = zone.colour;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(G.aimX, CCA.SURFACE_Y + 5, 38 * pulse, 9.5 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(G.aimX, CCA.SURFACE_Y - 34);
  ctx.lineTo(G.aimX - 9, CCA.SURFACE_Y - 52);
  ctx.lineTo(G.aimX + 9, CCA.SURFACE_Y - 52);
  ctx.closePath();
  ctx.fillStyle = '#ffd94d';
  ctx.fill();
  // Zone name tag above the rings.
  var label = zone.name;
  ctx.font = '800 19px ' + FONT;
  var w = ctx.measureText(label).width + 30;
  rr(ctx, G.aimX - w / 2, CCA.SURFACE_Y - 96, w, 32, 16);
  ctx.fillStyle = 'rgba(6,58,79,0.85)';
  ctx.fill();
  txt(ctx, label, G.aimX, CCA.SURFACE_Y - 79, 19, '#ffffff', 'center', 800);
  ctx.restore();
}

function drawWildlife(ctx, G) {
  // A sea turtle cruising the deep background.
  var tx = 1010 + Math.sin(G.t * 0.11) * 130;
  var ty = 520 + Math.sin(G.t * 0.5) * 16;
  var tdir = Math.cos(G.t * 0.11) >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(tdir, 1);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#2e7d6b';
  var flip = Math.sin(G.t * 2.2) * 0.4;
  ctx.save(); ctx.translate(26, 12); ctx.rotate(0.6 + flip);
  ctx.beginPath(); ctx.ellipse(16, 0, 20, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(-30, 12); ctx.rotate(-0.6 - flip);
  ctx.beginPath(); ctx.ellipse(-14, 0, 16, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, 0, 52, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3d997f'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -4, 40, 21, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#57b894'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,80,64,0.6)'; ctx.lineWidth = 2;
  for (var i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.ellipse(i * 22, -4, 13, 15, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(58, -2, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#3d997f'; ctx.fill();
  ctx.beginPath(); ctx.arc(62, -5, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = '#12352a'; ctx.fill();
  ctx.restore();

  // Ambient reef fish going about their day.
  for (var f = 0; f < G.ambient.length; f++) {
    var a = G.ambient[f];
    var fx = a.x + Math.sin(G.t * a.speed + a.phase) * a.range;
    var fy = a.y + Math.sin(G.t * 1.4 + a.phase * 2) * 9;
    var dir = Math.cos(G.t * a.speed + a.phase) >= 0 ? 1 : -1;
    ctx.save();
    ctx.globalAlpha = 0.9;
    CCA.drawFish(ctx, a.species, fx, fy, a.size, dir, G.t * 7 + a.phase, false);
    ctx.restore();
  }

  // Rising bubbles.
  ctx.save();
  for (var b = 0; b < G.bubbles.length; b++) {
    var bub = G.bubbles[b];
    ctx.beginPath();
    ctx.arc(bub.x + Math.sin(G.t * 2.4 + bub.phase) * 4, bub.y, bub.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bub.x - bub.r * 0.3, bub.y - bub.r * 0.3, bub.r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, G) {
  for (var i = 0; i < G.particles.length; i++) {
    var p = G.particles[i];
    var life = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, life);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.5 + life * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (var j = 0; j < G.floaters.length; j++) {
    var fl = G.floaters[j];
    var a = 1 - fl.age / fl.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a * 1.6));
    txtShadow(ctx, fl.text, fl.x, fl.y, fl.size, fl.colour, 'center', 900);
    ctx.restore();
  }
}

// ---- HUD and panels ----------------------------------------------------------

function drawHud(ctx, G) {
  ctx.fillStyle = 'rgba(5, 52, 74, 0.82)';
  ctx.fillRect(0, 0, CCA.W, 58);
  ctx.fillStyle = 'rgba(120, 230, 255, 0.5)';
  ctx.fillRect(0, 58, CCA.W, 2);

  txt(ctx, 'Coral Cove', 18, 20, 21, '#ffffff', 'left', 900);
  txt(ctx, 'ANGLER', 18, 42, 15, '#7de8c3', 'left', 900);

  var stats = [
    { label: 'CAUGHT', value: String(G.day.caught), colour: '#7dffb0' },
    { label: 'COINS', value: CCA.formatCoins(G.day.coins), colour: '#ffd94d' },
    { label: 'DAY WORTH', value: CCA.formatCoins(G.day.worth), colour: '#ffb84d' },
    { label: 'CASTS LEFT', value: String(G.day.castsLeft), colour: '#9fd8ff' },
    { label: 'DAYLIGHT', value: CCA.formatClock(G.day.timeLeft), colour: '#ffffff' }
  ];
  var x = 176;
  for (var i = 0; i < stats.length; i++) {
    var w = i === 2 ? 148 : 128;
    rr(ctx, x, 7, w, 44, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    txt(ctx, stats[i].label, x + w / 2, 19, 12, '#bfe8ff', 'center', 800);
    txt(ctx, stats[i].value, x + w / 2, 39, 23, stats[i].colour, 'center', 900);
    x += w + 10;
  }

  var buttons = CCA.buttonsFor(G);
  for (var b = 0; b < buttons.length; b++) {
    var btn = buttons[b];
    if (btn.y > 58) continue;
    var hover = G.mouse.x >= btn.x && G.mouse.x <= btn.x + btn.w &&
                G.mouse.y >= btn.y && G.mouse.y <= btn.y + btn.h;
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fillStyle = hover ? '#ffb84d' : '#0e9db5';
    ctx.fill();
    txt(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, btn.w > 60 ? 19 : 20,
      hover ? '#5e2a14' : '#ffffff', 'center', 900);
  }
}

function drawLogPanel(ctx, G, x, y, w, maxRows) {
  var rows = Math.min(maxRows, G.day.log.length);
  var h = 52 + Math.max(1, rows) * 36 + 40;
  if (y < 0) y = 680 - h;   // anchor to the bottom, just above the hint bar
  panel(ctx, x, y, w, h);
  txt(ctx, 'Catch Log', x + 18, y + 27, 22, '#ffffff', 'left', 900);
  txt(ctx, G.day.caught + ' fish', x + w - 18, y + 27, 18, '#7dffb0', 'right', 800);
  ctx.fillStyle = 'rgba(160,240,255,0.35)';
  ctx.fillRect(x + 16, y + 44, w - 32, 2);

  if (G.day.log.length === 0) {
    txt(ctx, 'No fish yet — cast into', x + 18, y + 74, 18, '#bfe8ff', 'left', 600);
    txt(ctx, 'the blue rings!', x + 18, y + 100, 18, '#bfe8ff', 'left', 600);
  } else {
    var start = G.day.log.length - rows;
    for (var i = 0; i < rows; i++) {
      var entry = G.day.log[start + i];
      var ry = y + 68 + i * 36;
      var species = CCA.speciesById(entry.speciesId);
      CCA.drawFish(ctx, species, x + 42, ry, 42, 1, 1.2, entry.shiny);
      var name = entry.name + (entry.shiny ? ' ✦' : '');
      txt(ctx, name, x + 74, ry - 9, 17.5, '#ffffff', 'left', 800);
      txt(ctx, CCA.formatWeight(entry.kg), x + 74, ry + 12, 15, '#bfe8ff', 'left', 600);
      txt(ctx, '+' + CCA.formatCoins(entry.value), x + w - 16, ry, 19, '#ffd94d', 'right', 900);
    }
  }
  ctx.fillStyle = 'rgba(160,240,255,0.35)';
  ctx.fillRect(x + 16, y + h - 38, w - 32, 2);
  txt(ctx, 'Day worth', x + 18, y + h - 19, 18, '#bfe8ff', 'left', 700);
  txt(ctx, CCA.formatCoins(G.day.worth) + ' coins', x + w - 16, y + h - 19, 20, '#ffd94d', 'right', 900);
  return h;
}

function drawQuestStrip(ctx, G) {
  // Compact quest board stacked above the catch log on the left, clear of
  // the market stall so its sign and awning stay visible.
  var x = 14, y = 328, w = 308;
  panel(ctx, x, y, w, 104, 'rgba(6,58,79,0.78)');
  txt(ctx, 'Stall Quests', x + 16, y + 22, 18, '#ffe9b0', 'left', 900);
  for (var i = 0; i < CCA.QUESTS.length; i++) {
    var q = CCA.QUESTS[i];
    var done = !!G.day.questsDone[q.id];
    var prog = Math.min(q.target, q.progress(G.day));
    var ry = y + 48 + i * 24;
    txt(ctx, done ? '✓' : '○', x + 18, ry, 17, done ? '#7dffb0' : '#bfe8ff', 'left', 900);
    txt(ctx, q.text, x + 42, ry, 16.5, done ? '#7dffb0' : '#ffffff', 'left', 700);
    txt(ctx, done ? '+' + q.reward : prog + '/' + q.target, x + w - 14, ry, 16,
      done ? '#ffd94d' : '#bfe8ff', 'right', 800);
  }
}

function drawMeter(ctx, x, y, w, label, frac, zones, markerColour) {
  ctx.font = '900 21px ' + FONT;
  var labelW = ctx.measureText(label).width + 36;
  rr(ctx, x + w / 2 - labelW / 2, y - 38, labelW, 34, 17);
  ctx.fillStyle = 'rgba(5,52,74,0.82)';
  ctx.fill();
  txt(ctx, label, x + w / 2, y - 20, 21, '#ffffff', 'center', 900);
  rr(ctx, x - 4, y - 4, w + 8, 34, 17);
  ctx.fillStyle = 'rgba(5,52,74,0.85)';
  ctx.fill();
  for (var i = 0; i < zones.length; i++) {
    var zx = x + zones[i][0] * w, zw = (zones[i][1] - zones[i][0]) * w;
    ctx.fillStyle = zones[i][2];
    ctx.beginPath();
    ctx.rect(zx, y, zw, 26);
    ctx.fill();
  }
  rr(ctx, x, y, w, 26, 13);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
  var mx = x + CCA.clamp(frac, 0, 1) * w;
  ctx.beginPath();
  ctx.moveTo(mx, y - 8); ctx.lineTo(mx - 9, y - 20); ctx.lineTo(mx + 9, y - 20);
  ctx.closePath();
  ctx.fillStyle = markerColour || '#ffffff';
  ctx.fill();
  ctx.fillRect(mx - 2.4, y - 2, 4.8, 30);
}

function drawHint(ctx, G, text) {
  ctx.fillStyle = 'rgba(5,52,74,0.78)';
  ctx.fillRect(0, CCA.H - 40, CCA.W, 40);
  txt(ctx, text, CCA.W / 2, CCA.H - 19, 19, '#e8fbff', 'center', 700);
}

function drawBanner(ctx, G) {
  if (!G.banner || G.banner.age > G.banner.life) return;
  var b = G.banner;
  var a = Math.min(1, (b.life - b.age) / 0.4, b.age / 0.18 + 0.01);
  var scale = CCA.easeOutBack(Math.min(1, b.age / 0.3));
  ctx.save();
  ctx.globalAlpha = CCA.clamp(a, 0, 1);
  ctx.translate(CCA.W / 2, 128);
  ctx.scale(scale, scale);
  ctx.font = '900 44px ' + FONT;
  var titleW = ctx.measureText(b.text).width;
  ctx.font = '700 21px ' + FONT;
  var subW = b.sub ? ctx.measureText(b.sub).width : 0;
  var w = Math.max(titleW, subW, 380) + 72;
  panel(ctx, -w / 2, -42, w, b.sub ? 96 : 78, 'rgba(6,58,79,0.9)');
  txt(ctx, b.text, 0, b.sub ? -14 : 0, 44, b.colour || '#ffd94d', 'center', 900);
  if (b.sub) txt(ctx, b.sub, 0, 26, 21, '#ffffff', 'center', 700);
  ctx.restore();
}

// ---- shop, catch card, title, day end ---------------------------------------

function drawShopIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  if (kind === 'rod') {
    ctx.strokeStyle = '#d9a45c'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-26, 26); ctx.quadraticCurveTo(6, -8, 30, -30); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, -30); ctx.quadraticCurveTo(38, 2, 30, 22); ctx.stroke();
    ctx.beginPath(); ctx.arc(-14, 14, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#37474f'; ctx.fill();
    ctx.beginPath(); ctx.arc(-14, 14, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd94d'; ctx.fill();
  } else if (kind === 'line') {
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#9fd8ff'; ctx.fill();
    ctx.strokeStyle = '#1479c9'; ctx.lineWidth = 3;
    for (var i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(0, 0, 8 + i * 6, 0.4, Math.PI * 1.7); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
  } else if (kind === 'bait') {
    // A plump shrimp.
    ctx.strokeStyle = '#ff8c69'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(2, 2, 20, -0.6, Math.PI * 1.25); ctx.stroke();
    ctx.strokeStyle = '#e86a4e'; ctx.lineWidth = 3;
    for (var s = 0; s < 4; s++) {
      var a = -0.2 + s * 0.62;
      ctx.beginPath();
      ctx.moveTo(2 + Math.cos(a) * 14, 2 + Math.sin(a) * 14);
      ctx.lineTo(2 + Math.cos(a) * 27, 2 + Math.sin(a) * 27);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(20, -14, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#26313a'; ctx.fill();
  } else {
    // A shiny lure fish.
    var lureFish = { id: 'lure', top: '#ffb84d', belly: '#ffe9a8', accent: '#ff5e5e', pattern: 'stripes', shape: 'slim' };
    CCA.drawFish(ctx, lureFish, 2, 0, 56, 1, 0.6, true);
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(4, 22, 7, 0.3, Math.PI * 1.5); ctx.stroke();
  }
  ctx.restore();
}

function drawShop(ctx, G) {
  var x = 344, y = 70, w = 922, h = 606;
  panel(ctx, x, y, w, h, 'rgba(7, 64, 88, 0.94)');
  txt(ctx, 'Market Stall', x + 28, y + 36, 34, '#ffe9b0', 'left', 900);
  txt(ctx, 'Spend coins on gear — catch rarer, heavier fish', x + 28, y + 68, 19, '#bfe8ff', 'left', 600);
  txt(ctx, 'Coins  ' + CCA.formatCoins(G.day.coins), x + w - 28, y + 36, 30, '#ffd94d', 'right', 900);
  txt(ctx, 'Day worth  ' + CCA.formatCoins(G.day.worth), x + w - 28, y + 68, 19, '#ffb84d', 'right', 800);

  for (var i = 0; i < CCA.SHOP.length; i++) {
    var item = CCA.SHOP[i];
    var level = G.gear[item.id];
    var maxed = level >= item.maxLevel;
    var price = maxed ? null : item.prices[level];
    var afford = !maxed && G.day.coins >= price;
    var ry = y + 92 + i * 108;
    rr(ctx, x + 20, ry, w - 40, 96, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(160,240,255,0.3)';
    ctx.stroke();

    rr(ctx, x + 36, ry + 14, 68, 68, 14);
    ctx.fillStyle = 'rgba(14,157,181,0.5)';
    ctx.fill();
    drawShopIcon(ctx, item.icon, x + 70, ry + 48);

    txt(ctx, item.name, x + 124, ry + 26, 25, '#ffffff', 'left', 900);
    txt(ctx, item.levelNames[level], x + 124, ry + 54, 19, '#7de8c3', 'left', 700);
    txt(ctx, item.blurb, x + 124, ry + 78, 17, '#bfe8ff', 'left', 600);

    // Level pips.
    for (var p = 0; p < item.maxLevel; p++) {
      ctx.beginPath();
      ctx.arc(x + 470 + p * 30, ry + 30, 10, 0, Math.PI * 2);
      ctx.fillStyle = p < level ? '#ffd94d' : 'rgba(255,255,255,0.22)';
      ctx.fill();
      if (p < level) {
        ctx.beginPath(); ctx.arc(x + 470 + p * 30, ry + 30, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = '#fff7d6'; ctx.fill();
      }
    }
    txt(ctx, 'Level ' + level + ' / ' + item.maxLevel, x + 470, ry + 62, 17, '#bfe8ff', 'left', 700);
    txt(ctx, 'Key ' + (i + 1), x + 470, ry + 82, 15, '#8fc7dd', 'left', 600);

    // Buy button (geometry matches CCA.buttonsFor).
    var bx = 1052, by = 176 + i * 108, bw = 168, bh = 56;
    var hover = G.mouse.x >= bx && G.mouse.x <= bx + bw && G.mouse.y >= by && G.mouse.y <= by + bh;
    rr(ctx, bx, by, bw, bh, 14);
    ctx.fillStyle = maxed ? 'rgba(255,255,255,0.18)' : (afford ? (hover ? '#ffd94d' : '#ffb84d') : 'rgba(255,255,255,0.25)');
    ctx.fill();
    if (maxed) {
      txt(ctx, 'MAX', bx + bw / 2, by + bh / 2, 23, '#bfe8ff', 'center', 900);
    } else {
      txt(ctx, CCA.formatCoins(price) + ' coins', bx + bw / 2, by + bh / 2 - 11, 21,
        afford ? '#5e2a14' : '#d7e6ec', 'center', 900);
      txt(ctx, afford ? 'Buy upgrade' : 'Not enough yet', bx + bw / 2, by + bh / 2 + 15, 15,
        afford ? '#7a4322' : '#a9c6d4', 'center', 700);
    }
  }

  var close = CCA.buttonsFor(G).filter(function (b) { return b.id === 'closeshop'; })[0];
  rr(ctx, close.x, close.y, close.w, close.h, 14);
  ctx.fillStyle = '#0e9db5'; ctx.fill();
  txt(ctx, close.label, close.x + close.w / 2, close.y + close.h / 2, 19, '#ffffff', 'center', 900);
  txt(ctx, 'Gear stays yours for the whole day', x + 28, y + h - 24, 18, '#bfe8ff', 'left', 600);
}

function drawCatchCard(ctx, G) {
  var c = G.catchCard;
  if (!c) return;
  var species = CCA.speciesById(c.speciesId);
  var rarity = CCA.RARITIES[c.rarity];
  var pop = CCA.easeOutBack(Math.min(1, G.stateTime / 0.35));
  ctx.save();
  ctx.translate(680, 356);
  ctx.scale(pop, pop);
  ctx.translate(-680, -356);
  var x = 420, y = 118, w = 520, h = 432;
  panel(ctx, x, y, w, h, 'rgba(7, 64, 88, 0.95)');
  // Rarity ribbon.
  rr(ctx, x + 24, y + 22, w - 48, 44, 22);
  ctx.fillStyle = rarity.colour;
  ctx.fill();
  var stars = '';
  for (var i = 0; i < rarity.stars; i++) stars += '★';
  txt(ctx, rarity.label.toUpperCase() + '  ' + stars, x + w / 2, y + 45, 24, '#0b3550', 'center', 900);

  // The fish, big, in a sunlit pool disc.
  var pool = ctx.createRadialGradient(x + w / 2, y + 188, 20, x + w / 2, y + 188, 150);
  pool.addColorStop(0, '#aef3ff');
  pool.addColorStop(1, '#17b3d9');
  ctx.beginPath(); ctx.arc(x + w / 2, y + 188, 112, 0, Math.PI * 2);
  ctx.fillStyle = pool; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
  CCA.drawFish(ctx, species, x + w / 2, y + 188, 300, 1, G.t * 6, c.shiny);

  txt(ctx, (c.shiny ? 'Shiny ' : '') + c.name, x + w / 2, y + 332, 36, '#ffffff', 'center', 900);
  txt(ctx, CCA.formatWeight(c.kg) + (c.trophy ? '  ·  TROPHY SIZE!' : ''),
    x + w / 2, y + 366, 22, '#bfe8ff', 'center', 700);
  txt(ctx, '+' + CCA.formatCoins(c.value) + ' coins', x + w / 2, y + 400, 30, '#ffd94d', 'center', 900);
  ctx.restore();

  txtShadow(ctx, 'Catch #' + G.day.caught + ' — counted and added to your log',
    680, 574, 22, '#ffffff', 'center', 800);
  var btn = CCA.buttonsFor(G).filter(function (b) { return b.id === 'continue'; })[0];
  if (btn) {
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 16);
    ctx.fillStyle = '#ffb84d'; ctx.fill();
    txt(ctx, btn.label + '  (Space)', btn.x + btn.w / 2, btn.y + btn.h / 2, 22, '#5e2a14', 'center', 900);
  }
}

function drawTitle(ctx, G) {
  txtShadow(ctx, 'Coral Cove Angler', CCA.W / 2 + 90, 128, 76, '#ffffff', 'center', 900);
  txtShadow(ctx, 'Cast into the reef. Fight the fish. Feed the market stall.',
    CCA.W / 2 + 90, 182, 25, '#e8fbff', 'center', 700);

  // A mahi leaping beside the title, droplets trailing.
  var leap = Math.sin(G.t * 1.6);
  CCA.drawFish(ctx, CCA.speciesById('mahi'), 898, 248 - Math.abs(leap) * 26, 196, -1, G.t * 9, false);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (var i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(842 + i * 13, CCA.SURFACE_Y - 6 - Math.sin(i * 0.9 + G.t * 6) * 12, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  var btn = CCA.buttonsFor(G)[0];
  var hover = G.mouse.x >= btn.x && G.mouse.x <= btn.x + btn.w && G.mouse.y >= btn.y && G.mouse.y <= btn.y + btn.h;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 20);
  ctx.fillStyle = hover ? '#ffd94d' : '#ffb84d';
  ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  txt(ctx, '▶  Start Fishing', btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 30, '#5e2a14', 'center', 900);

  // How-to strip: three beats of the loop.
  var cards = [
    { title: '1 · CAST', body: 'Aim with mouse or ← →\nHold & release Space\nin the green zone' },
    { title: '2 · HOOK & REEL', body: 'Press Space when the\nfish bites, then hold to\nreel — mind the tension!' },
    { title: '3 · SELL & UPGRADE', body: 'Every catch is counted\nand logged. Spend coins\nat the market stall.' }
  ];
  for (var c = 0; c < 3; c++) {
    var cx = 352 + c * 302;
    panel(ctx, cx, 452, 282, 150, 'rgba(6,58,79,0.86)');
    txt(ctx, cards[c].title, cx + 141, 484, 23, '#ffd94d', 'center', 900);
    var lines = cards[c].body.split('\n');
    for (var l = 0; l < lines.length; l++) {
      txt(ctx, lines[l], cx + 141, 518 + l * 27, 19, '#ffffff', 'center', 600);
    }
  }
  if (G.best.worth > 0) {
    txtShadow(ctx, 'Best day so far: ' + CCA.formatCoins(G.best.worth) + ' coins · ' + G.best.caught + ' fish',
      CCA.W / 2, 648, 21, '#ffe9b0', 'center', 800);
  }
  drawHint(ctx, G, '12 casts before sundown · deeper water hides rarer fish · M mute · P pause');
}

function drawDayEnd(ctx, G) {
  ctx.fillStyle = 'rgba(4, 40, 60, 0.45)';
  ctx.fillRect(0, 0, CCA.W, CCA.H);
  var x = 340, y = 84, w = 600, h = 560;
  panel(ctx, x, y, w, h, 'rgba(7,64,88,0.96)');
  txt(ctx, 'Sundown at the Cove', x + w / 2, y + 46, 40, '#ffe9b0', 'center', 900);
  txt(ctx, 'The stall keeper counts the day\'s catch', x + w / 2, y + 84, 20, '#bfe8ff', 'center', 600);

  var rows = [
    ['Fish caught', String(G.day.caught)],
    ['Day worth', CCA.formatCoins(G.day.worth) + ' coins'],
    ['Coins in pocket', CCA.formatCoins(G.day.coins)],
    ['Heaviest fish', G.day.heaviest ? G.day.heaviest.name + ' · ' + CCA.formatWeight(G.day.heaviest.kg) : '—'],
    ['Best day ever', CCA.formatCoins(Math.max(G.best.worth, G.day.worth)) + ' coins']
  ];
  for (var i = 0; i < rows.length; i++) {
    var ry = y + 132 + i * 46;
    if (i % 2 === 0) {
      rr(ctx, x + 36, ry - 21, w - 72, 42, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fill();
    }
    txt(ctx, rows[i][0], x + 56, ry, 21, '#bfe8ff', 'left', 700);
    txt(ctx, rows[i][1], x + w - 56, ry, 23, '#ffffff', 'right', 900);
  }

  // Top three catches of the day.
  txt(ctx, 'Top catches', x + 56, y + 386, 21, '#ffd94d', 'left', 900);
  var top = G.day.log.slice().sort(function (a, b) { return b.value - a.value; }).slice(0, 3);
  if (top.length === 0) {
    txt(ctx, 'The reef kept its secrets today.', x + 56, y + 420, 19, '#bfe8ff', 'left', 600);
  }
  for (i = 0; i < top.length; i++) {
    var entry = top[i];
    var ty = y + 420 + i * 38;
    CCA.drawFish(ctx, CCA.speciesById(entry.speciesId), x + 84, ty, 52, 1, 1.2, entry.shiny);
    txt(ctx, entry.name, x + 124, ty, 20, '#ffffff', 'left', 800);
    txt(ctx, CCA.formatWeight(entry.kg), x + 360, ty, 19, '#bfe8ff', 'left', 600);
    txt(ctx, '+' + CCA.formatCoins(entry.value), x + w - 56, ty, 21, '#ffd94d', 'right', 900);
  }

  var btn = CCA.buttonsFor(G)[0];
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 16);
  ctx.fillStyle = '#ffb84d'; ctx.fill();
  txt(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, 23, '#5e2a14', 'center', 900);
}

function drawOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(4, 40, 60, 0.55)';
  ctx.fillRect(0, 0, CCA.W, CCA.H);
  var x = 390, y = 150, w = 500, h = G.help ? 430 : 240;
  panel(ctx, x, y, w, h, 'rgba(7,64,88,0.96)');
  if (G.help) {
    txt(ctx, 'How to Fish', x + w / 2, y + 44, 34, '#ffe9b0', 'center', 900);
    var lines = [
      ['Aim', 'Mouse or ← →'],
      ['Cast', 'Hold Space, release in green'],
      ['Hook', 'Space / click at the bite !'],
      ['Reel', 'Hold to reel, release to ease'],
      ['Shop', 'B  ·  buy with 1–4'],
      ['Log', 'L'],
      ['Pause / Mute', 'P / M'],
      ['Restart day', 'R']
    ];
    for (var i = 0; i < lines.length; i++) {
      txt(ctx, lines[i][0], x + 48, y + 98 + i * 40, 21, '#ffd94d', 'left', 800);
      txt(ctx, lines[i][1], x + w - 48, y + 98 + i * 40, 21, '#ffffff', 'right', 600);
    }
    txt(ctx, 'Press H or Esc to close', x + w / 2, y + h - 30, 18, '#bfe8ff', 'center', 600);
  } else {
    txt(ctx, 'Paused', x + w / 2, y + 64, 44, '#ffffff', 'center', 900);
    txt(ctx, 'The tide waits for no one… except now.', x + w / 2, y + 112, 20, '#bfe8ff', 'center', 600);
    txt(ctx, 'Press P to keep fishing', x + w / 2, y + 168, 22, '#ffd94d', 'center', 800);
  }
}

// ---- scene composition -------------------------------------------------------

CCA.render = function (ctx, G) {
  drawSky(ctx, G);
  drawSea(ctx, G);
  drawWildlife(ctx, G);

  var inGame = G.state !== 'title';
  var fishing = ['aim', 'charging', 'flying', 'waiting', 'bite', 'reeling'].indexOf(G.state) !== -1;

  if (G.state === 'aim' || G.state === 'charging') drawTarget(ctx, G);

  // The approaching / biting fish, cruising to the hook.
  if ((G.state === 'waiting' || G.state === 'bite') && G.fish) {
    var f = G.fish;
    CCA.drawFish(ctx, f.species, f.x, f.y, f.size, f.dir, G.t * 8, false);
  }

  // Hook and bait under the bobber while waiting.
  if (G.state === 'waiting' || G.state === 'bite') {
    ctx.beginPath();
    ctx.moveTo(G.bobber.x, CCA.SURFACE_Y + 4);
    ctx.quadraticCurveTo(G.bobber.x + 6, (CCA.SURFACE_Y + G.hook.y) / 2, G.hook.x, G.hook.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Bait morsel and hook glint.
    ctx.beginPath(); ctx.arc(G.hook.x, G.hook.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8c69'; ctx.fill();
    ctx.beginPath(); ctx.arc(G.hook.x + 3, G.hook.y + 8, 6, 0.4, Math.PI * 1.6);
    ctx.strokeStyle = '#e8f4f8'; ctx.lineWidth = 2.6; ctx.stroke();
  }

  // The hooked fish, thrashing on the line — the cover moment.
  if (G.state === 'reeling' && G.fish) {
    var hf = G.fish;
    ctx.save();
    ctx.translate(hf.x, hf.y);
    ctx.rotate(Math.sin(G.t * 5.2) * 0.14 - 0.1);
    ctx.translate(-hf.x, -hf.y);
    CCA.drawFish(ctx, hf.species, hf.x, hf.y, hf.size, -1, G.t * 13, hf.catch.shiny);
    ctx.restore();
    // Splash ring where it breaks the surface.
    if (hf.y < CCA.SURFACE_Y + 70) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      for (var r = 0; r < 3; r++) {
        ctx.globalAlpha = 0.85 - r * 0.25;
        ctx.beginPath();
        ctx.ellipse(hf.x, CCA.SURFACE_Y + 5, 54 + r * 30 + Math.sin(G.t * 6) * 6, 11 + r * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawIsland(ctx, G);
  drawAngler(ctx, G);

  // Fishing line over everything, from rod tip to its business end.
  if (G.state === 'flying') {
    drawLineTo(ctx, G, G.cast.x, G.cast.y, 26);
    drawBobber(ctx, G.cast.x, G.cast.y, 0);
  } else if (G.state === 'waiting' || G.state === 'bite') {
    var dip = G.state === 'bite' ? 12 + Math.sin(G.t * 22) * 4 : Math.sin(G.t * 2.6) * 3;
    drawLineTo(ctx, G, G.bobber.x, CCA.SURFACE_Y + dip, 34);
    drawBobber(ctx, G.bobber.x, CCA.SURFACE_Y + dip, 0);
    if (G.state === 'bite') {
      // The bite alert: a big bouncing exclamation over the bobber.
      var bounce = Math.abs(Math.sin(G.t * 7)) * 14;
      ctx.beginPath(); ctx.arc(G.bobber.x, CCA.SURFACE_Y - 74 - bounce, 27, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4757'; ctx.fill();
      ctx.lineWidth = 3.4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      txt(ctx, '!', G.bobber.x, CCA.SURFACE_Y - 72 - bounce, 40, '#ffffff', 'center', 900);
      txtShadow(ctx, 'BITE! Press Space!', G.bobber.x, CCA.SURFACE_Y - 122 - bounce, 27, '#ffffff', 'center', 900);
    }
  } else if (G.state === 'reeling' && G.fish) {
    drawLineTo(ctx, G, G.fish.x - G.fish.size * 0.48, G.fish.y - 4, -6);
  } else if (G.state === 'aim' || G.state === 'charging') {
    // Idle line dangling from the tip with the bobber ready.
    var tip = CCA.rodTip(G);
    var sway = Math.sin(G.t * 1.8) * 7;
    drawLineTo(ctx, G, tip.x + sway, tip.y + 64, 8);
    drawBobber(ctx, tip.x + sway, tip.y + 72, 0);
  }

  drawParticles(ctx, G);

  if (G.state === 'title') {
    drawTitle(ctx, G);
    drawBanner(ctx, G);
    return;
  }

  drawHud(ctx, G);
  drawQuestStrip(ctx, G);

  // The log lives bottom-left whenever there is anything to show, and on
  // demand with L. In the shop it stays put so the day's worth is visible
  // while spending.
  if (G.day.log.length > 0 || G.showLog || G.state === 'shop' || G.state === 'caught') {
    drawLogPanel(ctx, G, 14, -1, 308, 4);
  }

  if (G.state === 'charging') {
    drawMeter(ctx, 470, 618, 520, 'CAST POWER — release in the green!', G.power / 100,
      [[0, 0.45, '#57b6ff'], [0.45, 0.72, '#3ddc84'], [0.72, 0.88, '#ffd94d'], [0.88, 1, '#ff5e5e']],
      '#ffffff');
  }
  if (G.state === 'reeling') {
    var t = G.fight.tension / 100;
    drawMeter(ctx, 470, 606, 520,
      G.fight.running ? 'IT RUNS! Ease off!' : 'LINE TENSION — hold to reel, release to ease',
      t,
      [[0, 0.14, '#57b6ff'], [0.14, 0.68, '#3ddc84'], [0.68, 0.88, '#ffd94d'], [0.88, 1, '#ff5e5e']],
      t > 0.88 ? '#ff5e5e' : '#ffffff');
    // Reel progress: how close the fish is to the dock.
    var prog = 1 - G.fight.distance;
    rr(ctx, 466, 652, 528, 22, 11);
    ctx.fillStyle = 'rgba(5,52,74,0.85)'; ctx.fill();
    rr(ctx, 470, 655, 520 * CCA.clamp(prog, 0, 1), 16, 8);
    ctx.fillStyle = '#3ddc84'; ctx.fill();
    txt(ctx, 'REELING IN  ' + Math.round(prog * 100) + '%', 730, 663, 15, '#ffffff', 'center', 900);
  }

  if (G.state === 'shop') drawShop(ctx, G);
  if (G.state === 'caught') drawCatchCard(ctx, G);
  if (G.state === 'dayend') drawDayEnd(ctx, G);

  drawBanner(ctx, G);
  if (G.message && G.message.age < G.message.life) {
    var ma = Math.min(1, (G.message.life - G.message.age) / 0.35);
    ctx.save();
    ctx.globalAlpha = ma;
    txtShadow(ctx, G.message.text, 730, 226, 27, '#ffffff', 'center', 900);
    ctx.restore();
  }

  if (fishing || G.state === 'caught') {
    var hints = {
      aim: 'Aim: mouse / ← →  ·  Hold Space to cast  ·  B shop  ·  L log  ·  H help',
      charging: 'Release Space in the green zone for a perfect cast!',
      flying: 'Away it goes…',
      waiting: 'Wait for the bite… (Space now scares it off)',
      bite: 'BITE! Press Space / click to hook it!',
      reeling: 'Hold Space / mouse to reel · release when tension runs red',
      caught: 'Space to keep fishing · B to visit the stall'
    };
    drawHint(ctx, G, hints[G.state] || '');
  } else if (G.state === 'shop') {
    drawHint(ctx, G, 'Buy with mouse or keys 1–4 · B / Esc back to the dock');
  }

  if (G.paused || G.help) drawOverlay(ctx, G);
};
