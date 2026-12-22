/* =====================================================================
   CAGWP STREAM - Fire TV  |  cg-player.js
   Reproducción con ExoPlayer nativo (vía puente), pantalla completa,
   fuentes alternativas, pistas de audio y subtítulos.
   Port de la lógica de reproducción de MainScene.xml (Roku).
   ===================================================================== */
(function () {
  var CG = window.CG, S = CG.S, norm = CG.norm, setText = CG.setText;

  var HOLE = 'polygon(evenodd, 0px 0px, 1920px 0px, 1920px 1080px, 0px 1080px, 0px 0px, 840px 210px, 1840px 210px, 1840px 772px, 840px 772px, 840px 210px)';

  CG.isFullZone = function () {
    if (S.zone === 'player') return true;
    if (S.zone === 'tracks' && S.trkRet === 'player') return true;
    return false;
  };

  // Coloca el reproductor nativo detrás de la interfaz y abre el "hueco" donde se ve el vídeo
  CG.syncVideo = function () {
    var full = CG.isFullZone(), hole = false;
    if (full) {
      CG.native.setRect(0, 0, 1920, 1080, !!S.vidVis);
      if (S.vidVis) S.under.classList.add('full'); else S.under.classList.remove('full');
    } else if (CG.vis(S.listView)) {
      CG.native.setRect(840, 210, 1000, 562, true);
      S.under.classList.remove('full'); hole = true;
    } else {
      CG.native.setRect(0, 0, 10, 10, false);
      S.under.classList.remove('full');
    }
    S.under.style.clipPath = hole ? HOLE : 'none';
    S.under.style.webkitClipPath = hole ? HOLE : 'none';
  };

  // ------------------------------------------------------------ reproducción
  function fmtOf(url) {
    var u = url.toLowerCase();
    if (u.indexOf('.m3u8') >= 0) return 'hls';
    if (u.indexOf('.mp4') >= 0 || u.indexOf('.mkv') >= 0 || /\.ts(\?|$)/.test(u)) return 'auto';
    return 'hls';
  }
  CG.playItem = function (it, full) {
    if (!it) return;
    CG.show(S.msg, true);
    if (it.url.substring(0, 4).toLowerCase() !== 'http') {
      CG.native.stop(); S.vstate = 'stopped';
      setText(S.msg, 'Canal RTMP/RTSP/UDP no compatible con este reproductor');
      return;
    }
    var src = it;
    if (S.altOk[it.url]) src = S.altOk[it.url];
    S.playingUrl = it.url; S.retried = false; S.prefDone = false; S.tried = {}; S.curAlt = null; S.paused = false;
    S.tracks = { audio: [], subs: [] };
    setText(S.msg, full ? 'Cargando ' + it.name + '...' : 'Conectando...');
    CG.native.play(src.url, src.ref, src.ua, fmtOf(src.url));
  };

  function keyName(n) {
    return n.replace(/[\(\[][^\)\]]*[\)\]]/g, '').replace(/[^a-z0-9]+/g, '');
  }
  function nameOf(it) {
    if (it.k) { var b = it.k.indexOf('|'); if (b > 0) return it.k.substring(0, b); }
    return norm(it.name);
  }
  CG.buildAlts = function () {
    S.altIdx = {};
    for (var i = 0; i < S.all.length; i++) {
      var it = S.all[i];
      if (it.type !== 'live') continue;
      var k = keyName(nameOf(it));
      if (k.length > 2) {
        if (S.altIdx[k]) { if (S.altIdx[k].length < 6) S.altIdx[k].push(it); }
        else S.altIdx[k] = [it];
      }
    }
  };
  CG.nextAlt = function () {
    if (!S.sel) return null;
    if (!S.altIdx) CG.buildAlts();
    var k = keyName(nameOf(S.sel)), arr = S.altIdx[k];
    if (!arr) return null;
    for (var i = 0; i < arr.length; i++) {
      var a = arr[i];
      if (a.url !== S.sel.url && !S.tried[a.url] && a.url.substring(0, 4).toLowerCase() === 'http') return a;
    }
    return null;
  };
  CG.playAlt = function (a) {
    S.curAlt = a;
    setText(S.msg, 'Probando fuente alternativa ' + Object.keys(S.tried).length + '...'); CG.show(S.msg, true);
    CG.native.play(a.url, a.ref, a.ua, fmtOf(a.url));
  };
  CG.retryPlay = function () {
    S.retried = true;
    if (!S.sel) return;
    CG.native.play(S.sel.url, S.sel.ref, S.sel.ua, 'auto');
  };

  // -------------------------------------------------------- estado del vídeo
  CG.onVideoState = function (s, code, msg) {
    S.vstate = s;
    if (s === 'error') {
      if (!S.retried) { CG.retryPlay(); return; }
      var alt = CG.nextAlt();
      if (alt && Object.keys(S.tried).length < 4) { S.tried[alt.url] = true; CG.playAlt(alt); return; }
    }
    if (s === 'playing' && S.curAlt) S.altOk[S.playingUrl] = S.curAlt;
    if (CG.isFullZone()) {
      var d = 'Pantalla completa: ' + s;
      if (s === 'error') d += '  (código ' + code + ' ' + (msg || '') + ')';
      setText(S.dbg, d);
      if (s === 'playing') {
        S.vidVis = true; CG.show(S.msg, false); CG.show(S.loadLogo, false); CG.show(S.dbg, false);
        S.wd.stop();
        CG.syncVideo();
        CG.applyPrefs(); CG.showCtl();
      } else if (s === 'buffering') {
        setText(S.msg, 'Cargando ' + (S.sel ? S.sel.name : '') + '...'); CG.show(S.msg, true);
      } else if (s === 'error') {
        setText(S.msg, 'No disponible desde tu región o caído (se probaron ' + (Object.keys(S.tried).length + 1) + ' fuentes). Pulsa Atrás para volver.');
        CG.show(S.msg, true); CG.show(S.dbg, true);
      }
      return;
    }
    if (s === 'playing') { CG.show(S.msg, false); CG.applyPrefs(); }
    else if (s === 'buffering') { setText(S.msg, 'Cargando...'); CG.show(S.msg, true); }
    else if (s === 'error') {
      setText(S.msg, 'No disponible desde tu región o caído (se probaron ' + (Object.keys(S.tried).length + 1) + ' fuentes).');
      CG.show(S.msg, true);
    }
  };

  // ------------------------------------------ pistas de audio y subtítulos
  CG.onTracks = function (t) {
    S.tracks = { audio: t.audio || [], subs: t.subs || [] };
    CG.applyPrefs(); CG.updateChip();
  };
  CG.tracksAvailable = function () {
    return (S.tracks.audio.length > 1 || S.tracks.subs.length > 0);
  };
  CG.trackName = function (t, i) {
    if (t.lang) { var lg = String(t.lang).toLowerCase(); if (S.langs[lg]) return S.langs[lg]; }
    if (t.name) return t.name;
    if (t.lang) return String(t.lang).toUpperCase();
    return 'Pista ' + (i + 1);
  };
  CG.applyPrefs = function () {
    if (S.prefDone) return;
    if (!S.tracks.audio.length && !S.tracks.subs.length) return;   // aún no se conocen las pistas
    S.prefDone = true;
    var i, t;
    if (S.prefs.aud && S.tracks.audio.length > 1) {
      for (i = 0; i < S.tracks.audio.length; i++) {
        t = S.tracks.audio[i];
        if (t.lang && String(t.lang).toLowerCase() === S.prefs.aud) { CG.native.selectAudio(t.id); break; }
      }
    }
    if (S.prefs.sub === 'off') CG.native.selectSub('off');
    else if (S.prefs.sub) {
      for (i = 0; i < S.tracks.subs.length; i++) {
        t = S.tracks.subs[i];
        if (t.lang && String(t.lang).toLowerCase() === S.prefs.sub) { CG.native.selectSub(t.id); break; }
      }
    }
  };

  // ---------------------------------------------------- barra de controles
  CG.buildCtl = function () {
    S.ctlR = []; S.ctlL = [];
    for (var i = 0; i < 4; i++) {
      var x = 60 + i * 455;
      S.ctlR.push(CG.rect(S.ctlG, x, 965, 435, 70, '0x1B2250E6'));
      S.ctlL.push(CG.lab(S.ctlG, { x: x, y: 965, w: 435, h: 70, ha: 'c', va: 'c', size: 21, bold: true }));
    }
  };
  CG.paintCtl = function () {
    var names = ['Audio y subtítulos', 'Pausar', 'Recargar canal', 'Agregar a favoritos'];
    var hasT = CG.tracksAvailable();
    if (!hasT) names[0] = 'Audio y subtítulos (sin pistas)';
    if (S.paused) names[1] = 'Reproducir';
    if (S.sel && CG.isFav(S.sel.url)) names[3] = 'Quitar de favoritos';
    for (var i = 0; i < 4; i++) {
      if (i === S.ctlIdx) { CG.setBg(S.ctlR[i], S.acc); CG.setColor(S.ctlL[i], '0x05101CFF'); }
      else {
        CG.setBg(S.ctlR[i], '0x1B2250E6'); CG.setColor(S.ctlL[i], '0xFFFFFFFF');
        if (i === 0 && !hasT) CG.setColor(S.ctlL[i], '0x8FA0B8FF');
      }
      setText(S.ctlL[i], names[i]);
    }
  };
  CG.showCtl = function () {
    if (!S.sel) return;
    setText(S.ctlName, S.sel.name + '   ·   izquierda / derecha elige, OK acepta');
    CG.paintCtl();
    CG.show(S.ctlG, true);
    S.ctlT.restart();
  };
  CG.togglePause = function () {
    if (S.paused) { CG.native.resume(); S.paused = false; }
    else { CG.native.pause(); S.paused = true; }
  };
  CG.actCtl = function () {
    if (S.ctlIdx === 0) { CG.show(S.ctlG, false); CG.openTracks(); }
    else if (S.ctlIdx === 1) { CG.togglePause(); CG.showCtl(); }
    else if (S.ctlIdx === 2) { CG.show(S.ctlG, false); S.tries = 0; CG.reloadFull(); }
    else { CG.toggleFav(S.sel); CG.showCtl(); }
  };
  // botón "Audio y subtítulos" bajo la vista previa
  CG.updateChip = function () {
    if (!CG.vis(S.listView)) return;
    if (S.vstate === 'playing' && CG.tracksAvailable()) {
      CG.setBg(S.chip, S.acc); CG.setColor(S.chipL, '0x05101CFF'); setText(S.chipL, 'Audio y subtítulos  >');
    } else {
      CG.setBg(S.chip, '0x1B2250E0'); CG.setColor(S.chipL, '0x8FA0B8FF'); setText(S.chipL, 'Audio y subtítulos');
    }
  };

  // ------------------------------------------------ panel de pistas
  CG.openTracks = function () {
    if (S.zone !== 'player' && S.zone !== 'chans') return;
    S.trkRet = S.zone; CG.show(S.ctlG, false);
    var it = [], i, at = S.tracks.audio, st = S.tracks.subs;
    if (at.length > 1) {
      for (i = 0; i < at.length; i++) it.push({ t: 'Audio: ' + CG.trackName(at[i], i) + (at[i].sel ? '  ✓' : ''), k: 'a', i: i });
    }
    if (st.length > 0) {
      for (i = 0; i < st.length; i++) it.push({ t: 'Subtítulos: ' + CG.trackName(st[i], i) + (st[i].sel ? '  ✓' : ''), k: 's', i: i });
      it.push({ t: 'Subtítulos: desactivar', k: 'x', i: 0 });
    }
    if (it.length === 0) {
      if (S.vstate !== 'playing') it.push({ t: 'Espera a que el canal cargue para ver sus pistas', k: 'n', i: 0 });
      else it.push({ t: 'Este canal no ofrece audio alternativo ni subtítulos', k: 'n', i: 0 });
    }
    if (it.length > 8) it = it.slice(0, 8);
    S.trkItems = it; S.trkIdx = 0;
    CG.showRows(S.trkRows, it.length);
    for (i = 0; i < it.length; i++) { setText(S.trkRows[i].l, it[i].t); setText(S.trkRows[i].v, ''); }
    CG.paintRows(S.trkRows, S.trkIdx, true);
    CG.show(S.trkG, true); S.zone = 'tracks'; CG.show(S.dbg, false);
  };
  CG.closeTracks = function () {
    CG.show(S.trkG, false);
    if (S.trkRet === 'player') { S.zone = 'player'; CG.showCtl(); }
    else CG.setZone('chans');
  };
  CG.pickTrack = function () {
    if (!S.trkItems.length) return;
    var o = S.trkItems[S.trkIdx], t;
    if (o.k === 'a') {
      t = S.tracks.audio[o.i];
      CG.native.selectAudio(t.id);
      if (t.lang) { S.prefs.aud = String(t.lang).toLowerCase(); CG.reg.write('prefs', S.prefs); }
      setText(S.dbg, 'Audio cambiado'); CG.show(S.dbg, true);
    } else if (o.k === 's') {
      t = S.tracks.subs[o.i];
      CG.native.selectSub(t.id);
      if (t.lang) { S.prefs.sub = String(t.lang).toLowerCase(); CG.reg.write('prefs', S.prefs); }
      setText(S.dbg, 'Subtítulos activados'); CG.show(S.dbg, true);
    } else if (o.k === 'x') {
      CG.native.selectSub('off');
      S.prefs.sub = 'off'; CG.reg.write('prefs', S.prefs);
      setText(S.dbg, 'Subtítulos desactivados'); CG.show(S.dbg, true);
    }
    CG.closeTracks();
    S.tipT.restart();
  };

  // ------------------------------------------------------ pantalla completa
  CG.onChanSelect = function () {
    if (!S.sel) return;
    CG.addHistory(S.sel); CG.goFull();
  };
  CG.goFull = function () {
    if (S.zone === 'player' || !S.sel) return;
    S.zone = 'player'; CG.show(S.ui, false); CG.show(S.badge, false);
    S.pt.stop(); S.tries = 0;
    CG.setUri(S.bgEl, S.eff.bg);
    S.msgBox(true);
    if (S.vstate === 'playing' && S.playingUrl === S.sel.url) {
      S.vidVis = true; CG.show(S.msg, false); CG.show(S.loadLogo, false); CG.show(S.dbg, false);
      CG.syncVideo(); CG.showCtl();
    } else {
      CG.reloadFull();
    }
  };
  CG.reloadFull = function () {
    CG.native.stop(); S.playingUrl = ''; S.vidVis = false; S.vstate = 'stopped';
    CG.syncVideo();
    CG.show(S.loadLogo, true);
    setText(S.msg, 'Cargando ' + S.sel.name + '...'); CG.show(S.msg, true);
    setText(S.dbg, 'Pantalla completa: iniciando...'); CG.show(S.dbg, true);
    S.ft.restart(); S.wd.restart();
  };
  CG.onFullTimer = function () {
    if (!S.sel) return;
    if (S.zone === 'player') CG.playItem(S.sel, true);
    else if (CG.vis(S.listView)) CG.playItem(S.sel, false);
  };
  CG.onWatchdog = function () {
    if (S.zone !== 'player') return;
    if (S.vstate === 'playing') return;
    if (S.tries < 2) {
      S.tries++; CG.reloadFull();
      setText(S.dbg, 'Pantalla completa: reintentando (' + S.tries + ')...');
    } else { setText(S.msg, 'El canal no responde. Pulsa Atrás para volver.'); CG.show(S.msg, true); }
  };
  CG.exitFull = function () {
    S.wd.stop(); S.ft.stop(); S.tipT.stop();
    CG.show(S.trkG, false); CG.show(S.ctlG, false); S.ctlT.stop(); S.paused = false;
    CG.show(S.loadLogo, false); CG.show(S.dbg, false);
    CG.show(S.ui, true); CG.show(S.badge, true);
    S.vidVis = true;
    S.msgBox(false); CG.show(S.msg, false);
    CG.applyBgForView();
    CG.setZone('chans');
    CG.syncVideo();
    CG.updateSel();
    if (!(S.vstate === 'playing' && S.sel && S.playingUrl === S.sel.url)) {
      CG.native.stop(); S.playingUrl = ''; S.vstate = 'stopped';
      S.ft.start();
    }
  };
  // posición del mensaje central: pantalla completa vs. recuadro de vista previa
  S.msgBox = function (full) {
    var st = S.msg.style;
    if (full) { st.left = '0px'; st.top = '600px'; st.width = '1920px'; }
    else { st.left = '840px'; st.top = '440px'; st.width = '1000px'; }
  };
  CG.onPreview = function () {
    if (!CG.vis(S.listView) || S.zone === 'player' || S.zone === 'tracks' || !S.sel) return;
    if (S.vstate === 'playing' && S.playingUrl === S.sel.url) return;
    CG.playItem(S.sel, false);
  };
})();
