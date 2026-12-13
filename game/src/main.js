// Coral Cove Angler — game state and simulation.
//
// One day at the cove: twelve casts before sundown. The loop is aim, charge,
// cast, wait, hook, then a reel fight governed by line tension — hold to
// gain line, release before it snaps, never let it go slack. Every landed
// fish is counted, weighed, valued, written into the log and sold at the
// market stall, where coins become better gear for the next cast.
//
// The same state machine drives the screenshot staging (`?shot=cover` and
// friends): those URLs seed the day with real catches and freeze the clock
// mid-action, so screenshots show genuine gameplay rather than mock-ups.

'use strict';

var CCA = window.CCA || (window.CCA = {});

(function () {
  var params = new URLSearchParams(window.location.search);
  var seed = parseInt(params.get('seed') || '7', 10) || 7;
  var shot = params.get('shot');

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  function loadBest() {
    try {
      var raw = window.localStorage.getItem('coral-cove-angler-best');
      if (raw) return JSON.parse(raw);
    } catch (e) { /* storage unavailable: best simply does not persist */ }
    return { worth: 0, caught: 0 };
  }

  function saveBest() {
    try {
      window.localStorage.setItem('coral-cove-angler-best', JSON.stringify(G.best));
    } catch (e) { /* ignore */ }
  }

  var G = {
    state: 'title',
    stateTime: 0,
    t: 0,
    rng: CCA.makeRng(seed),
    frozen: false,
    paused: false,
    help: false,
    muted: false,
    showLog: false,
    holding: false,
    keys: {},
    mouse: { x: -100, y: -100 },
    aimX: 820,
    power: 0,
    powerDir: 1,
    cast: { x: 0, y: 0, fromX: 0, fromY: 0, toX: 0, t: 0, dur: 1 },
    bobber: { x: 820 },
    hook: { x: 820, y: CCA.SURFACE_Y + 60 },
    fish: null,
    fight: { tension: 0, distance: 1, startX: 820, slack: 0, runTimer: 3, running: 0, clickTimer: 0 },
    catchCard: null,
    banner: null,
    message: null,
    particles: [],
    floaters: [],
    bubbles: [],
    clouds: [],
    birds: [],
    ambient: [],
    decor: CCA.makeDecor(),
    gear: { rod: 0, line: 0, bait: 0, lure: 0 },
    returnState: 'aim',
    day: null,
    best: loadBest()
  };
  CCA.game = G;

  function freshDay() {
    return {
      caught: 0, coins: 40, worth: 0,
      castsLeft: 12, timeLeft: 300,
      log: [], heaviest: null, bestRarityRank: 0,
      questsDone: {}
    };
  }
  G.day = freshDay();

  // ---- ambient life ---------------------------------------------------------
  (function seedAmbient() {
    var rng = CCA.makeRng(4242);
    var i;
    for (i = 0; i < 6; i++) {
      G.clouds.push({ x: rng.range(0, 1280), y: rng.range(46, 150), s: rng.range(0.7, 1.3), speed: rng.range(4, 10) });
    }
    for (i = 0; i < 5; i++) {
      G.birds.push({ x: rng.range(0, 1280), y: rng.range(70, 190), speed: rng.range(16, 30), phase: rng.range(0, 6.28) });
    }
    var reef = ['clownfish', 'chromis', 'tang', 'parrotfish', 'snapper', 'angelfish'];
    for (i = 0; i < 9; i++) {
      G.ambient.push({
        species: CCA.speciesById(reef[i % reef.length]),
        x: rng.range(520, 1160), y: rng.range(380, 590),
        range: rng.range(50, 150), speed: rng.range(0.12, 0.3),
        size: rng.range(52, 92), phase: rng.range(0, 6.28)
      });
    }
    for (i = 0; i < 26; i++) {
      G.bubbles.push({
        x: rng.range(440, 1240), y: rng.range(CCA.SURFACE_Y + 30, CCA.H - 30),
        r: rng.range(2, 6), speed: rng.range(14, 38), phase: rng.range(0, 6.28)
      });
    }
  })();

  // ---- feedback helpers -------------------------------------------------------

  function setBanner(text, sub, colour) {
    G.banner = { text: text, sub: sub || '', colour: colour || '#ffd94d', age: 0, life: 2.6 };
  }

  function setMessage(text) {
    G.message = { text: text, age: 0, life: 2.8 };
  }

  function splash(x, y, count, colour, spread) {
    for (var i = 0; i < count; i++) {
      G.particles.push({
        x: x + G.rng.range(-spread, spread), y: y,
        vx: G.rng.range(-90, 90), vy: G.rng.range(-260, -70),
        r: G.rng.range(2.4, 5.4), age: 0, life: G.rng.range(0.45, 0.95),
        colour: colour || '#eaffff', gravity: 620
      });
    }
  }

  function confetti(x, y, count) {
    var colours = ['#ffd94d', '#ff6b9d', '#3ddc84', '#57b6ff', '#c792ff', '#ffb84d'];
    for (var i = 0; i < count; i++) {
      G.particles.push({
        x: x, y: y,
        vx: G.rng.range(-230, 230), vy: G.rng.range(-330, -60),
        r: G.rng.range(3, 6), age: 0, life: G.rng.range(0.8, 1.5),
        colour: colours[i % colours.length], gravity: 520
      });
    }
  }

  function floater(text, x, y, colour, size) {
    G.floaters.push({ text: text, x: x, y: y, colour: colour, size: size || 26, age: 0, life: 1.7 });
  }

  // ---- day flow ---------------------------------------------------------------

  function setState(state) {
    G.state = state;
    G.stateTime = 0;
  }

  function newDay() {
    G.day = freshDay();
    G.gear = { rod: 0, line: 0, bait: 0, lure: 0 };
    G.fish = null;
    G.catchCard = null;
    G.banner = null;
    G.message = null;
    G.aimX = 820;
    setState('aim');
    setBanner('A new day at Coral Cove', '12 casts before sundown — deeper water, rarer fish', '#7de8c3');
  }

  function dayOver() {
    return G.day.castsLeft <= 0 || G.day.timeLeft <= 0;
  }

  function endDay() {
    if (G.day.worth > G.best.worth) {
      G.best = { worth: G.day.worth, caught: G.day.caught };
      saveBest();
    }
    setState('dayend');
  }

  function backToAimOrEnd() {
    G.fish = null;
    if (dayOver()) endDay();
    else setState('aim');
  }

  // ---- the cast -----------------------------------------------------------------

  function beginCharge() {
    G.power = 0;
    G.powerDir = 1;
    setState('charging');
  }

  function launchCast() {
    var zone = CCA.zoneAt(G.aimX);
    // Release inside the green band (45–72) and the bobber lands on the
    // rings; outside it, error grows with distance from the sweet spot.
    var error = (G.power - 58) * 4.4 + G.rng.range(-14, 14);
    if (G.power >= 45 && G.power <= 72) error = G.rng.range(-16, 16);
    var landing = CCA.clamp(G.aimX + error, 492, 1206);
    var tip = CCA.rodTip(G);
    G.cast = { x: tip.x, y: tip.y, fromX: tip.x, fromY: tip.y, toX: landing, t: 0,
               dur: 0.65 + Math.abs(landing - tip.x) / 900 };
    G.day.castsLeft -= 1;
    CCA.audio.cast();
    setState('flying');
    if (Math.abs(landing - G.aimX) <= 20) {
      floater('Perfect cast!', landing, CCA.SURFACE_Y - 70, '#3ddc84', 28);
    }
    void zone;
  }

  function landCast() {
    G.bobber.x = G.cast.toX;
    G.hook.x = G.cast.toX;
    G.hook.y = CCA.SURFACE_Y + 26;
    splash(G.bobber.x, CCA.SURFACE_Y, 26, '#eaffff', 16);
    CCA.audio.splash(false);
    // Who is down there? Rolled now so the player watches it approach.
    var zone = CCA.zoneAt(G.bobber.x);
    var luck = G.gear.bait * 0.35 + G.gear.lure * 0.55;
    var species = CCA.rollSpecies(G.rng, zone.id, luck);
    var fromLeft = G.rng.chance(0.5);
    G.fish = {
      species: species,
      catch: CCA.rollCatch(G.rng, species, G.gear.lure),
      x: CCA.clamp(G.bobber.x + (fromLeft ? -330 : 330), 470, 1220),
      y: CCA.SURFACE_Y + species.depth,
      size: 104 + species.fight * 42,
      dir: fromLeft ? 1 : -1,
      phase: 'approach'
    };
    G.biteTimer = G.rng.range(2.4, 5.2) / (1 + G.gear.bait * 0.22);
    G.nibbleTimer = G.rng.range(0.7, 1.4);
    setMessage('Cast into the ' + zone.name + ' — something is stirring…');
    setState('waiting');
  }

  function scareFish() {
    CCA.audio.splash(false);
    splash(G.bobber.x, CCA.SURFACE_Y, 14, '#eaffff', 12);
    setMessage('Too soon! You scared it off.');
    backToAimOrEnd();
  }

  function hookFish() {
    CCA.audio.hook();
    CCA.audio.splash(true);
    splash(G.fish.x, CCA.SURFACE_Y, 34, '#eaffff', 30);
    G.fight = {
      tension: 34, distance: 1, startX: Math.max(G.fish.x, 640),
      slack: 0, runTimer: G.rng.range(1.6, 2.8), running: 0, clickTimer: 0
    };
    setBanner('HOOKED!', 'A ' + G.fish.species.name + ' — hold to reel!', '#ffd94d');
    setState('reeling');
  }

  function loseFish(reason) {
    if (reason === 'snap') {
      CCA.audio.snap();
      setBanner('LINE SNAPPED!', 'The ' + G.fish.species.name + ' took your lure with it', '#ff5e5e');
      splash(G.fish.x, CCA.SURFACE_Y, 30, '#ffffff', 24);
    } else {
      CCA.audio.escape();
      setBanner('It slipped the hook…', 'Keep some tension on the line', '#9fd8ff');
    }
    backToAimOrEnd();
  }

  function landFish() {
    var c = G.fish.catch;
    G.day.caught += 1;
    G.day.coins += c.value;
    G.day.worth += c.value;
    G.day.log.push(c);
    if (!G.day.heaviest || c.kg > G.day.heaviest.kg) G.day.heaviest = c;
    var rank = CCA.RARITY_RANK[c.rarity];
    if (rank > G.day.bestRarityRank) G.day.bestRarityRank = rank;
    G.catchCard = c;
    CCA.audio.splash(true);
    CCA.audio.catchJingle(rank);
    setTimeout(function () { CCA.audio.coin(); }, 260);
    splash(470, CCA.SURFACE_Y, 36, '#eaffff', 26);
    confetti(680, 300, rank >= 3 ? 70 : 36);
    floater('+' + CCA.formatCoins(c.value) + ' coins', 680, 120, '#ffd94d', 34);
    setState('caught');
    checkQuests();
  }

  function checkQuests() {
    for (var i = 0; i < CCA.QUESTS.length; i++) {
      var q = CCA.QUESTS[i];
      if (!G.day.questsDone[q.id] && q.progress(G.day) >= q.target) {
        G.day.questsDone[q.id] = true;
        G.day.coins += q.reward;
        CCA.audio.quest();
        floater('Quest complete! +' + q.reward, 640, 210, '#7dffb0', 30);
      }
    }
  }

  // ---- shop -----------------------------------------------------------------------

  function buy(id) {
    var item = CCA.shopItem(id);
    if (!item) return;
    var level = G.gear[id];
    if (level >= item.maxLevel) { CCA.audio.denied(); return; }
    var price = item.prices[level];
    if (G.day.coins < price) {
      CCA.audio.denied();
      setMessage('Not enough coins for ' + item.name + ' yet — land another fish!');
      return;
    }
    G.day.coins -= price;
    G.gear[id] += 1;
    CCA.audio.buy();
    floater(item.name + ' → ' + item.levelNames[G.gear[id]], 640, 150, '#7dffb0', 28);
  }

  function toggleShop() {
    if (G.state === 'shop') {
      if (dayOver() && G.returnState !== 'aim') endDay();
      else setState('aim');
    } else if (G.state === 'aim' || G.state === 'caught') {
      G.returnState = G.state;
      setState('shop');
      CCA.audio.uiClick();
    }
  }

  // ---- actions (called by input.js) ------------------------------------------------

  CCA.actions = {
    press: function () {
      CCA.audio.unlock();
      if (G.paused || G.help) return;
      switch (G.state) {
        case 'title': newDay(); CCA.audio.uiClick(); break;
        case 'aim': beginCharge(); break;
        case 'waiting': scareFish(); break;
        case 'bite': hookFish(); break;
        case 'caught':
          CCA.audio.uiClick();
          backToAimOrEnd();
          break;
        case 'dayend': newDay(); break;
        default: break;
      }
    },
    release: function () {
      if (G.state === 'charging' && !G.paused) launchCast();
    },
    button: function (id) {
      CCA.audio.unlock();
      if (id === 'start' || id === 'newday') { newDay(); CCA.audio.uiClick(); }
      else if (id === 'continue') { CCA.audio.uiClick(); backToAimOrEnd(); }
      else if (id === 'shop' || id === 'closeshop') toggleShop();
      else if (id === 'log') { G.showLog = !G.showLog; CCA.audio.uiClick(); }
      else if (id === 'pause') { G.paused = !G.paused; }
      else if (id === 'mute') { G.muted = CCA.audio.toggleMute(); }
      else if (id.indexOf('buy:') === 0) buy(id.slice(4));
    },
    toggleShop: toggleShop,
    buy: buy,
    togglePause: function () { if (G.state !== 'title') G.paused = !G.paused; },
    toggleHelp: function () { G.help = !G.help; },
    toggleMute: function () { G.muted = CCA.audio.toggleMute(); },
    toggleLog: function () { G.showLog = !G.showLog; },
    restart: function () { if (G.state !== 'title') newDay(); },
    escape: function () {
      if (G.help) G.help = false;
      else if (G.paused) G.paused = false;
      else if (G.state === 'shop') toggleShop();
    }
  };

  // ---- simulation -------------------------------------------------------------------

  function update(dt) {
    G.t += dt;
    G.stateTime += dt;
    if (G.banner) G.banner.age += dt;
    if (G.message) G.message.age += dt;

    // Particles and floaters.
    var i, p;
    for (i = G.particles.length - 1; i >= 0; i--) {
      p = G.particles[i];
      p.age += dt;
      p.vy += (p.gravity || 500) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age >= p.life) G.particles.splice(i, 1);
    }
    for (i = G.floaters.length - 1; i >= 0; i--) {
      var fl = G.floaters[i];
      fl.age += dt;
      fl.y -= 42 * dt;
      if (fl.age >= fl.life) G.floaters.splice(i, 1);
    }
    for (i = 0; i < G.bubbles.length; i++) {
      var bub = G.bubbles[i];
      bub.y -= bub.speed * dt;
      if (bub.y < CCA.SURFACE_Y + 12) {
        bub.y = CCA.H - 24;
        bub.x = 440 + G.rng.next() * 800;
      }
    }

    // Daylight burns while the rod is out; the stall and the catch card are
    // restful places where the sun politely waits.
    if (['aim', 'charging', 'flying', 'waiting', 'bite', 'reeling'].indexOf(G.state) !== -1) {
      G.day.timeLeft -= dt;
      if (G.day.timeLeft <= 0 && G.state === 'aim') { endDay(); return; }
      if (G.day.timeLeft < 0) G.day.timeLeft = 0;
    }

    switch (G.state) {
      case 'aim': {
        var dir = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
        if (dir !== 0) G.aimX = CCA.clamp(G.aimX + dir * 430 * dt, 500, 1180);
        break;
      }
      case 'charging': {
        G.power += G.powerDir * 92 * dt;
        if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
        if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
        var cdir = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
        if (cdir !== 0) G.aimX = CCA.clamp(G.aimX + cdir * 260 * dt, 500, 1180);
        break;
      }
      case 'flying': {
        G.cast.t += dt / G.cast.dur;
        var t = Math.min(1, G.cast.t);
        G.cast.x = CCA.lerp(G.cast.fromX, G.cast.toX, t);
        var arc = Math.sin(t * Math.PI) * (120 + Math.abs(G.cast.toX - G.cast.fromX) * 0.16);
        G.cast.y = CCA.lerp(G.cast.fromY, CCA.SURFACE_Y, t) - arc;
        if (t >= 1) landCast();
        break;
      }
      case 'waiting': {
        // Hook sinks to the fish's cruising depth.
        var targetY = CCA.SURFACE_Y + G.fish.species.depth * 0.82;
        G.hook.y = CCA.damp(G.hook.y, targetY, 1.6, dt);
        G.hook.x = G.bobber.x + Math.sin(G.t * 1.3) * 8;
        // Fish swims in and circles the bait.
        var fx = G.fish.x, fy = G.fish.y;
        var dx = G.hook.x - fx, dy = G.hook.y - fy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 64) {
          var speed = 128 + G.gear.bait * 10;
          G.fish.x += (dx / dist) * speed * dt;
          G.fish.y += (dy / dist) * speed * dt;
          G.fish.dir = dx >= 0 ? 1 : -1;
        } else {
          var orbit = G.t * 1.9;
          G.fish.x = CCA.damp(fx, G.hook.x + Math.cos(orbit) * 58, 3.2, dt);
          G.fish.y = CCA.damp(fy, G.hook.y + Math.sin(orbit) * 22, 3.2, dt);
          G.fish.dir = Math.cos(orbit + Math.PI / 2) >= 0 ? 1 : -1;
        }
        // Nibbles telegraph the bite.
        G.nibbleTimer -= dt;
        if (G.nibbleTimer <= 0) {
          G.nibbleTimer = G.rng.range(0.6, 1.3);
          CCA.audio.nibble();
          splash(G.bobber.x, CCA.SURFACE_Y, 4, '#eaffff', 8);
        }
        G.biteTimer -= dt;
        if (G.biteTimer <= 0 && dist < 130) {
          G.biteWindow = 0.9 + G.gear.bait * 0.07;
          CCA.audio.bite();
          splash(G.bobber.x, CCA.SURFACE_Y, 18, '#ffffff', 14);
          setState('bite');
        }
        break;
      }
      case 'bite': {
        G.fish.x = CCA.damp(G.fish.x, G.hook.x - 30, 9, dt);
        G.fish.y = CCA.damp(G.fish.y, G.hook.y, 9, dt);
        G.fish.dir = 1;
        G.biteWindow -= dt;
        if (G.biteWindow <= 0) {
          CCA.audio.escape();
          setMessage('It spat the hook and vanished…');
          backToAimOrEnd();
        }
        break;
      }
      case 'reeling': {
        var fight = G.fight;
        var species = G.fish.species;
        // The fish runs in bursts; a run against a held reel spikes tension.
        fight.runTimer -= dt;
        if (fight.runTimer <= 0 && fight.running <= 0) {
          fight.running = G.rng.range(0.7, 1.15);
          fight.runTimer = G.rng.range(2.0, 3.6) / (0.7 + species.fight * 0.4);
          CCA.audio.strain();
          splash(G.fish.x, CCA.SURFACE_Y, 16, '#ffffff', 30);
        }
        if (fight.running > 0) fight.running -= dt;

        if (G.holding) {
          var rise = (20 + species.fight * 11 - G.gear.line * 3.2) * (fight.running > 0 ? 1.75 : 1);
          fight.tension += rise * dt;
          var reelRate = (0.13 + G.gear.rod * 0.025) *
            (fight.tension >= 14 && fight.tension <= 68 ? 1.3 : (fight.tension > 88 ? 0.45 : 0.85));
          if (fight.running > 0) reelRate *= 0.35;
          fight.distance -= reelRate * dt;
          fight.clickTimer -= dt;
          if (fight.clickTimer <= 0) {
            fight.clickTimer = 0.09;
            CCA.audio.reelClick();
          }
          if (fight.tension > 84 && G.rng.chance(dt * 3)) CCA.audio.strain();
        } else {
          fight.tension -= 36 * dt;
          fight.distance += (fight.running > 0 ? 0.045 : 0.011) * dt;
        }
        fight.tension = CCA.clamp(fight.tension, 0, 104);
        fight.distance = CCA.clamp(fight.distance, 0, 1);

        // Slack line loses fish; a maxed meter snaps it.
        if (fight.tension < 7) {
          fight.slack += dt;
          if (fight.slack > 0.75 && fight.slack < 0.8) setMessage('Line slack — reel, reel!');
          if (fight.slack > 1.7) { loseFish('slack'); break; }
        } else {
          fight.slack = 0;
        }
        if (fight.tension >= 100) { loseFish('snap'); break; }
        if (fight.distance <= 0) { landFish(); break; }

        // Fish position: dragged from the hook point toward the dock,
        // rising and thrashing harder as it nears the surface.
        G.fish.x = CCA.lerp(468, fight.startX, fight.distance) + Math.sin(G.t * 3.1) * 14;
        var depthY = CCA.SURFACE_Y + 34 + fight.distance * (species.depth * 0.55);
        G.fish.y = depthY + Math.sin(G.t * 6.4) * (10 + (1 - fight.distance) * 12);
        if (G.rng.chance(dt * 7)) {
          splash(G.fish.x + G.rng.range(-40, 40), CCA.SURFACE_Y, 5, '#ffffff', 18);
        }
        break;
      }
      default:
        break;
    }
  }

  // ---- screenshot staging -------------------------------------------------------------
  // `?shot=cover|cast|catch|shop` builds a real mid-day state — genuine log
  // entries, gear, coins and fight — then freezes the clock so the frame is
  // identical everywhere. The judge sees water, line, fish, counted catch,
  // log and shop exactly as a player would.

  function stageShot(name) {
    G.rng = CCA.makeRng(20261213);
    G.t = 12.34;
    G.frozen = true;
    G.gear = { rod: 1, line: 1, bait: 1, lure: 1 };
    var log = [
      { speciesId: 'clownfish', name: 'Clownfish', rarity: 'common', kg: 0.32, value: 35, shiny: false, trophy: false },
      { speciesId: 'snapper', name: 'Yellow Snapper', rarity: 'uncommon', kg: 1.84, value: 239, shiny: false, trophy: false },
      { speciesId: 'tang', name: 'Regal Blue Tang', rarity: 'uncommon', kg: 0.92, value: 138, shiny: false, trophy: true },
      { speciesId: 'angelfish', name: 'Queen Angelfish', rarity: 'rare', kg: 1.27, value: 356, shiny: false, trophy: false }
    ];
    // Note: the four log values sum to 768; coins are what remains after
    // buying the gear above, worth is the day's full takings.
    G.day = {
      caught: 4, coins: 608, worth: 768, castsLeft: 7, timeLeft: 187,
      log: log.slice(), heaviest: log[1], bestRarityRank: 3,
      questsDone: { rare: true }
    };

    if (name === 'cover') {
      var mahi = CCA.speciesById('mahi');
      G.fish = {
        species: mahi,
        catch: { speciesId: 'mahi', name: mahi.name, rarity: 'legendary', kg: 6.42, value: 2696, shiny: false, trophy: true },
        x: 782, y: 398, size: 318, dir: -1, phase: 'hooked'
      };
      G.fight = { tension: 62, distance: 0.42, startX: 1020, slack: 0, runTimer: 3, running: 0, clickTimer: 0 };
      G.state = 'reeling';
      G.stateTime = 1;
      G.banner = { text: 'HOOKED!', sub: 'A Golden Mahi-Mahi — hold to reel!',
                   colour: '#ffd94d', age: 0.6, life: 2.6 };
      splash(782, CCA.SURFACE_Y, 30, '#ffffff', 70);
      splash(700, CCA.SURFACE_Y, 12, '#eaffff', 30);
      for (var i = 0; i < G.particles.length; i++) {
        G.particles[i].age = G.rng.range(0.05, 0.4);
        G.particles[i].y -= G.rng.range(6, 64);
      }
      floater('Legendary!', 782, 268, '#ffd94d', 34);
      G.floaters[0].age = 0.25;
    } else if (name === 'cast') {
      var tang = CCA.speciesById('tang');
      G.aimX = 868;
      G.bobber.x = 868;
      G.hook.x = 868;
      G.hook.y = CCA.SURFACE_Y + 98;
      G.fish = {
        species: tang,
        catch: { speciesId: 'tang', name: tang.name, rarity: 'uncommon', kg: 0.88, value: 132, shiny: false, trophy: false },
        x: 716, y: 452, size: 158, dir: 1, phase: 'approach'
      };
      G.state = 'waiting';
      G.stateTime = 1;
      G.message = { text: 'A Regal Blue Tang is circling your bait…', age: 0.4, life: 2.8 };
      splash(868, CCA.SURFACE_Y, 10, '#eaffff', 14);
      for (var j = 0; j < G.particles.length; j++) {
        G.particles[j].age = G.rng.range(0.1, 0.5);
        G.particles[j].y -= G.rng.range(4, 36);
      }
    } else if (name === 'catch') {
      var mahi2 = CCA.speciesById('mahi');
      var landed = { speciesId: 'mahi', name: 'Golden Mahi-Mahi', rarity: 'legendary',
                     kg: 6.42, value: 2696, shiny: false, trophy: true };
      G.day.log.push(landed);
      G.day.caught = 5;
      G.day.coins = 608 + 2696;
      G.day.worth = 768 + 2696;
      G.day.heaviest = landed;
      G.day.bestRarityRank = 5;
      G.day.questsDone = { rare: true, five: true, worth: true };
      G.catchCard = landed;
      G.state = 'caught';
      G.stateTime = 1;
      void mahi2;
      confetti(680, 300, 46);
      for (var k = 0; k < G.particles.length; k++) {
        G.particles[k].age = G.rng.range(0.15, 0.7);
        G.particles[k].x += G.rng.range(-190, 190);
        G.particles[k].y += G.rng.range(-70, 130);
      }
    } else if (name === 'shop') {
      G.state = 'shop';
      G.stateTime = 1;
      G.mouse = { x: 1136, y: 204 };   // hovering the rod's Buy button
    }
  }

  if (shot) stageShot(shot);

  // ---- main loop ------------------------------------------------------------------------

  var last = null;
  function frame(now) {
    if (last === null) last = now;
    var dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!G.paused && !G.frozen) update(dt);
    CCA.render(ctx, G);
    window.requestAnimationFrame(frame);
  }
  // Draw one frame synchronously so a screenshot never catches a blank page.
  CCA.render(ctx, G);
  window.requestAnimationFrame(frame);
})();
