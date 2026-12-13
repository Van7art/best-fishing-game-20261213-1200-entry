// Coral Cove Angler — keyboard, mouse and touch, translated into actions.
//
// One verb drives the whole game — press and release — so Space, a mouse
// click and a finger tap all mean the same thing in every state: cast, hook,
// reel, continue. Buttons are hit-tested first (using the same geometry the
// renderer draws), so clicking Shop never accidentally casts. Mouse position
// aims the cast; arrow keys aim too, for players who never touch the mouse.

'use strict';

var CCA = window.CCA || (window.CCA = {});

(function () {
  var G = CCA.game;
  var canvas = document.getElementById('game');

  function toGameCoords(event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (CCA.W / rect.width),
      y: (event.clientY - rect.top) * (CCA.H / rect.height)
    };
  }

  function buttonAt(x, y) {
    var buttons = CCA.buttonsFor(G);
    for (var i = buttons.length - 1; i >= 0; i--) {
      var b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }

  function aimAt(x) {
    if (G.state === 'aim' || G.state === 'charging') {
      G.aimX = CCA.clamp(x, 500, 1180);
    }
  }

  canvas.addEventListener('pointermove', function (event) {
    var pos = toGameCoords(event);
    G.mouse = pos;
    aimAt(pos.x);
    canvas.style.cursor = buttonAt(pos.x, pos.y) ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    canvas.focus();
    var pos = toGameCoords(event);
    G.mouse = pos;
    var btn = buttonAt(pos.x, pos.y);
    if (btn) {
      CCA.actions.button(btn.id);
      return;
    }
    aimAt(pos.x);
    G.holding = true;
    CCA.actions.press();
  });

  function endPointer() {
    if (!G.holding) return;
    G.holding = false;
    CCA.actions.release();
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', function () {
    G.mouse = { x: -100, y: -100 };
  });

  var GAME_KEYS = ['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

  window.addEventListener('keydown', function (event) {
    if (GAME_KEYS.indexOf(event.code) !== -1) event.preventDefault();
    CCA.audio.unlock();
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        G.keys.left = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        G.keys.right = true;
        break;
      case 'Space':
      case 'Enter':
        if (!event.repeat) {
          G.holding = true;
          CCA.actions.press();
        }
        break;
      case 'KeyB':
        if (!event.repeat) CCA.actions.toggleShop();
        break;
      case 'KeyL':
        if (!event.repeat) CCA.actions.toggleLog();
        break;
      case 'KeyP':
        if (!event.repeat) CCA.actions.togglePause();
        break;
      case 'KeyM':
        if (!event.repeat) CCA.actions.toggleMute();
        break;
      case 'KeyH':
        if (!event.repeat) CCA.actions.toggleHelp();
        break;
      case 'KeyR':
        if (!event.repeat) CCA.actions.restart();
        break;
      case 'Escape':
        CCA.actions.escape();
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
        if (G.state === 'shop' && !event.repeat) {
          var index = parseInt(event.code.slice(-1), 10) - 1;
          CCA.actions.buy(CCA.SHOP[index].id);
        }
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', function (event) {
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        G.keys.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        G.keys.right = false;
        break;
      case 'Space':
      case 'Enter':
        G.holding = false;
        CCA.actions.release();
        break;
      default:
        break;
    }
  });

  // Losing focus mid-reel should not leave the reel held down forever.
  window.addEventListener('blur', function () {
    G.holding = false;
    G.keys.left = false;
    G.keys.right = false;
  });
})();
