/* ScratchCraft 3D - touch controls layer. Writes "t*" stage variables that the game reads every frame. */
(function () {
  var forceTouch = /[?&]touch=1/.test(location.search);
  var isTouch = forceTouch || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  var varCache = {};
  function stageVar(name) {
    if (varCache[name]) return varCache[name];
    var st = vm.runtime.getTargetForStage(); if (!st) return null;
    for (var id in st.variables) { if (st.variables[id].name === name) { varCache[name] = st.variables[id]; return varCache[name]; } }
    return null;
  }
  function setV(n, val) { var v = stageVar(n); if (v) v.value = val; }
  function addV(n, d) { var v = stageVar(n); if (v) v.value = (Number(v.value) || 0) + d; }
  vm.runtime.on('PROJECT_LOADED', function () { varCache = {}; });

  var css = document.createElement('style');
  css.textContent = [
    'html,body{touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none;}',
    '#scOverlay{position:fixed;inset:0;z-index:50;pointer-events:none;display:none;font-family:sans-serif;}',
    '#scOverlay.on{display:block;}',
    '#scLook{position:absolute;inset:0;pointer-events:auto;}',
    '.scBtn{position:absolute;pointer-events:auto;border-radius:50%;background:rgba(20,25,40,.45);border:2px solid rgba(255,255,255,.55);',
    'color:#fff;font-weight:bold;display:flex;align-items:center;justify-content:center;text-shadow:0 1px 2px #000;}',
    '.scBtn.down{background:rgba(255,255,255,.35);}',
    '#scStick{position:absolute;pointer-events:auto;border-radius:50%;background:rgba(20,25,40,.35);border:2px solid rgba(255,255,255,.45);}',
    '#scKnob{position:absolute;left:50%;top:50%;border-radius:50%;background:rgba(255,255,255,.6);transform:translate(-50%,-50%);}'
  ].join('');
  document.head.appendChild(css);

  var ov = document.createElement('div'); ov.id = 'scOverlay';
  var look = document.createElement('div'); look.id = 'scLook'; ov.appendChild(look);
  var stick = document.createElement('div'); stick.id = 'scStick';
  var knob = document.createElement('div'); knob.id = 'scKnob'; stick.appendChild(knob); ov.appendChild(stick);
  var buttons = {};
  function mkBtn(key, label) { var b = document.createElement('div'); b.className = 'scBtn'; b.textContent = label; ov.appendChild(b); buttons[key] = b; return b; }
  mkBtn('jump', 'JUMP'); mkBtn('mine', 'MINE'); mkBtn('place', 'PLACE'); mkBtn('down', 'DOWN');
  mkBtn('fly', 'FLY'); mkBtn('craft', 'CRAFT');
  document.body.appendChild(ov);

  function layout() {
    var w = window.innerWidth, h = window.innerHeight, u = Math.min(w, h);
    var s = Math.round(u * 0.34);
    stick.style.width = stick.style.height = s + 'px';
    stick.style.left = Math.round(u * 0.06) + 'px'; stick.style.bottom = Math.round(u * 0.2) + 'px';
    knob.style.width = knob.style.height = Math.round(s * 0.42) + 'px';
    var big = Math.round(u * 0.17), small = Math.round(u * 0.12);
    function place(b, size, right, bottom) { b.style.width = b.style.height = size + 'px'; b.style.right = right + 'px'; b.style.bottom = bottom + 'px'; b.style.fontSize = Math.round(size * 0.22) + 'px'; }
    place(buttons.mine, big, Math.round(u * 0.05), Math.round(u * 0.36));
    place(buttons.jump, big, Math.round(u * 0.05), Math.round(u * 0.17));
    place(buttons.place, big, Math.round(u * 0.25), Math.round(u * 0.25));
    place(buttons.down, small, Math.round(u * 0.25), Math.round(u * 0.07));
    place(buttons.fly, small, Math.round(u * 0.05), h - small - Math.round(u * 0.05));
    place(buttons.craft, small, Math.round(u * 0.2), h - small - Math.round(u * 0.05));
  }
  window.addEventListener('resize', layout); layout();

  function stageRect() { var c = document.querySelector('canvas'); return c ? c.getBoundingClientRect() : null; }
  function toStage(x, y) { var r = stageRect(); if (!r) return null; return { x: (x - r.left) / r.width * 480 - 240, y: 180 - (y - r.top) / r.height * 360 }; }
  var wentFull = false;
  function goFull() {
    if (wentFull) return; wentFull = true;
    try { var d = document.documentElement; (d.requestFullscreen || d.webkitRequestFullscreen || function () {}).call(d); } catch (e) {}
    try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {}
  }

  // look area (also handles hotbar taps and "tap to start")
  var lookTouches = {};
  look.addEventListener('touchstart', function (e) {
    e.preventDefault(); goFull();
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i], sp = toStage(t.clientX, t.clientY);
      if (sp && sp.y < -134 && Math.abs(sp.x) < 182) { setV('tSlot', Math.max(1, Math.min(9, Math.floor((sp.x + 180) / 40) + 1))); continue; }
      lookTouches[t.identifier] = { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: Date.now() };
    }
  }, { passive: false });
  look.addEventListener('touchmove', function (e) {
    e.preventDefault();
    var r = stageRect(), k = r ? 480 / r.width : 1;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i], L = lookTouches[t.identifier]; if (!L) continue;
      addV('tLookDX', (t.clientX - L.x) * k); addV('tLookDY', (t.clientY - L.y) * k);
      L.x = t.clientX; L.y = t.clientY;
    }
  }, { passive: false });
  function lookEnd(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i], L = lookTouches[t.identifier]; if (!L) continue;
      if (Date.now() - L.t < 300 && Math.abs(t.clientX - L.sx) + Math.abs(t.clientY - L.sy) < 15) addV('tTapN', 1);
      delete lookTouches[t.identifier];
    }
  }
  look.addEventListener('touchend', lookEnd); look.addEventListener('touchcancel', lookEnd);

  // joystick
  var stickId = null;
  function stickMove(t) {
    var r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = r.width / 2;
    var dx = t.clientX - cx, dy = t.clientY - cy, d = Math.sqrt(dx * dx + dy * dy);
    if (d > rad) { dx = dx / d * rad; dy = dy / d * rad; }
    knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    var mx = dx / rad, mz = -dy / rad;
    setV('tMoveX', Math.abs(mx) < 0.15 ? 0 : mx); setV('tMoveZ', Math.abs(mz) < 0.15 ? 0 : mz);
  }
  stick.addEventListener('touchstart', function (e) { e.preventDefault(); goFull(); var t = e.changedTouches[0]; stickId = t.identifier; stickMove(t); }, { passive: false });
  stick.addEventListener('touchmove', function (e) {
    e.preventDefault();
    for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === stickId) stickMove(e.changedTouches[i]);
  }, { passive: false });
  function stickEnd(e) {
    for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === stickId) {
      stickId = null; knob.style.transform = 'translate(-50%,-50%)'; setV('tMoveX', 0); setV('tMoveZ', 0);
    }
  }
  stick.addEventListener('touchend', stickEnd); stick.addEventListener('touchcancel', stickEnd);

  // buttons
  function hold(b, v) {
    b.addEventListener('touchstart', function (e) { e.preventDefault(); goFull(); b.classList.add('down'); setV(v, 1); }, { passive: false });
    function up(e) { e.preventDefault(); b.classList.remove('down'); setV(v, 0); }
    b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
  }
  function tap(b, v) {
    b.addEventListener('touchstart', function (e) { e.preventDefault(); goFull(); b.classList.add('down'); addV(v, 1); }, { passive: false });
    function up(e) { e.preventDefault(); b.classList.remove('down'); }
    b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
  }
  hold(buttons.jump, 'tJump'); hold(buttons.mine, 'tMine'); hold(buttons.down, 'tDown');
  tap(buttons.place, 'tPlaceN'); tap(buttons.fly, 'tModeN'); tap(buttons.craft, 'tCraftN');

  if (isTouch) { ov.classList.add('on'); }
  window.addEventListener('touchstart', function () { if (!ov.classList.contains('on')) ov.classList.add('on'); }, { once: true });
  window.scTouch = { setV: setV, addV: addV, overlay: ov };
})();
