/* =====================================================================
   CAGWP STREAM - Fire TV  |  cg-core.js
   Utilidades, almacenamiento, construcción de DOM y puente nativo.
   La interfaz usa el mismo lienzo de 1920x1080 que la versión Roku.
   ===================================================================== */
(function () {
  var CG = window.CG = window.CG || {};
  var S = CG.S = {};          // estado global de la app (equivale al "m." de Roku)

  // ---------- texto ----------
  CG.norm = function (s) {
    s = String(s == null ? '' : s).toLowerCase();
    try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {
      var a = 'áàäâéèëêíìïîóòöôúùüûñ', b = 'aaaaeeeeiiiioooouuuun';
      s = s.replace(/[áàäâéèëêíìïîóòöôúùüûñ]/g, function (c) { return b.charAt(a.indexOf(c)); });
    }
    return s;
  };
  CG.isStr = function (v) { return typeof v === 'string'; };
  CG.toInt = function (v, d) { return (typeof v === 'number' && isFinite(v)) ? Math.floor(v) : d; };
  CG.pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

  // "0xRRGGBBAA" -> "rgba(r,g,b,a)"
  CG.rc = function (c) {
    if (!c) return 'transparent';
    var h = String(c).replace(/^0x/i, '');
    if (h.length === 6) h += 'FF';
    var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16), a = parseInt(h.substr(6, 2), 16) / 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + (Math.round(a * 1000) / 1000) + ')';
  };

  // ---------- almacenamiento (equivale al registro de Roku) ----------
  CG.reg = {
    read: function (k, def) {
      try {
        var v = window.localStorage.getItem('cagwp_' + k);
        if (v === null || v === undefined) return def;
        var j = JSON.parse(v);
        return (j === null || j === undefined) ? def : j;
      } catch (e) { return def; }
    },
    write: function (k, v) {
      try { window.localStorage.setItem('cagwp_' + k, JSON.stringify(v)); } catch (e) { }
    }
  };

  // ---------- DOM ----------
  CG.el = function (parent, cls, x, y, w, h) {
    var d = document.createElement('div');
    d.className = 'n ' + (cls || '');
    d.style.left = x + 'px'; d.style.top = y + 'px';
    if (w !== undefined && w !== null) d.style.width = w + 'px';
    if (h !== undefined && h !== null) d.style.height = h + 'px';
    if (parent) parent.appendChild(d);
    return d;
  };
  CG.rect = function (parent, x, y, w, h, color) {
    var d = CG.el(parent, '', x, y, w, h);
    if (color) d.style.background = CG.rc(color);
    return d;
  };
  // o: {x,y,w,h,text,color,size,bold,ha:'l|c|r',va:'t|c',wrap,ls}
  CG.lab = function (parent, o) {
    var d = document.createElement('div');
    d.className = 'lab' + (o.bold ? ' b' : '') + (o.wrap ? ' wrap' : '') + (o.va === 'c' ? ' vc' : '') + (o.ha === 'c' ? ' hc' : '') + (o.ha === 'r' ? ' hr' : '');
    d.style.left = o.x + 'px'; d.style.top = o.y + 'px';
    if (o.w !== undefined) d.style.width = o.w + 'px';
    if (o.h !== undefined) d.style.height = o.h + 'px';
    d.style.fontSize = (o.size || 24) + 'px';
    d.style.color = CG.rc(o.color || '0xFFFFFFFF');
    if (o.ls) d.style.lineHeight = (o.size + o.ls) + 'px'; else if (o.va !== 'c') d.style.lineHeight = '1.25';
    if (o.va === 'c') { var sp = document.createElement('span'); d._sp = sp; d.appendChild(sp); }
    if (parent) parent.appendChild(d);
    CG.setText(d, o.text || '');
    return d;
  };
  CG.setText = function (d, t) {
    if (!d) return;
    if (d._sp) d._sp.textContent = t; else d.textContent = t;
  };
  CG.setColor = function (d, c) { if (d) d.style.color = CG.rc(c); };
  CG.setBg = function (d, c) { if (d) d.style.background = CG.rc(c); };
  CG.pst = function (parent, x, y, w, h, uri, fit) {
    var d = CG.el(parent, 'pst' + (fit ? ' fit' : ''), x, y, w, h);
    if (uri) CG.setUri(d, uri);
    return d;
  };
  // "pkg:/images/x.png" -> "images/x.png" ; http(s) igual
  CG.uriOf = function (u) {
    if (!u) return '';
    if (u.indexOf('pkg:/') === 0) return u.substring(5);
    return u;
  };
  CG.setUri = function (d, u) {
    if (!d) return;
    var p = CG.uriOf(u);
    if (d._uri === p) return;
    d._uri = p;
    d.style.backgroundImage = p ? 'url("' + p.replace(/"/g, '%22') + '")' : 'none';
  };
  CG.show = function (d, v) { if (!d) return; if (v) d.classList.remove('hide'); else d.classList.add('hide'); };
  CG.vis = function (d) { return d && !d.classList.contains('hide'); };

  // ---------- temporizadores (equivalen a los nodos Timer de Roku) ----------
  CG.Timer = function (secs, repeat, fn) {
    var t = { id: null };
    t.start = function () { t.stop(); t.id = repeat ? setInterval(fn, secs * 1000) : setTimeout(function () { t.id = null; fn(); }, secs * 1000); };
    t.stop = function () { if (t.id !== null) { clearTimeout(t.id); clearInterval(t.id); t.id = null; } };
    t.restart = function () { t.stop(); t.start(); };
    return t;
  };

  // ---------- puente nativo (Kotlin) ----------
  var cbs = {}, cbN = 0;
  CG.cb = function (fn) { cbN++; cbs[cbN] = fn; return cbN; };
  var nat = function () { return window.Android; };
  CG.native = {
    present: function () { return !!nat(); },
    play: function (url, ref, ua, fmt) { if (nat()) nat().play(url, ref || '', ua || '', fmt || 'auto'); },
    stop: function () { if (nat()) nat().stop(); },
    pause: function () { if (nat()) nat().pause(); },
    resume: function () { if (nat()) nat().resume(); },
    setRect: function (x, y, w, h, vis) {
      if (!nat()) return;
      var L = CG.scale || { s: 1, ox: 0, oy: 0, W: 1920, H: 1080 };
      nat().setRect((L.ox + x * L.s) / L.W, (L.oy + y * L.s) / L.H, (w * L.s) / L.W, (h * L.s) / L.H, !!vis);
    },
    selectAudio: function (id) { if (nat()) nat().selectAudio(String(id)); },
    selectSub: function (id) { if (nat()) nat().selectSub(String(id)); },
    // diálogo con teclado del sistema. cb(textOrNull)
    prompt: function (title, initial, multiline, cb) {
      if (nat()) nat().prompt(title, initial || '', !!multiline, CG.cb(cb));
      else if (CG.testPrompt) CG.testPrompt(title, initial, cb);
      else cb(null);
    },
    // descarga a archivo interno y devuelve nombre vía cb(ok)
    download: function (url, name, cb) {
      if (nat()) nat().download(url, name, CG.cb(cb));
      else if (CG.testDownload) CG.testDownload(url, name, cb);
      else cb(false);
    },
    fetchText: function (url, cb) {
      if (nat()) nat().fetchText(url, CG.cb(cb));
      else if (CG.testFetchText) CG.testFetchText(url, cb);
      else cb('');
    },
    exit: function () { if (nat()) nat().exit(); }
  };
  // mensajes desde Kotlin:  {t:'cb', id, ok, data} | {t:'vstate', s, code, msg} | {t:'tracks', audio:[], subs:[]}
  window.__native = function (msg) {
    try {
      if (msg.t === 'cb') {
        var f = cbs[msg.id]; delete cbs[msg.id];
        if (f) f(msg.data);
      } else if (msg.t === 'vstate') {
        if (CG.onVideoState) CG.onVideoState(msg.s, msg.code, msg.msg);
      } else if (msg.t === 'tracks') {
        if (CG.onTracks) CG.onTracks(msg);
      }
    } catch (e) { if (window.console) console.log('native msg error ' + e); }
  };

  // ---------- escala del lienzo 1920x1080 ----------
  CG.layout = function () {
    var W = window.innerWidth || 1920, H = window.innerHeight || 1080;
    var s = Math.min(W / 1920, H / 1080);
    var ox = (W - 1920 * s) / 2, oy = (H - 1080 * s) / 2;
    var st = document.getElementById('stage');
    st.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + s + ')';
    st.style.webkitTransform = st.style.transform;
    CG.scale = { s: s, ox: ox, oy: oy, W: W, H: H };
    if (CG.onLayout) CG.onLayout();
  };
  window.addEventListener('resize', CG.layout);
})();
