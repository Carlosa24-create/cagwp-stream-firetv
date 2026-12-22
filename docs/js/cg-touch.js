/* Controles táctiles para teléfonos. No cambia el manejo del control remoto. */
(function () {
  var CG = window.CG, S = CG.S;
  var t0 = null, lastY = 0, moved = false, longT = null, longDone = false;

  function pt(t) {
    var L = CG.scale || { s: 1, ox: 0, oy: 0 };
    return { x: (t.clientX - L.ox) / L.s, y: (t.clientY - L.oy) / (L.sy || L.s) };
  }
  function inside(p, x, y, w, h) { return p.x >= x && p.x < x + w && p.y >= y && p.y < y + h; }
  function row(p, x, y, w, h, gap, n) {
    for (var i = 0; i < n; i++) if (inside(p, x, y + i * (h + gap), w, h)) return i;
    return -1;
  }
  function column(p) {
    if (!CG.vis(S.listView)) return '';
    if (inside(p, 70, 208, 300, 704)) return 'cats';
    if (inside(p, 385, 208, 430, 704)) return 'chans';
    return '';
  }
  function chanAt(p) {
    var i = S.chTop + Math.floor((p.y - 208) / 44);
    return i < S.items.length ? i : -1;
  }

  function tap(p) {
    var i;
    if (S.zone === 'tracks') {
      i = row(p, 1220, 240, 600, 54, 8, S.trkItems.length);
      if (i < 0) { CG.onKey('back'); return; }
      S.trkIdx = i; CG.paintRows(S.trkRows, i, true); CG.onKey('OK');
      return;
    }
    if (S.zone === 'player') {
      if (!CG.vis(S.ctlG)) { CG.showCtl(); return; }
      for (i = 0; i < 4; i++) if (inside(p, 60 + i * 455, 965, 435, 70)) { S.ctlIdx = i; CG.onKey('OK'); return; }
      CG.show(S.ctlG, false);
      return;
    }
    // barra superior
    for (i = 0; i < S.tabs.length; i++) {
      if (inside(p, 308 + i * 152, 30, 150, 68)) {
        if (S.zone === 'set') CG.leaveSettings();
        S.navIdx = i; CG.setZone('nav'); CG.onKey('OK');
        return;
      }
    }
    if (CG.vis(S.home)) {
      for (i = 0; i < S.hpos.length; i++) {
        var h = S.hpos[i];
        if (inside(p, h[0], h[1], h[2], h[3])) { S.homeIdx = i; CG.setZone('home'); CG.onKey('OK'); return; }
      }
    } else if (CG.vis(S.listView)) {
      if (column(p) === 'cats') {
        i = S.catTop + Math.floor((p.y - 208) / 44);
        if (i < S.catKeys.length) { CG.setZone('cats'); CG.moveCat(i - S.catIdx); }
      } else if (column(p) === 'chans') {
        // primer toque: vista previa; segundo toque: pantalla completa
        i = chanAt(p);
        if (i < 0) return;
        CG.setZone('chans');
        if (i !== S.chIdx) CG.moveChan(i - S.chIdx); else CG.onChanSelect();
      } else if (inside(p, 840, 210, 1000, 562)) {
        if (S.sel) { CG.setZone('chans'); CG.onChanSelect(); }
      } else if (inside(p, 1470, 776, 370, 66)) {
        if (S.sel) { CG.setZone('chans'); CG.openTracks(); }
      }
    } else if (CG.vis(S.menuView)) {
      i = row(p, 70, 210, 760, 62, 12, 3);
      if (i >= 0) { S.menuIdx = i; CG.setZone('menu'); CG.onKey('OK'); }
    } else if (CG.vis(S.setView)) {
      i = row(p, 70, 215, 880, 52, 4, S.setItems.length);
      if (i < 0) return;
      S.setIdx = i; S.setMsg = ''; CG.setZone('set'); CG.refreshSet();
      // en las opciones con < >: mitad izquierda del valor retrocede
      if (S.setItems[i].v.charAt(0) === '<' && p.x >= 510 && p.x < 730) CG.onKey('left');
      else CG.onKey('OK');
    }
  }

  function cancelLong() { if (longT) { clearTimeout(longT); longT = null; } }

  document.addEventListener('touchstart', function (e) {
    e.preventDefault();
    if (!S.ready || e.touches.length !== 1) return;
    t0 = pt(e.touches[0]); lastY = t0.y; moved = false; longDone = false;
    cancelLong();
    // mantener pulsado un canal = favorito
    if (S.zone !== 'player' && S.zone !== 'tracks' && column(t0) === 'chans') {
      longT = setTimeout(function () {
        var i = chanAt(t0);
        if (i < 0) return;
        longDone = true;
        CG.setZone('chans'); CG.moveChan(i - S.chIdx); CG.toggleFav(S.sel);
      }, 600);
    }
  }, { passive: false });

  document.addEventListener('touchmove', function (e) {
    e.preventDefault();
    if (!t0) return;
    var p = pt(e.touches[0]);
    if (Math.abs(p.x - t0.x) > 25 || Math.abs(p.y - t0.y) > 25) { moved = true; cancelLong(); }
    if (!moved || S.zone === 'player' || S.zone === 'tracks') return;
    var c = column(t0), steps = Math.trunc((lastY - p.y) / 44);
    if (!c || !steps) return;
    lastY -= steps * 44;
    CG.setZone(c);
    if (c === 'cats') CG.moveCat(steps); else CG.moveChan(steps);
  }, { passive: false });

  document.addEventListener('touchend', function (e) {
    e.preventDefault();
    cancelLong();
    if (t0 && !moved && !longDone) tap(t0);
    t0 = null;
  }, { passive: false });

  document.addEventListener('touchcancel', function () { cancelLong(); t0 = null; });
})();
