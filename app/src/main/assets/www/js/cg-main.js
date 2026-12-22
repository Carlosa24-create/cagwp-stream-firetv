/* =====================================================================
   CAGWP STREAM - Fire TV  |  cg-main.js
   Arranque de la app y manejo del control remoto (misma lógica de
   zonas/teclas que onKeyEvent de la versión Roku).
   ===================================================================== */
(function () {
  var CG = window.CG, S = CG.S;

  CG.init = function () {
    S.tabs = ['Inicio', 'TV en Vivo', 'Películas', 'Series', 'Listas', 'Favoritos', 'Buscar', 'Ajustes'];
    S.tabViews = ['home', 'live', 'movies', 'series', 'playlists', 'favorites', 'search', 'settings'];
    S.cardIds = ['live', 'movies', 'series', 'catchup', 'guide', 'lists'];
    S.cardKeys = ['col', 'neon', 'glass', 'mono']; S.cardNames = ['Colores', 'Neón', 'Cristal oscuro', 'Monocromo'];
    S.bgFiles = ['fondo.jpg', 'bg_blue.jpg', 'bg_black.jpg', 'bg_green.jpg', 'fondo.jpg']; S.bgNames = ['Original (violeta)', 'Azul noche', 'Negro', 'Verde oscuro', 'Imagen propia'];
    S.accKeys = ['00C8FF', 'FF3B5C', '22C55E', 'F59E0B', 'A855F7']; S.accNames = ['Cian', 'Rojo', 'Verde', 'Ámbar', 'Violeta'];
    S.panelFiles = ['panel.png', 'panel_blue.png', 'panel_violet.png', 'panel_glass.png']; S.panelNames = ['Oscuro', 'Azul', 'Violeta', 'Cristal'];
    S.secOrder = ['DEPORTES', 'NOTICIAS', 'PELICULAS', 'SERIES', 'MUSICA', 'INFANTIL', 'DOCUMENTALES', 'ENTRETENIMIENTO', 'RELIGION', 'OTROS'];
    S.langs = { spa: 'Español', es: 'Español', eng: 'Inglés', en: 'Inglés', por: 'Portugués', pt: 'Portugués', fra: 'Francés', fre: 'Francés', fr: 'Francés', deu: 'Alemán', ger: 'Alemán', de: 'Alemán', ita: 'Italiano', it: 'Italiano', ara: 'Árabe', ar: 'Árabe', rus: 'Ruso', ru: 'Ruso', zho: 'Chino', chi: 'Chino', zh: 'Chino', jpn: 'Japonés', ja: 'Japonés', kor: 'Coreano', ko: 'Coreano' };
    S.accHex = '00C8FF'; S.acc = '0x00C8FFFF';

    var arr = function (v) { return Object.prototype.toString.call(v) === '[object Array]' ? v : []; };
    S.clk = CG.readClk();
    S.all = []; S.channels = []; S.movies = []; S.series = []; S.items = []; S.src = [];
    S.favs = arr(CG.reg.read('fav', [])); S.hist = arr(CG.reg.read('hist', [])); S.custom = arr(CG.reg.read('lists', []));
    S.cfg = CG.readCfg('cfg'); S.pend = CG.copyCfg(S.cfg);
    S.navIdx = 0; S.navActive = 0; S.homeIdx = 0; S.zone = 'nav'; S.view = 'home';
    S.query = ''; S.loading = false; S.lastUpdate = '--:--'; S.sel = null; S.newCount = 0;
    S.menuIdx = 0; S.setIdx = 0; S.setPage = 'main'; S.setMsg = ''; S.setItems = [];
    S.chIdx = 0; S.chTop = 0; S.catIdx = 0; S.catTop = 0; S.catKeys = []; S.catLabels = []; S.pendingCat = '';
    S.playingUrl = ''; S.tries = 0; S.fzTarget = 'nav'; S.trkIdx = 0; S.trkItems = []; S.ctlIdx = 0; S.paused = false;
    S.tried = {}; S.curAlt = null; S.altOk = {}; S.altIdx = null; S.trkRet = 'player'; S.retried = false; S.prefDone = false;
    S.vstate = 'stopped'; S.vidVis = false; S.tracks = { audio: [], subs: [] };
    var p = CG.reg.read('prefs', null);
    S.prefs = { aud: '', sub: '' };
    if (p && typeof p === 'object') { if (CG.isStr(p.aud)) S.prefs.aud = p.aud; if (CG.isStr(p.sub)) S.prefs.sub = p.sub; }

    CG.layout();
    CG.buildUI();
    S.pt = CG.Timer(0.9, false, CG.onPreview);
    S.ft = CG.Timer(0.7, false, CG.onFullTimer);
    S.wd = CG.Timer(12, false, CG.onWatchdog);
    S.tipT = CG.Timer(5, false, function () { if (S.zone === 'player' || S.zone === 'chans') CG.show(S.dbg, false); });
    S.ctlT = CG.Timer(7, false, function () { if (S.zone === 'player' && !S.paused) CG.show(S.ctlG, false); });
    S.clockT = CG.Timer(1, true, CG.onClock);
    S.chipT = CG.Timer(2, true, CG.updateChip);
    S.refreshT = CG.Timer(300, true, CG.startFetch);

    CG.buildNav(); CG.buildHome(); CG.buildLists(); CG.buildRows(); CG.buildCtl();
    CG.loadSkins(function () {
      CG.applyCfg(false);
      CG.onClock();
      S.clockT.start(); S.chipT.start(); S.refreshT.start();
      CG.showView('home'); CG.setZone('nav'); CG.startFetch();
      S.ready = true;
    });
  };

  // ---------------------------------------------------------------- teclas
  // Devuelve true si la app consumió la tecla (si no, Kotlin cierra la app con "back").
  CG.onKey = function (key) {
    var z = S.zone, d, n, v;
    if (!S.ready) return false;
    if (z === 'tracks') {
      if (key === 'down') { if (S.trkIdx < S.trkItems.length - 1) S.trkIdx++; CG.paintRows(S.trkRows, S.trkIdx, true); }
      else if (key === 'up') { if (S.trkIdx > 0) S.trkIdx--; CG.paintRows(S.trkRows, S.trkIdx, true); }
      else if (key === 'OK') CG.pickTrack();
      else if (key === 'back') CG.closeTracks();
      return true;
    }
    if (z === 'player') {
      if (key === 'back') CG.exitFull();
      else if (key === 'play') { CG.togglePause(); CG.showCtl(); }
      else if (!CG.vis(S.ctlG)) {
        if (key === 'options') CG.toggleFav(S.sel); else CG.showCtl();
      } else {
        if (key === 'left') { if (S.ctlIdx > 0) S.ctlIdx--; CG.showCtl(); }
        else if (key === 'right') { if (S.ctlIdx < 3) S.ctlIdx++; CG.showCtl(); }
        else if (key === 'OK') CG.actCtl();
        else if (key === 'up') { CG.show(S.ctlG, false); CG.openTracks(); }
        else if (key === 'down') CG.show(S.ctlG, false);
        else if (key === 'options') { CG.toggleFav(S.sel); CG.paintCtl(); }
      }
      return true;
    }
    if (key === 'replay') { CG.startFetch(); return true; }
    if (z === 'nav') {
      if (key === 'left') { if (S.navIdx > 0) S.navIdx--; }
      else if (key === 'right') { if (S.navIdx < S.tabs.length - 1) S.navIdx++; }
      else if (key === 'OK') {
        v = S.tabViews[S.navIdx];
        if (v === 'search') CG.openDialog('search');
        else {
          CG.showView(v);
          if (v === 'settings') CG.setZone('set'); else if (v === 'playlists') CG.setZone('menu');
        }
      } else if (key === 'down') {
        if (S.view === 'home') CG.setZone('home');
        else if (CG.isListView(S.view)) CG.setZone('cats');
        else if (S.view === 'playlists') CG.setZone('menu');
        else if (S.view === 'settings') CG.setZone('set');
      } else if (key === 'back') {
        if (S.view !== 'home') { S.navIdx = 0; CG.showView('home'); CG.setZone('nav'); return true; }
        return false;     // en Inicio, Atrás sale de la app
      } else return false;
      CG.updateNav(); return true;
    } else if (z === 'home') {
      if (key === 'OK') CG.doHome(S.homeIdx);
      else if (key === 'back') CG.setZone('nav');
      else {
        d = -1;
        if (key === 'up') d = 0; if (key === 'down') d = 1; if (key === 'left') d = 2; if (key === 'right') d = 3;
        if (d < 0) return false;
        n = S.homeNav[S.homeIdx][d];
        if (n === -2) CG.setZone('nav');
        else if (n >= 0) { S.homeIdx = n; CG.updateRing(); }
      }
      return true;
    } else if (z === 'cats') {
      if (key === 'down') { CG.moveCat(1); return true; }
      else if (key === 'up') { if (S.catIdx === 0) CG.setZone('nav'); else CG.moveCat(-1); return true; }
      else if (key === 'fastforward') { CG.moveCat(8); return true; }
      else if (key === 'rewind') { CG.moveCat(-8); return true; }
      else if (key === 'right' || key === 'OK') { if (S.items.length > 0) CG.setZone('chans'); return true; }
      else if (key === 'left' || key === 'back') { CG.setZone('nav'); return true; }
    } else if (z === 'chans') {
      if (key === 'down') { CG.moveChan(1); return true; }
      else if (key === 'up') { CG.moveChan(-1); return true; }
      else if (key === 'fastforward') { CG.moveChan(10); return true; }
      else if (key === 'rewind') { CG.moveChan(-10); return true; }
      else if (key === 'OK' || key === 'play') { CG.onChanSelect(); return true; }
      else if (key === 'options') { CG.toggleFav(S.sel); return true; }
      else if (key === 'right') { CG.openTracks(); return true; }
      else if (key === 'left' || key === 'back') { CG.setZone('cats'); return true; }
    } else if (z === 'menu') {
      if (key === 'down') { if (S.menuIdx < 2) S.menuIdx++; CG.paintRows(S.menuRows, S.menuIdx, true); return true; }
      else if (key === 'up') {
        if (S.menuIdx > 0) { S.menuIdx--; CG.paintRows(S.menuRows, S.menuIdx, true); } else CG.setZone('nav');
        return true;
      } else if (key === 'OK') { CG.onMenuAct(S.menuIdx); return true; }
      else if (key === 'back' || key === 'left') { CG.setZone('nav'); return true; }
    } else if (z === 'set') {
      n = S.setItems.length;
      if (key === 'down') { if (S.setIdx < n - 1) S.setIdx++; S.setMsg = ''; CG.refreshSet(); return true; }
      else if (key === 'up') {
        if (S.setIdx > 0) { S.setIdx--; S.setMsg = ''; CG.refreshSet(); } else CG.leaveSettings();
        return true;
      } else if (key === 'left') { CG.changeSet(-1); return true; }
      else if (key === 'right') { CG.changeSet(1); return true; }
      else if (key === 'OK') { CG.actSet(); return true; }
      else if (key === 'back') {
        if (S.setPage === 'skins') { S.setPage = 'main'; S.setIdx = 0; S.setMsg = ''; CG.refreshSet(); }
        else CG.leaveSettings();
        return true;
      }
    }
    if (key === 'back' && z !== 'nav') { CG.setZone('nav'); return true; }
    return false;
  };
  // punto de entrada desde Kotlin (key = up|down|left|right|OK|back|play|options|rewind|fastforward|replay)
  window.__key = function (key) {
    try { return !!CG.onKey(key); } catch (e) { if (window.console) console.log('key error ' + e + ' ' + (e && e.stack)); return true; }
  };

  // teclado físico (pruebas en navegador / teclado USB)
  document.addEventListener('keydown', function (e) {
    var map = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'OK', 27: 'back', 8: 'back', 77: 'options', 80: 'play', 82: 'replay', 33: 'rewind', 34: 'fastforward' };
    var k = map[e.keyCode];
    if (k && !CG.native.present()) { e.preventDefault(); window.__key(k); }
  });

  if (!window.__CG_NOAUTO) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', CG.init);
    else CG.init();
  }
})();
