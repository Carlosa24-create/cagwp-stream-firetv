/* =====================================================================
   CAGWP STREAM - Fire TV  |  cg-ui.js
   Construye la misma interfaz de la versión Roku (mismas coordenadas en
   un lienzo de 1920x1080): barra superior, inicio, listas, listas M3U,
   ajustes, skins y ayuda.
   ===================================================================== */
(function () {
  var CG = window.CG, S = CG.S, norm = CG.norm, lab = CG.lab, rect = CG.rect, pst = CG.pst, setText = CG.setText;

  CG.accA = function (a) { return '0x' + S.accHex + a; };

  // ===================================================== configuración
  CG.defCfg = function () { return { card: 0, bg: 0, bgl: -1, bgurl: '', acc: 0, panel: 0, skin: -1 }; };
  CG.copyCfg = function (c) { return { card: c.card, bg: c.bg, bgl: c.bgl, bgurl: c.bgurl, acc: c.acc, panel: c.panel, skin: c.skin }; };
  CG.sameCfg = function (a, b) { return a.card === b.card && a.bg === b.bg && a.bgl === b.bgl && a.bgurl === b.bgurl && a.acc === b.acc && a.panel === b.panel && a.skin === b.skin; };
  CG.readCfg = function (k) {
    var c = CG.defCfg(), v = CG.reg.read(k, null);
    if (v && typeof v === 'object') {
      c.card = CG.toInt(v.card, 0); c.bg = CG.toInt(v.bg, 0); c.bgl = CG.toInt(v.bgl, -1);
      c.acc = CG.toInt(v.acc, 0); c.panel = CG.toInt(v.panel, 0); c.skin = CG.toInt(v.skin, -1);
      if (CG.isStr(v.bgurl)) c.bgurl = v.bgurl;
    }
    if (c.card < 0 || c.card > 3) c.card = 0;
    if (c.bg < 0 || c.bg > 4) c.bg = 0;
    if (c.bgl < -1 || c.bgl > 4) c.bgl = -1;
    if (c.acc < 0 || c.acc > 4) c.acc = 0;
    if (c.panel < 0 || c.panel > 3) c.panel = 0;
    return c;
  };
  CG.validHex = function (s) {
    if (!CG.isStr(s)) return '';
    var m = /^#?([0-9a-fA-F]{6})$/.exec(s);
    return m ? m[1].toUpperCase() : '';
  };
  CG.skinPath = function (p) {
    var q = p.substring(0, 4).toLowerCase();
    if (q === 'http' || q === 'pkg:') return p;
    return 'pkg:/skins/' + p;
  };
  CG.bgUri = function (i, url) {
    if (i === 4) return url ? url : 'pkg:/images/fondo.jpg';
    return 'pkg:/images/' + S.bgFiles[i];
  };
  CG.getSkin = function (i) { return (i >= 0 && i < S.skins.length) ? S.skins[i] : null; };
  CG.effective = function (c) {
    var e = { bg: CG.bgUri(c.bg, c.bgurl), bgl: '', acc: S.accKeys[c.acc], panel: c.panel, cards: {} }, i, id;
    var k = S.cardKeys[c.card];
    for (i = 0; i < S.cardIds.length; i++) { id = S.cardIds[i]; e.cards[id] = 'pkg:/images/card_' + id + '_' + k + '.png'; }
    e.bgl = (c.bgl >= 0) ? CG.bgUri(c.bgl, c.bgurl) : '';
    var sk = CG.getSkin(c.skin);
    if (sk) {
      if (CG.isStr(sk.background)) e.bg = CG.skinPath(sk.background);
      if (CG.isStr(sk.backgroundLists)) e.bgl = CG.skinPath(sk.backgroundLists);
      else if (c.bgl < 0) e.bgl = '';
      var h = CG.validHex(sk.accent);
      if (h) e.acc = h;
      e.panel = CG.toInt(sk.panel, e.panel);
      if (sk.cards && typeof sk.cards === 'object') {
        for (i = 0; i < S.cardIds.length; i++) { id = S.cardIds[i]; if (CG.isStr(sk.cards[id])) e.cards[id] = CG.skinPath(sk.cards[id]); }
      }
    }
    if (e.bgl === '') e.bgl = e.bg;
    if (e.panel < 0 || e.panel > 3) e.panel = 0;
    return e;
  };

  // skins incluidas (carpeta skins/ + index.json) y skins del usuario (almacenamiento)
  CG.loadSkins = function (done) {
    S.builtin = [];
    CG.xhrText('skins/index.json', function (t) {
      var idx = null;
      try { idx = t ? JSON.parse(t) : null; } catch (e) { idx = null; }
      var files = (idx && idx.length) ? idx : [];
      var pending = files.length, res = [];
      var fin = function () {
        for (var i = 0; i < res.length; i++) if (res[i]) S.builtin.push(res[i]);
        S.userSkins = CG.reg.read('skins', []);
        if (Object.prototype.toString.call(S.userSkins) !== '[object Array]') S.userSkins = [];
        CG.rebuildSkins();
        if (done) done();
      };
      if (!pending) { fin(); return; }
      files.forEach(function (f, i) {
        CG.xhrText('skins/' + f, function (tx) {
          var j = null;
          try { j = tx ? JSON.parse(tx) : null; } catch (e) { j = null; }
          res[i] = (j && typeof j === 'object' && CG.isStr(j.name)) ? j : null;
          pending--; if (pending === 0) fin();
        });
      });
    });
  };
  CG.rebuildSkins = function () { S.skins = S.builtin.concat(S.userSkins); };
  CG.addSkinText = function (t) {
    if (t.length > 6000) return 'La skin es demasiado grande (máximo 6000 caracteres).';
    var j = null;
    try { j = JSON.parse(t); } catch (e) { j = null; }
    if (!j || typeof j !== 'object' || Object.prototype.toString.call(j) === '[object Array]') return 'El contenido no es un skin.json válido.';
    if (!CG.isStr(j.name)) return 'La skin necesita el campo name.';
    if (S.userSkins.length >= 8) return 'Máximo 8 skins personalizadas. Elimina alguna primero.';
    S.userSkins.push(j); CG.reg.write('skins', S.userSkins); CG.rebuildSkins();
    S.pend.skin = S.builtin.length + S.userSkins.length - 1;
    return 'Skin agregada: ' + j.name + '. Pulsa Aplicar y guardar.';
  };

  CG.applyCfg = function (save) {
    S.eff = CG.effective(S.cfg);
    S.accHex = S.eff.acc; S.acc = '0x' + S.accHex + 'FF';
    for (var i = 0; i < S.cardIds.length; i++) CG.setUri(S.cardP[S.cardIds[i]], S.eff.cards[S.cardIds[i]]);
    CG.setUri(S.panelP, 'pkg:/images/' + S.panelFiles[S.eff.panel]);
    CG.setColor(S.hSub, S.acc); CG.setColor(S.hint, S.acc); CG.setBg(S.ring, S.acc);
    CG.applyBgForView();
    CG.updateNav(); CG.updateRing();
    if (CG.vis(S.listView)) { CG.renderChans(); CG.renderCats(); }
    if (save) CG.reg.write('cfg', S.cfg);
  };
  CG.applyBgForView = function () {
    CG.setUri(S.bgEl, CG.isListView(S.view) ? S.eff.bgl : S.eff.bg);
  };
  CG.isListView = function (v) { return v === 'live' || v === 'movies' || v === 'series' || v === 'favorites' || v === 'history' || v === 'search'; };

  // ============================================================ construcción
  CG.buildUI = function () {
    var ui = document.getElementById('ui'), over = document.getElementById('over');
    S.bgEl = document.getElementById('bg'); S.panelP = document.getElementById('panel'); S.under = document.getElementById('under');
    S.ui = ui; S.over = over;
    var f = CG.fixedLabels;
    // logo y barra
    pst(ui, 118, 14, 100, 100, 'pkg:/images/logo_top.png', true);
    rect(ui, 300, 30, 1240, 68, '0x12102AB0');
    S.navG = CG.el(ui, '', 0, 0, 1920, 1080);
    S.clock = lab(ui, { x: 1620, y: 36, w: 250, h: 56, ha: 'r', va: 'c', color: '0xFFFFFFFF', text: '00:00:00', size: 30, bold: true });

    // ---- inicio ----
    S.home = CG.el(ui, '', 0, 0, 1920, 1080);
    S.ring = rect(S.home, 0, 0, 10, 10, '0x00C8FFFF'); CG.show(S.ring, false);
    S.hSub = lab(S.home, { x: 70, y: 142, w: 1200, h: 30, text: 'CAGWP_TOTAL · REPRODUCCIÓN DIRECTA', color: '0x00C8FFFF', size: 20, bold: true });
    S.hTitle = lab(S.home, { x: 70, y: 172, w: 1200, h: 66, text: '¿Qué te gustaría ver hoy?', size: 42, bold: true });

    // ---- lista de canales ----
    S.listView = CG.el(ui, '', 0, 0, 1920, 1080); CG.show(S.listView, false);
    S.vTitle = lab(S.listView, { x: 70, y: 143, w: 1500, h: 50, size: 34, bold: true });
    rect(S.listView, 70, 200, 300, 745, '0x0C0E20B3');
    rect(S.listView, 385, 200, 430, 745, '0x0C0E20B3');
    // (el recuadro del vídeo 840,210 1000x562 queda transparente: ahí se ve el reproductor nativo)
    S.pName = lab(S.listView, { x: 840, y: 784, w: 610, h: 50, size: 32, bold: true });
    S.chip = rect(S.listView, 1470, 786, 370, 46, '0x1B2250E0');
    S.chipL = lab(S.listView, { x: 1470, y: 786, w: 370, h: 46, ha: 'c', va: 'c', color: '0x8FA0B8FF', text: 'Audio y subtítulos', size: 19, bold: true });
    S.pSub = lab(S.listView, { x: 840, y: 836, w: 1000, h: 34, color: '0x9FB0C6FF', size: 22 });
    S.hint = lab(S.listView, { x: 840, y: 884, w: 1000, h: 30, color: '0x00C8FFFF', size: 20, text: 'OK: pantalla completa   Menú ≡: favorito   Atrás: volver' });

    // ---- listas M3U ----
    S.menuView = CG.el(ui, '', 0, 0, 1920, 1080); CG.show(S.menuView, false);
    lab(S.menuView, { x: 70, y: 143, w: 1000, h: 50, text: 'Administrar Listas IPTV', size: 34, bold: true });
    S.menuRowsG = CG.el(S.menuView, '', 0, 0, 1920, 1080);
    S.menuInfo = lab(S.menuView, { x: 870, y: 205, w: 940, h: 700, wrap: true, ls: 6, color: '0x9FB0C6FF', size: 22 });

    // ---- ajustes ----
    S.setView = CG.el(ui, '', 0, 0, 1920, 1080); CG.show(S.setView, false);
    S.setTitle = lab(S.setView, { x: 70, y: 143, w: 1000, h: 50, text: 'Ajustes', size: 34, bold: true });
    S.setRowsG = CG.el(S.setView, '', 0, 0, 1920, 1080);
    S.setThumbsG = CG.el(S.setView, '', 0, 0, 1920, 1080);
    S.pvBg = pst(S.setView, 980, 450, 300, 169); S.pvBgL = pst(S.setView, 1300, 450, 300, 169);
    S.pvAcc = rect(S.setView, 1620, 450, 110, 80, '0x00C8FFFF'); S.pvPanel = pst(S.setView, 1740, 450, 110, 80);
    lab(S.setView, { x: 980, y: 624, w: 300, h: 24, text: 'Fondo general', color: '0xB9C5D5FF', size: 16 });
    lab(S.setView, { x: 1300, y: 624, w: 300, h: 24, text: 'Fondo TV y listas', color: '0xB9C5D5FF', size: 16 });
    lab(S.setView, { x: 1620, y: 534, w: 110, h: 24, text: 'Acento', color: '0xB9C5D5FF', size: 16 });
    lab(S.setView, { x: 1740, y: 534, w: 110, h: 24, text: 'Panel', color: '0xB9C5D5FF', size: 16 });
    S.setInfo = lab(S.setView, { x: 980, y: 670, w: 870, h: 260, wrap: true, ls: 6, color: '0xFFFFFFFF', size: 20 });

    // ---- ayuda ----
    S.textView = CG.el(ui, '', 0, 0, 1920, 1080); CG.show(S.textView, false);
    S.textL = lab(S.textView, { x: 80, y: 160, w: 1720, h: 780, wrap: true, ls: 8, color: '0xD6E4F2FF', size: 26 });

    // ---- barra inferior ----
    rect(ui, 0, 1000, 1920, 80, '0x080514E8');
    S.statusL = lab(ui, { x: 40, y: 1028, w: 1100, h: 34, color: '0xB9C5D5FF', size: 20 });
    S.sigL = lab(ui, { x: 1000, y: 1034, w: 880, h: 28, ha: 'r', color: '0xFFFFFFFF', size: 17, text: 'Creado Por :   Carlos Alejandro   Gómez   Wanguemert   Pérez' });

    // ---- capa superior: insignia, carga, controles, pistas, mensajes ----
    S.badge = CG.el(over, '', 856, 226, 130, 34); CG.show(S.badge, false);
    rect(S.badge, 0, 0, 130, 34, '0xFF2E4CFF');
    lab(S.badge, { x: 0, y: 0, w: 130, h: 34, text: 'EN VIVO', ha: 'c', va: 'c', size: 17, bold: true });
    S.loadLogo = pst(over, 830, 260, 260, 260, 'pkg:/images/logo_top.png', true); CG.show(S.loadLogo, false);
    S.ctlG = CG.el(over, '', 0, 0, 1920, 1080); CG.show(S.ctlG, false);
    rect(S.ctlG, 0, 890, 1920, 190, '0x080514E8');
    S.ctlName = lab(S.ctlG, { x: 60, y: 905, w: 1800, h: 44, color: '0xFFFFFFFF', size: 28, bold: true });
    S.trkG = CG.el(over, '', 0, 0, 1920, 1080); CG.show(S.trkG, false);
    rect(S.trkG, 1190, 170, 660, 700, '0x080514EE');
    lab(S.trkG, { x: 1220, y: 190, w: 600, h: 40, text: 'Audio y subtítulos', size: 26, bold: true });
    S.dbg = lab(over, { x: 30, y: 1040, w: 1700, h: 30, color: '0xFFE066FF', size: 20 }); CG.show(S.dbg, false);
    S.msg = lab(over, { x: 840, y: 440, w: 1000, h: 80, ha: 'c', wrap: true, color: '0xFFFFFFFF', size: 28, bold: true }); CG.show(S.msg, false);
  };

  // ============================================================ barra superior
  CG.buildNav = function () {
    S.navR = []; S.navL = [];
    for (var i = 0; i < S.tabs.length; i++) {
      var x = 308 + i * 152;
      var r = rect(S.navG, x, 40, 148, 48, '0x00000000');
      var l = lab(S.navG, { x: x, y: 40, w: 148, h: 48, ha: 'c', va: 'c', text: S.tabs[i], size: 21, bold: true });
      S.navR.push(r); S.navL.push(l);
    }
  };
  CG.updateNav = function () {
    for (var i = 0; i < S.tabs.length; i++) {
      var bg = '0x00000000', fg = '0xB9C5D5FF';
      if (i === S.navActive) { bg = S.acc; fg = '0x05101CFF'; }
      else if (S.zone === 'nav' && i === S.navIdx) { bg = '0xFFFFFF40'; fg = '0xFFFFFFFF'; }
      CG.setBg(S.navR[i], bg); CG.setColor(S.navL[i], fg);
    }
  };

  // ================================================================== inicio
  CG.buildHome = function () {
    S.hpos = []; S.descL = {}; S.cardP = {};
    var defs = [
      { id: 'live', t: 'TV EN VIVO', x: 70, y: 250, w: 639, h: 420, s: 44 },
      { id: 'movies', t: 'PELÍCULAS', x: 724, y: 250, w: 555, h: 205, s: 34 },
      { id: 'series', t: 'SERIES', x: 1294, y: 250, w: 555, h: 205, s: 34 },
      { id: 'catchup', t: 'CATCH UP / VISTOS', x: 724, y: 470, w: 555, h: 205, s: 34 },
      { id: 'guide', t: 'GUÍA TV', x: 1294, y: 470, w: 555, h: 205, s: 34 },
      { id: 'lists', t: 'MIS LISTAS', x: 70, y: 690, w: 1780, h: 105, s: 30 }
    ];
    var i, d;
    for (i = 0; i < defs.length; i++) {
      d = defs[i];
      var p = pst(S.home, d.x, d.y, d.w, d.h);
      lab(S.home, { x: d.x + 28, y: d.y + d.h - 52 - Math.floor(d.s * 1.5), w: d.w - 130, h: Math.floor(d.s * 1.5), text: d.t, color: '0xFFFFFFFF', size: d.s, bold: true });
      var s = lab(S.home, { x: d.x + 28, y: d.y + d.h - 52, w: d.w - 60, h: 36, size: 22, color: '0xFFFFFFE6' });
      S.descL[d.id] = s; S.cardP[d.id] = p;
      S.hpos.push([d.x, d.y, d.w, d.h]);
    }
    var pills = ['DEPORTES', 'Cargar M3U propia', 'Actualizar canales ahora', 'Ayuda'];
    for (i = 0; i < 4; i++) {
      var x = 70 + i * 449;
      pst(S.home, x, 820, 434, 60, 'pkg:/images/pill.png');
      lab(S.home, { x: x + 22, y: 820, w: 392, h: 60, va: 'c', text: pills[i], size: 21, bold: true, color: '0xD6E4F2FF' });
      S.hpos.push([x, 820, 434, 60]);
    }
    S.homeNav = [[-2, 5, -1, 1], [-2, 3, 0, 2], [-2, 4, 1, -1], [1, 5, 0, 4], [2, 5, 3, -1], [0, 6, -1, -1], [5, -1, -1, 7], [5, -1, 6, 8], [5, -1, 7, 9], [5, -1, 8, -1]];
  };
  CG.updateHome = function () {
    setText(S.descL.live, S.channels.length + ' canales cargados');
    setText(S.descL.movies, S.movies.length + ' títulos de cine');
    setText(S.descL.series, S.series.length + ' series y canales');
    setText(S.descL.catchup, S.hist.length + ' recientes');
    setText(S.descL.guide, 'Por categorías CAGWP');
    setText(S.descL.lists, 'Agrega tu lista CAGWP_TOTAL.m3u por URL  (' + S.custom.length + ' agregadas)');
  };
  CG.updateRing = function () {
    if (S.zone === 'home' && S.view === 'home') {
      var p = S.hpos[S.homeIdx];
      S.ring.style.left = (p[0] - 5) + 'px'; S.ring.style.top = (p[1] - 5) + 'px';
      S.ring.style.width = (p[2] + 10) + 'px'; S.ring.style.height = (p[3] + 10) + 'px';
      CG.show(S.ring, true);
    } else CG.show(S.ring, false);
  };
  CG.doHome = function (i) {
    if (i === 6) { S.pendingCat = 'DEPORTES'; CG.showView('live'); }
    else if (i === 0 || i === 4) CG.showView('live');
    else if (i === 1) CG.showView('movies');
    else if (i === 2) CG.showView('series');
    else if (i === 3) CG.showView('history');
    else if (i === 5 || i === 7) CG.showView('playlists');
    else if (i === 8) CG.startFetch();
    else if (i === 9) CG.showView('help');
    if (i !== 8) CG.setZone('nav');
  };

  // ====================================================== filas genéricas
  CG.makeRows = function (parent, x, y, w, h, gap, n, hasVal) {
    var rows = [];
    for (var i = 0; i < n; i++) {
      var yy = y + i * (h + gap);
      var r = rect(parent, x, yy, w, h, '0x0C0E20B3');
      var l = lab(parent, { x: x + 22, y: yy, w: hasVal ? 400 : w - 44, h: h, va: 'c', size: 21, bold: true });
      var v = lab(parent, { x: x + w - 440, y: yy, w: 418, h: h, va: 'c', ha: 'r', size: 20 });
      rows.push({ r: r, l: l, v: v });
    }
    return rows;
  };
  CG.paintRows = function (rows, idx, focused) {
    for (var i = 0; i < rows.length; i++) {
      var o = rows[i];
      if (i === idx && focused) { CG.setBg(o.r, S.acc); CG.setColor(o.l, '0x05101CFF'); CG.setColor(o.v, '0x05101CFF'); }
      else if (i === idx) { CG.setBg(o.r, CG.accA('55')); CG.setColor(o.l, '0xFFFFFFFF'); CG.setColor(o.v, '0xFFFFFFFF'); }
      else { CG.setBg(o.r, '0x0C0E20B3'); CG.setColor(o.l, '0xE8EEF6FF'); CG.setColor(o.v, '0xB9C5D5FF'); }
    }
  };
  CG.showRows = function (rows, n) {
    for (var i = 0; i < rows.length; i++) { var vis = i < n; CG.show(rows[i].r, vis); CG.show(rows[i].l, vis); CG.show(rows[i].v, vis); }
  };
  CG.buildRows = function () {
    S.menuRows = CG.makeRows(S.menuRowsG, 70, 210, 760, 62, 12, 3, false);
    S.setRows = CG.makeRows(S.setRowsG, 70, 215, 880, 52, 4, 13, true);
    S.trkRows = CG.makeRows(S.trkG, 1220, 240, 600, 54, 8, 8, false);
    S.setTh = {};
    var tp = { live: [980, 215, 270, 135], movies: [1270, 215, 270, 99], series: [1560, 215, 270, 99], catchup: [1270, 330, 270, 99], guide: [1560, 330, 270, 99], lists: [980, 366, 270, 58] };
    for (var id in tp) { if (tp.hasOwnProperty(id)) S.setTh[id] = pst(S.setThumbsG, tp[id][0], tp[id][1], tp[id][2], tp[id][3]); }
  };

  // ============================================================ ajustes
  CG.buildSetItems = function () {
    var p = S.pend, out = [], sn = 'Ninguna (original)', sk = CG.getSkin(p.skin);
    if (sk) sn = sk.name;
    if (S.setPage === 'main') {
      var bl = 'Igual al general'; if (p.bgl >= 0) bl = S.bgNames[p.bgl];
      var bu = 'Sin imagen · OK para añadir'; if (p.bgurl !== '') bu = 'Cargada · OK para cambiar';
      out.push({ k: 'card', t: 'Estilo de tarjetas', v: '<  ' + S.cardNames[p.card] + '  >' });
      out.push({ k: 'bg', t: 'Fondo general', v: '<  ' + S.bgNames[p.bg] + '  >' });
      out.push({ k: 'bgl', t: 'Fondo de TV y listas', v: '<  ' + bl + '  >' });
      out.push({ k: 'bgurl', t: 'Imagen propia (URL)', v: bu });
      out.push({ k: 'acc', t: 'Color de acento', v: '<  ' + S.accNames[p.acc] + '  >' });
      out.push({ k: 'panel', t: 'Color del panel', v: '<  ' + S.panelNames[p.panel] + '  >' });
      var hf = (S.clk.h12 === 1) ? '12 horas (AM/PM)' : '24 horas';
      out.push({ k: 'tz', t: 'Zona horaria del reloj', v: '<  ' + CG.tzNames[S.clk.tz] + '  >' });
      out.push({ k: 'h12', t: 'Formato de hora', v: '<  ' + hf + '  >' });
      out.push({ k: 'skins', t: 'SKINS', v: 'Abrir  >' });
      out.push({ k: 'apply', t: 'Aplicar y guardar', v: 'OK' });
      out.push({ k: 'prev', t: 'Recuperar ajustes anteriores', v: 'OK' });
      out.push({ k: 'reset', t: 'Restablecer apariencia original', v: 'OK' });
    } else {
      var dv = '(elige una skin personalizada)';
      if (p.skin >= S.builtin.length && sk) dv = sk.name;
      out.push({ k: 'skin', t: 'Skin activa', v: '<  ' + sn + '  >' });
      out.push({ k: 'skurl', t: 'Importar skin por URL', v: 'OK' });
      out.push({ k: 'skjson', t: 'Importar skin pegando código', v: 'OK' });
      out.push({ k: 'skcreate', t: 'Crear skin con mi apariencia', v: 'OK' });
      out.push({ k: 'skdel', t: 'Eliminar skin personalizada', v: dv });
      out.push({ k: 'skreset', t: 'Restaurar skin original', v: 'OK' });
      out.push({ k: 'skback', t: 'Volver a Ajustes', v: 'OK' });
    }
    return out;
  };
  CG.refreshSet = function () {
    S.setItems = CG.buildSetItems();
    var n = S.setItems.length;
    if (S.setIdx > n - 1) S.setIdx = n - 1;
    CG.showRows(S.setRows, n);
    for (var i = 0; i < n; i++) { setText(S.setRows[i].l, S.setItems[i].t); setText(S.setRows[i].v, S.setItems[i].v); }
    CG.paintRows(S.setRows, S.setIdx, S.zone === 'set');
    setText(S.setTitle, S.setPage === 'main' ? 'Ajustes' : 'Ajustes · SKINS');
    setText(S.setInfo, S.setMsg !== '' ? S.setMsg : 'Los cambios se ven en la vista previa. Se guardan al pulsar Aplicar y guardar o al salir con Atrás. Izquierda y derecha cambian la opción.');
    CG.previewPend();
  };
  CG.previewPend = function () {
    var e = CG.effective(S.pend);
    for (var i = 0; i < S.cardIds.length; i++) {
      var id = S.cardIds[i], u = e.cards[id];
      if (u.substring(0, 17) === 'pkg:/images/card_') u = 'pkg:/images/th_' + u.substring(17);
      CG.setUri(S.setTh[id], u);
    }
    CG.setUri(S.pvBg, e.bg); CG.setUri(S.pvBgL, e.bgl);
    CG.setBg(S.pvAcc, '0x' + e.acc + 'FF');
    CG.setUri(S.pvPanel, 'pkg:/images/' + S.panelFiles[e.panel]);
  };
  CG.changeSet = function (d) {
    if (S.setIdx >= S.setItems.length) return;
    var k = S.setItems[S.setIdx].k, p = S.pend;
    S.setMsg = '';
    if (k === 'card') { p.card = (p.card + d + 4) % 4; p.skin = -1; }
    else if (k === 'bg') { p.bg = (p.bg + d + 5) % 5; p.skin = -1; }
    else if (k === 'bgl') { var v = p.bgl + d; if (v < -1) v = 4; if (v > 4) v = -1; p.bgl = v; p.skin = -1; }
    else if (k === 'acc') { p.acc = (p.acc + d + 5) % 5; p.skin = -1; }
    else if (k === 'panel') { p.panel = (p.panel + d + 4) % 4; p.skin = -1; }
    else if (k === 'tz') { S.clk.tz = (S.clk.tz + d + 11) % 11; CG.reg.write('clk', S.clk); CG.onClock(); }
    else if (k === 'h12') { S.clk.h12 = 1 - S.clk.h12; CG.reg.write('clk', S.clk); CG.onClock(); }
    else if (k === 'skin') { var sv = p.skin + d; if (sv < -1) sv = S.skins.length - 1; if (sv > S.skins.length - 1) sv = -1; p.skin = sv; }
    else return;
    CG.refreshSet();
  };
  CG.actSet = function () {
    if (S.setIdx >= S.setItems.length) return;
    var k = S.setItems[S.setIdx].k;
    S.setMsg = '';
    if (k === 'card' || k === 'bg' || k === 'bgl' || k === 'acc' || k === 'panel' || k === 'skin' || k === 'tz' || k === 'h12') { CG.changeSet(1); return; }
    else if (k === 'bgurl') { CG.openDialog('bgurl'); return; }
    else if (k === 'skins') { S.setPage = 'skins'; S.setIdx = 0; }
    else if (k === 'skback') { S.setPage = 'main'; S.setIdx = 0; }
    else if (k === 'apply') CG.commitCfg('Apariencia aplicada y guardada.');
    else if (k === 'prev') {
      var pv = CG.readCfg('cfgprev');
      CG.reg.write('cfgprev', S.cfg);
      S.cfg = pv; S.pend = CG.copyCfg(pv); CG.applyCfg(true);
      S.setMsg = 'Se recuperaron los ajustes anteriores.';
    } else if (k === 'reset') {
      CG.reg.write('cfgprev', S.cfg);
      S.cfg = CG.defCfg(); S.pend = CG.defCfg(); CG.applyCfg(true);
      S.setMsg = 'Apariencia original restablecida.';
    } else if (k === 'skurl') { CG.openDialog('skurl'); return; }
    else if (k === 'skjson') { CG.openDialog('skjson'); return; }
    else if (k === 'skcreate') { CG.openDialog('skname'); return; }
    else if (k === 'skdel') CG.deleteSkin();
    else if (k === 'skreset') { S.pend.skin = -1; S.setMsg = 'Skin original seleccionada. Pulsa Aplicar y guardar en Ajustes.'; }
    CG.refreshSet();
  };
  CG.commitCfg = function (msg) {
    if (!CG.sameCfg(S.pend, S.cfg)) CG.reg.write('cfgprev', S.cfg);
    S.cfg = CG.copyCfg(S.pend); CG.applyCfg(true);
    S.setMsg = msg;
  };
  CG.deleteSkin = function () {
    var i = S.pend.skin;
    if (i < S.builtin.length || i >= S.builtin.length + S.userSkins.length) { S.setMsg = 'Solo se pueden eliminar skins personalizadas (las incluidas en la app no).'; return; }
    var nm = S.skins[i].name;
    S.userSkins.splice(i - S.builtin.length, 1);
    CG.reg.write('skins', S.userSkins); CG.rebuildSkins();
    S.pend.skin = -1;
    if (S.cfg.skin >= S.builtin.length) { S.cfg.skin = -1; CG.applyCfg(true); }
    S.setMsg = 'Skin eliminada: ' + nm;
  };
  CG.createSkin = function (nm) {
    if (S.userSkins.length >= 8) { S.setMsg = 'Máximo 8 skins personalizadas.'; return; }
    var e = CG.effective(S.pend);
    var j = { name: nm, author: 'Usuario', background: e.bg, backgroundLists: e.bgl, accent: '#' + e.acc, panel: e.panel, cards: e.cards };
    S.userSkins.push(j); CG.reg.write('skins', S.userSkins); CG.rebuildSkins();
    S.pend.skin = S.builtin.length + S.userSkins.length - 1;
    S.setMsg = 'Skin creada: ' + nm + '. Pulsa Aplicar y guardar en Ajustes.';
  };
  CG.startSkin = function (u) {
    S.setMsg = 'Descargando skin...';
    CG.native.fetchText(u, function (t) {
      S.setMsg = t ? CG.addSkinText(t) : 'No se pudo descargar la skin. Revisa la URL.';
      if (S.view === 'settings') CG.refreshSet();
    });
  };
  CG.leaveSettings = function () {
    if (!CG.sameCfg(S.pend, S.cfg)) CG.commitCfg('Cambios guardados automáticamente.');
    S.setPage = 'main'; S.setIdx = 0;
    CG.setZone('nav');
  };

  // ================================================================ vistas
  CG.showView = function (v) {
    S.view = v;
    S.pt.stop();
    CG.native.stop(); S.vstate = 'stopped'; CG.show(S.msg, false); CG.show(S.badge, false); CG.show(S.dbg, false); S.playingUrl = '';
    CG.show(S.home, v === 'home');
    var isList = CG.isListView(v);
    CG.show(S.listView, isList);
    CG.show(S.menuView, v === 'playlists');
    CG.show(S.setView, v === 'settings');
    CG.show(S.textView, v === 'help');
    S.navActive = -1;
    for (var i = 0; i < S.tabViews.length; i++) if (S.tabViews[i] === v) S.navActive = i;
    CG.applyBgForView();
    if (isList) {
      CG.buildSrc();
      CG.show(S.badge, true);
      CG.syncVideo();
      CG.buildCats();
    } else {
      CG.syncVideo();
      if (v === 'playlists') { S.menuIdx = 0; CG.refreshMenu(); }
      else if (v === 'settings') { S.pend = CG.copyCfg(S.cfg); S.setPage = 'main'; S.setIdx = 0; S.setMsg = ''; CG.refreshSet(); }
      else if (v === 'help') setText(S.textL, CG.helpText());
      else CG.updateHome();
    }
    CG.updateNav(); CG.updateRing();
  };

  CG.buildSrc = function () {
    var v = S.view;
    if (v === 'live') S.src = S.channels;
    else if (v === 'movies') S.src = S.movies;
    else if (v === 'series') S.src = S.series;
    else if (v === 'favorites') S.src = S.favs;
    else if (v === 'history') S.src = S.hist;
    else S.src = CG.searchItems(S.query);
  };

  // ------------------------------------------------- categorías (lista propia)
  CG.catLabel = function (k, n) { return k.replace(' | ', ' · ') + ' (' + n + ')'; };
  CG.buildCats = function () {
    var cnt = {}, secN = {}, i, k, sc, it;
    for (i = 0; i < S.src.length; i++) {
      it = S.src[i]; k = it.cat || 'OTROS | VARIOS';
      cnt[k] = (cnt[k] || 0) + 1;
      sc = CG.secOfCat(k); secN[sc] = (secN[sc] || 0) + 1;
    }
    var keys = Object.keys(cnt); keys.sort();
    S.catKeys = ['TODOS', '__FAV__', '__VISTOS__'];
    S.catLabels = ['Todo (' + S.src.length + ')', '★ Favoritos (' + S.favs.length + ')', 'Vistos (' + S.hist.length + ')'];
    var nn = 0;
    for (i = 0; i < S.src.length; i++) if (S.src[i].isnew) nn++;
    if (nn > 0) { S.catKeys.push('__NUEVOS__'); S.catLabels.push('Nuevos (' + nn + ')'); }
    var order = S.secOrder.slice(0), j;
    for (i = 0; i < keys.length; i++) {
      sc = CG.secOfCat(keys[i]);
      if (order.indexOf(sc) < 0) order.push(sc);
    }
    for (i = 0; i < order.length; i++) {
      sc = order[i];
      if (!secN[sc]) continue;
      var subs = [];
      for (j = 0; j < keys.length; j++) if (CG.secOfCat(keys[j]) === sc) subs.push(keys[j]);
      if (subs.length > 1) { S.catKeys.push('SEC:' + sc); S.catLabels.push(sc + ' · Todo (' + secN[sc] + ')'); }
      for (j = 0; j < subs.length; j++) { S.catKeys.push(subs[j]); S.catLabels.push(CG.catLabel(subs[j], cnt[subs[j]])); }
    }
    S.catIdx = 0; S.catTop = 0;
    if (S.pendingCat !== '') {
      for (i = 0; i < S.catKeys.length; i++) if (S.catKeys[i] === 'SEC:' + S.pendingCat) { S.catIdx = i; break; }
      S.pendingCat = '';
    }
    CG.applyCat(); CG.renderCats();
  };

  CG.applyCat = function () {
    var key = S.catKeys[S.catIdx], i, it, ok;
    var favU = {}, hisU = {};
    for (i = 0; i < S.favs.length; i++) favU[S.favs[i].url] = true;
    for (i = 0; i < S.hist.length; i++) hisU[S.hist[i].url] = true;
    S.items = [];
    for (i = 0; i < S.src.length; i++) {
      it = S.src[i];
      if (key === 'TODOS') ok = true;
      else if (key === '__FAV__') ok = !!favU[it.url];
      else if (key === '__VISTOS__') ok = !!hisU[it.url];
      else if (key === '__NUEVOS__') ok = !!it.isnew;
      else if (key.substring(0, 4) === 'SEC:') ok = (CG.secOfCat(it.cat) === key.substring(4));
      else ok = (it.cat === key);
      if (ok && S.items.length < 500) S.items.push(it);
    }
    var titles = { live: 'TV EN VIVO', movies: 'PELÍCULAS', series: 'SERIES', favorites: 'FAVORITOS', history: 'CATCH UP / VISTOS' };
    var t = 'Resultados: ' + S.query;
    if (titles[S.view]) t = titles[S.view];
    setText(S.vTitle, t + '   [' + S.items.length + ']');
    S.chIdx = 0; S.chTop = 0; S.sel = null;
    if (S.items.length > 0) S.sel = S.items[0];
    CG.renderChans(); CG.updateSel();
    S.pt.restart();
  };

  CG.buildLists = function () {
    var g = S.listView;
    S.catHi = rect(g, 70, 208, 300, 44, null); CG.show(S.catHi, false);
    S.chHi = rect(g, 390, 208, 420, 44, null); CG.show(S.chHi, false);
    S.catL = []; S.chL = [];
    for (var r = 0; r < 16; r++) {
      S.catL.push(lab(g, { x: 82, y: 208 + r * 44, w: 282, h: 44, va: 'c', size: 18 }));
      S.chL.push(lab(g, { x: 400, y: 208 + r * 44, w: 400, h: 44, va: 'c', size: 21 }));
    }
  };
  CG.renderCats = function () {
    var n = S.catKeys.length, r, i, l;
    if (S.catIdx < S.catTop) S.catTop = S.catIdx;
    if (S.catIdx > S.catTop + 15) S.catTop = S.catIdx - 15;
    if (S.catTop < 0) S.catTop = 0;
    for (r = 0; r < 16; r++) {
      i = S.catTop + r; l = S.catL[r];
      if (i < n) {
        setText(l, S.catLabels[i]); CG.setColor(l, '0xC9D4E3FF');
        if (S.catKeys[i].substring(0, 4) === 'SEC:') CG.setColor(l, '0xFFFFFFFF');
        if (i === S.catIdx) CG.setColor(l, S.zone === 'cats' ? '0x05101CFF' : '0xFFFFFFFF');
      } else setText(l, '');
    }
    if (n > 0) {
      S.catHi.style.top = (208 + (S.catIdx - S.catTop) * 44) + 'px'; CG.show(S.catHi, true);
      CG.setBg(S.catHi, S.zone === 'cats' ? S.acc : CG.accA('77'));
    } else CG.show(S.catHi, false);
  };
  CG.renderChans = function () {
    var n = S.items.length, r, i, l;
    if (S.chIdx < S.chTop) S.chTop = S.chIdx;
    if (S.chIdx > S.chTop + 15) S.chTop = S.chIdx - 15;
    if (S.chTop < 0) S.chTop = 0;
    for (r = 0; r < 16; r++) {
      i = S.chTop + r; l = S.chL[r];
      if (i < n) {
        setText(l, (S.items[i].isnew ? 'NUEVO  ' : '') + S.items[i].name);
        CG.setColor(l, '0xE8EEF6FF');
        if (i === S.chIdx) CG.setColor(l, S.zone === 'chans' ? '0x05101CFF' : '0xFFFFFFFF');
      } else setText(l, '');
    }
    if (n > 0) {
      S.chHi.style.top = (208 + (S.chIdx - S.chTop) * 44) + 'px'; CG.show(S.chHi, true);
      CG.setBg(S.chHi, S.zone === 'chans' ? S.acc : CG.accA('77'));
    } else CG.show(S.chHi, false);
  };
  CG.moveCat = function (d) {
    var n = S.catKeys.length; if (n === 0) return;
    var i = S.catIdx + d; if (i < 0) i = 0; if (i > n - 1) i = n - 1;
    if (i === S.catIdx) return;
    S.catIdx = i; CG.applyCat(); CG.renderCats();
  };
  CG.moveChan = function (d) {
    var n = S.items.length; if (n === 0) return;
    var i = S.chIdx + d; if (i < 0) i = 0; if (i > n - 1) i = n - 1;
    if (i === S.chIdx) return;
    S.chIdx = i; S.sel = S.items[i];
    CG.renderChans(); CG.updateSel();
    S.pt.restart();
  };
  CG.updateSel = function () {
    if (!S.sel) { setText(S.pName, 'Sin resultados'); setText(S.pSub, 'Prueba otra categoría o búsqueda'); return; }
    var tp = 'CANAL';
    if (S.sel.type === 'movie') tp = 'PELÍCULA';
    if (S.sel.type === 'series') tp = 'SERIE';
    var s = tp + ' · ' + S.sel.cat.replace(' | ', ' · ');
    if (CG.isFav(S.sel.url)) s += '   ★ Favorito';
    setText(S.pName, S.sel.name); setText(S.pSub, s);
  };

  // ============================================================ listas M3U
  CG.refreshMenu = function () {
    var names = ['Agregar lista por URL (M3U / M3U8)', 'Actualizar canales ahora', 'Eliminar listas agregadas (' + S.custom.length + ')'];
    for (var i = 0; i < 3; i++) { setText(S.menuRows[i].l, names[i]); setText(S.menuRows[i].v, ''); }
    CG.paintRows(S.menuRows, S.menuIdx, S.zone === 'menu');
    var s = 'La app carga canales públicos directo (iptv-org) y puedes sumar tu CAGWP_TOTAL.m3u o cualquier URL M3U/M3U8 con el teclado en pantalla.\n\nListas agregadas (' + S.custom.length + '):';
    for (var j = 0; j < S.custom.length; j++) s += '\n • ' + S.custom[j];
    setText(S.menuInfo, s);
  };
  CG.onMenuAct = function (i) {
    if (i === 0) CG.openDialog('url');
    else if (i === 1) CG.startFetch();
    else if (i === 2) { S.custom = []; CG.reg.write('lists', S.custom); CG.refreshMenu(); CG.startFetch(); }
  };
  CG.helpText = function () {
    return 'AYUDA\n\n' +
      '• Las flechas navegan, OK selecciona, Atrás vuelve.\n' +
      '• TV en Vivo: elige una categoría y pulsa derecha para ver sus canales. OK abre pantalla completa.\n' +
      '• En pantalla completa: cualquier flecha muestra la barra con Audio y subtítulos, Pausar, Recargar y Favorito. Atrás vuelve.\n' +
      '• En la lista de canales: el botón Audio y subtítulos (derecha) se ilumina cuando el canal ofrece pistas. La app recuerda tu idioma preferido.\n' +
      '• Botón Menú (≡) del control = favorito. Avance / Retroceso rápido = saltar 10 canales.\n' +
      '• Buscar: escribe parte del nombre; ignora mayúsculas y acentos.\n' +
      '• Ajustes: fondos, colores, vista previa y SKINS (importar, crear, eliminar).\n' +
      '• Los canales encontrados se guardan y los nuevos aparecen en la categoría Nuevos.\n\n' +
      'Algunos canales pueden no abrir (bloqueo por región, caídos, o protocolos RTMP/UDP no compatibles).';
  };

  // ============================================================== diálogos
  CG.openDialog = function (mode) {
    var title = 'Buscar canal, película o serie', init = '', multi = false;
    if (mode === 'url') { title = 'URL de lista M3U / M3U8'; init = 'https://'; }
    else if (mode === 'bgurl') { title = 'URL de la imagen de fondo (jpg/png 1920x1080)'; init = 'https://'; }
    else if (mode === 'skurl') { title = 'URL del archivo skin.json'; init = 'https://'; }
    else if (mode === 'skjson') { title = 'Pega el contenido del skin.json'; multi = true; }
    else if (mode === 'skname') { title = 'Nombre de la nueva skin'; init = 'Mi skin'; }
    var prevZone = S.zone;
    CG.native.prompt(title, init, multi, function (text) {
      var t = (text === null || text === undefined) ? '' : String(text).trim();
      CG.onDialogDone(mode, t, prevZone);
    });
  };
  CG.onDialogDone = function (md, t, prevZone) {
    S.fzTarget = prevZone;
    if (t !== '') {
      if (md === 'url') {
        if (t.substring(0, 4).toLowerCase() === 'http') { S.custom.push(t); CG.reg.write('lists', S.custom); CG.refreshMenu(); CG.startFetch(); }
      } else if (md === 'bgurl') {
        if (t.substring(0, 4).toLowerCase() === 'http') { S.pend.bgurl = t; S.pend.bg = 4; S.pend.skin = -1; S.setMsg = 'Imagen propia cargada. Revisa la vista previa.'; }
        else S.setMsg = 'La URL debe empezar por http o https.';
        CG.refreshSet();
      } else if (md === 'skurl') {
        if (t.substring(0, 4).toLowerCase() === 'http') CG.startSkin(t); else S.setMsg = 'La URL debe empezar por http o https.';
        CG.refreshSet();
      } else if (md === 'skjson') { S.setMsg = CG.addSkinText(t); CG.refreshSet(); }
      else if (md === 'skname') { CG.createSkin(t); CG.refreshSet(); }
      else {
        S.query = t; CG.showView('search');
        S.fzTarget = S.items.length > 0 ? 'chans' : 'nav';
      }
    }
    CG.setZone(S.fzTarget);
  };

  // ============================================================ estado/foco
  CG.refreshStatus = function () {
    if (!S.statusL) return;
    var a = S.lastUpdate; if (S.loading) a = 'Actualizando...';
    var nv = S.newCount > 0 ? '   •   Nuevos: ' + S.newCount : '';
    setText(S.statusL, 'Conectado   •   Canales: ' + S.channels.length + nv + '   •   Actualizado: ' + a);
  };
  CG.onClock = function () { setText(S.clock, CG.clockText(true)); };
  CG.setZone = function (z) {
    S.zone = z;
    CG.updateNav(); CG.updateRing();
    if (CG.vis(S.listView)) { CG.renderChans(); CG.renderCats(); }
    if (CG.vis(S.menuView)) CG.paintRows(S.menuRows, S.menuIdx, z === 'menu');
    if (CG.vis(S.setView)) CG.paintRows(S.setRows, S.setIdx, z === 'set');
  };
  CG.onFetchStop = function () {
    if (S.view === 'home') CG.updateHome();
    else if (CG.isListView(S.view) && S.zone === 'nav' && S.view !== 'search') CG.showView(S.view);
  };
})();
