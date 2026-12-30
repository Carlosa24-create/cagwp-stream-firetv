/* CAGWP STREAM - licencia por ID, login, skins/listas del servidor, reconexión y barras. */
(function () {
  var CG = window.CG, S = CG.S;
  var DEF = 'https://desktop-b1daim6.tail48c288.ts.net/roku';
  var L = CG.lic = { on: false, wanted: false, idx: 4, lists: [], skins: [], lastSkins: '', lastLists: '' };
  var A = function () { return window.Android; };
  var server = function () { return CG.reg.read('server', DEF); };
  var now = function () { return Math.floor(Date.now() / 1000); };
  var makeId = function () { return A().licId(CG.reg.read('salt', '')); };
  var http = function (path, body, cb) { A().http(server() + path, body || '', CG.cb(cb)); };

  // ---------- pantalla de login ----------
  var box, idL, netL, pingL, statusL, btns = [];
  function lab(y, h, size, text, color, x, w) {
    return CG.lab(box, { x: x || 0, y: y, w: w || 1920, h: h, size: size, bold: true, ha: 'c', va: 'c', text: text, color: color });
  }
  function build() {
    box = CG.el(document.getElementById('stage'), 'hide', 0, 0, 1920, 1080);
    box.style.background = 'linear-gradient(rgba(5,4,12,.82),rgba(5,4,12,.82)),url(images/fondo.jpg)';
    CG.pst(box, 850, 40, 220, 220, 'pkg:/images/logo_top.png', true);
    lab(280, 70, 46, 'Activación de licencia', '0xFFFFFFFF');
    lab(355, 40, 24, 'El administrador debe autorizar el ID de este equipo', '0xC9D4E3FF');
    netL = lab(425, 34, 22, '', '0xB9C5D5FF', 0, 960);
    pingL = lab(425, 34, 22, '● Ping: ...', '0xB9C5D5FF', 960, 960);
    lab(485, 30, 22, 'ID de este equipo', '0xFFFFFFFF');
    CG.rect(box, 510, 525, 900, 90, '0x0A1428F2');
    idL = lab(525, 60, 36, '', '0x7CC8FFFF');
    statusL = lab(760, 80, 24, '', '0x7CC8FFFF');
    lab(1010, 30, 17, 'Creado Por :   Carlos Alejandro   Gómez   Wanguemert   Pérez', '0xFFFFFFFF');
    [[510, 640, 280, 'Enviar ID'], [820, 640, 280, 'Servidor'], [1130, 640, 280, 'Renovar ID'], [510, 880, 435, 'Salir'], [975, 880, 435, 'Conectar']].forEach(function (b) {
      btns.push({ r: CG.rect(box, b[0], b[1], b[2], 80, '0x2A2F3AFF'), l: lab(b[1], 80, 26, b[3], '0xFFFFFFFF', b[0], b[2]) });
    });
    paint();
  }
  function paint() {
    btns.forEach(function (b, i) {
      CG.setBg(b.r, i === L.idx ? '0x7CC8FFFF' : (i === 2 ? '0x4B2A78FF' : '0x2A2F3AFF'));
      CG.setColor(b.l, i === L.idx ? '0x05101CFF' : '0xFFFFFFFF');
    });
  }
  function status(t) { CG.setText(statusL, t); }

  // ---------- licencia ----------
  function ping() {
    var up = navigator.onLine !== false, t0 = Date.now();
    CG.setText(netL, up ? '● Internet: conectado' : '● Internet: sin conexión');
    CG.setColor(netL, up ? '0x3DDC84FF' : '0xFF6B6BFF');
    http('/api/v1/ping', '', function (r) {
      var ok = r && r.code === 200;
      CG.setText(pingL, ok ? '● Ping: ' + (Date.now() - t0) + ' ms' : '● Ping: sin respuesta');
      CG.setColor(pingL, ok ? '0x3DDC84FF' : '0xFF6B6BFF');
    });
  }
  function cached() {
    var c = CG.reg.read('lic', null);
    return !!c && c.id === L.id && (c.exp === '0' || Number(c.exp) > now());
  }
  function check() {
    var nonce = String(Math.floor(Math.random() * 1e9)), id = L.id;
    http('/api/v1/check', JSON.stringify({ id: id, prev: CG.reg.read('prev', ''), name: A().deviceName(), nonce: nonce }), function (r) {
      if (id !== L.id) return;
      var j = null;
      try { if (r && r.code === 200) j = JSON.parse(r.text); } catch (e) { }
      if (!j || j.sig !== A().sign([id, j.status, j.exp, j.renew, nonce].join('|'))) {      // sin servidor
        if (cached()) { if (L.wanted) enter(); else status('Sin servidor. Tu licencia sigue activa: pulsa «Conectar».'); }
        else { status('No se pudo validar con el servidor. Revisa «Servidor».'); L.wanted = false; lock(); }
        return;
      }
      if (j.renew === '1') { renew(); return; }
      if (j.status === 'ok') {
        CG.reg.write('lic', { id: id, exp: j.exp });
        if (L.wanted) enter(); else if (!L.on) status('Licencia activa. Pulsa «Conectar» para entrar.');
      } else {
        CG.reg.write('lic', null); L.wanted = false;
        status({ pending: 'Pendiente: el administrador debe autorizar este ID.', revoked: 'Licencia revocada.', expired: 'Licencia vencida.' }[j.status] || 'Sin licencia.');
        lock();
      }
    });
  }
  function enter() {
    L.wanted = false;
    if (L.on) return;
    L.on = true; CG.show(box, false);
    L.lastSkins = ''; L.lastLists = '';
    CG.setZone('nav'); CG.startFetch(); sync();
  }
  function lock() {
    CG.show(box, true);
    if (!L.on) return;
    L.on = false;
    if (CG.isFullZone()) CG.exitFull();
    CG.showView('home'); CG.setZone('nav'); S.ft.stop(); S.wd.stop();
  }
  function renew() {
    CG.reg.write('prev', L.id);
    CG.reg.write('salt', String(Date.now()) + Math.random());
    CG.reg.write('lic', null);
    L.id = makeId(); CG.setText(idL, L.id); status('ID renovado.'); lock(); check();
  }

  // ---------- skins y listas del servidor ----------
  function applyServerSkins() {
    CG.rebuildSkins();
    var name = CG.reg.read('skinName', ''), found = -1;
    if (name) {
      for (var i = 0; i < S.skins.length; i++) if (S.skins[i].name === name) found = i;
      S.cfg.skin = found; if (S.view !== 'settings') S.pend.skin = found;
      CG.applyCfg(false);
    }
    if (S.view === 'settings') CG.refreshSet();
  }
  function sync() {
    http('/api/v1/skins', '', function (r) {
      if (!r || r.code !== 200 || r.text === L.lastSkins) return;
      var list; try { list = JSON.parse(r.text); } catch (e) { return; }
      L.lastSkins = r.text;
      L.skins = list.map(function (s) {
        var u = server() + '/skins/' + s.file;
        return { name: s.name, background: u, backgroundLists: u, accent: s.accent, panel: 3 };
      });
      applyServerSkins();
    });
    http('/api/v1/config?id=' + L.id, '', function (r) {
      if (!r || r.code !== 200 || r.text === L.lastLists) return;
      var j; try { j = JSON.parse(r.text); } catch (e) { return; }
      L.lastLists = r.text; L.lists = j.lists || [];
      L.refetch = true;
    });
  }

  // ---------- extensiones sobre la app existente ----------
  var fetch0 = CG.startFetch;
  CG.startFetch = function () {
    if (!L.on) return;
    var own = S.custom;
    S.custom = own.concat(L.lists); fetch0(); S.custom = own;
  };
  var rebuild0 = CG.rebuildSkins;
  CG.rebuildSkins = function () { rebuild0(); S.skins = S.skins.concat(L.skins); };
  var apply0 = CG.applyCfg;
  CG.applyCfg = function (save) {
    apply0(save);
    if (save) { var sk = CG.getSkin(S.cfg.skin); CG.reg.write('skinName', sk ? sk.name : ''); }
  };
  var items0 = CG.buildSetItems;
  CG.buildSetItems = function () {
    var out = items0();
    if (S.setPage === 'main') {
      for (var i = 0; i < out.length; i++) if (out[i].k === 'apply') { out.splice(i, 0, { k: 'sync', t: 'Actualizar desde el servidor', v: 'OK' }); break; }
    }
    return out;
  };
  var act0 = CG.actSet;
  CG.actSet = function () {
    var it = S.setItems[S.setIdx];
    if (it && it.k === 'sync') { L.lastSkins = ''; L.lastLists = ''; sync(); S.setMsg = 'Buscando skins y listas nuevas en el servidor...'; CG.refreshSet(); return; }
    act0();
  };
  function paintBar(key, x, idx, n) {
    var b = S[key];
    if (!b) b = S[key] = { t: CG.rect(S.listView, x, 208, 9, 704, '0xFFFFFF26'), h: CG.rect(S.listView, x, 208, 9, 40, null) };
    CG.show(b.t, n > 16); CG.show(b.h, n > 16);
    if (n <= 16) return;
    var h = Math.max(40, Math.floor(704 * 16 / n));
    b.h.style.height = h + 'px'; b.h.style.top = (208 + Math.floor((704 - h) * idx / (n - 1))) + 'px';
    CG.setBg(b.h, S.acc);
  }
  var cats0 = CG.renderCats, chans0 = CG.renderChans;
  CG.renderCats = function () { cats0(); paintBar('catBar', 373, S.catIdx, S.catKeys.length); };
  CG.renderChans = function () { chans0(); paintBar('chBar', 818, S.chIdx, S.items.length); };

  var key0 = CG.onKey;
  CG.onKey = function (key) {
    if (L.on) return key0(key);
    var i = L.idx;
    if (key === 'left') { if (i !== 0 && i !== 3) L.idx--; }
    else if (key === 'right') { if (i !== 2 && i !== 4) L.idx++; }
    else if (key === 'up') { if (i > 2) L.idx = (i - 3) * 2; }
    else if (key === 'down') { if (i < 3) L.idx = i === 0 ? 3 : 4; }
    else if (key === 'back') return false;
    else if (key === 'OK') {
      if (i === 0) { status('ID enviado al servidor.'); check(); }
      else if (i === 1) CG.native.prompt('Dirección del servidor de licencias', server(), false, function (t) {
        if (t && /^https?:\/\//i.test(t.trim())) { CG.reg.write('server', t.trim().replace(/\/+$/, '')); ping(); check(); }
      });
      else if (i === 2) renew();
      else if (i === 3) CG.native.exit();
      else { L.wanted = true; status('Conectando...'); ping(); check(); }
    }
    paint();
    return true;
  };

  // ---------- contador, reconexión y arranque ----------
  var licL, lost = 0, okUrl = '';
  function everySecond() {
    if (L.refetch && L.on && !S.loading) { L.refetch = false; CG.startFetch(); }
    if (!L.on) return;
    var c = CG.reg.read('lic', null);
    var left = c ? Number(c.exp) - now() : -1;
    if (c && c.exp === '0') { CG.setText(licL, 'Licencia: PERMANENTE'); return; }
    if (left <= 0) { CG.reg.write('lic', null); status('Licencia vencida.'); lock(); check(); return; }
    CG.setText(licL, 'Licencia: ' + Math.floor(left / 86400) + ' días ' + CG.pad2(Math.floor(left / 3600) % 24) + ':' + CG.pad2(Math.floor(left / 60) % 60) + ':' + CG.pad2(left % 60));
  }
  function reconnect() {
    if (!L.on || !S.sel || S.paused || S.sel.type !== 'live' || S.playingUrl !== S.sel.url) { lost = 0; return; }
    if (S.vstate === 'playing') { okUrl = S.sel.url; lost = 0; return; }
    if (okUrl !== S.sel.url) return;
    if (++lost < (S.vstate === 'buffering' ? 4 : 1)) return;
    lost = 0;
    CG.native.stop(); CG.playItem(S.sel, CG.isFullZone());
    CG.setText(S.msg, 'Señal perdida. Reconectando...');
  }
  function start() {
    if (!S.ready) { setTimeout(start, 200); return; }
    build();
    licL = CG.lab(S.ui, { x: 40, y: 1002, w: 900, h: 26, size: 18, bold: true, va: 'c', color: '0xFFE066FF' });
    L.id = makeId(); CG.setText(idL, L.id);
    status('Pulsa «Conectar» para entrar.');
    if (cached()) enter(); else CG.show(box, true);
    ping(); check();
    setInterval(everySecond, 1000);
    setInterval(reconnect, 5000);
    var ticks = 0;
    setInterval(function () {
      ticks++;
      if (L.on) { if (ticks % 4 === 0) { check(); sync(); } }
      else { ping(); check(); }
    }, 15000);
  }
  if (A()) document.addEventListener('DOMContentLoaded', start);
})();
