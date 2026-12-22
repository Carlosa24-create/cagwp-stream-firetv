/* iPad (Safari, iOS 9): reemplaza el puente nativo por el video HTML5. */
(function () {
  var CG = window.CG, S = CG.S;
  var v = document.createElement('video'), last = '', active = false, seq = 0;
  v.style.cssText = 'position:absolute;left:0;top:0;width:10px;height:10px;visibility:hidden;background:#000;z-index:0;';
  document.documentElement.style.background = '#070914';
  v.setAttribute('webkit-playsinline', '');
  v.setAttribute('playsinline', '');
  document.body.insertBefore(v, document.body.firstChild);
  // iOS solo deja reproducir despues de que el usuario toca: se habilita con el primer toque
  var unlocked = false;
  document.addEventListener('touchend', function () { if (!unlocked) { unlocked = true; v.load(); } }, true);
  var st = document.getElementById('stage');
  st.style.zIndex = '1';

  function state(s, code, msg) {
    if (!active || (s !== 'error' && s === last)) return;
    last = s;
    window.__native({ t: 'vstate', s: s, code: code || 0, msg: msg || '' });
  }
  function failed() { state('error', v.error ? v.error.code : 4, 'video'); }
  v.addEventListener('waiting', function () { state('buffering'); });
  v.addEventListener('playing', function () { state('playing'); tracks(); });
  v.addEventListener('pause', function () { if (!v.ended && v.readyState > 2) state('paused'); });
  v.addEventListener('ended', function () { state('stopped'); });
  v.addEventListener('error', failed);
  v.addEventListener('loadedmetadata', function () {
    var i, tt = v.textTracks || [];
    for (i = 0; i < tt.length; i++) tt[i].mode = 'disabled';
    tracks();
  });

  function list(l, selected) {
    var out = [], i;
    for (i = 0; l && i < l.length; i++) out.push({ id: String(i), lang: l[i].language || '', name: l[i].label || '', sel: selected(l[i]) });
    return out;
  }
  function tracks() {
    window.__native({ t: 'tracks',
      audio: list(v.audioTracks, function (t) { return !!t.enabled; }),
      subs: list(v.textTracks, function (t) { return t.mode === 'showing'; }) });
  }
  function play() { var p = v.play(); if (p && p.catch) p.catch(function () { }); }
  function stop() {
    active = false; last = ''; seq++;
    v.pause(); v.removeAttribute('src'); v.innerHTML = ''; v.load();
  }
  function get(url, cb) {
    var x = new XMLHttpRequest();
    x.open('GET', url); x.timeout = 180000;
    x.onload = function () { cb(x.status === 200 || x.status === 0 ? x.responseText : ''); };
    x.onerror = x.ontimeout = function () { cb(''); };
    x.send();
  }

  // cuadro de texto: al enfocarlo, webOS abre su teclado en pantalla
  var dialog = null;
  function closeDialog(value) {
    if (!dialog) return;
    var d = dialog; dialog = null;
    document.body.removeChild(d.box);
    window.__native({ t: 'cb', id: d.id, data: value });
  }
  function prompt(title, initial, multi, id) {
    closeDialog(null);
    var box = document.createElement('div'), h = document.createElement('div');
    var input = document.createElement(multi ? 'textarea' : 'input');
    box.style.cssText = 'position:absolute;left:10%;top:8%;width:80%;padding:24px;box-sizing:border-box;background:#120A26;border:3px solid #00C8FF;z-index:5;-webkit-user-select:text;font-size:28px;';
    h.textContent = title + '';
    input.style.cssText = 'width:100%;margin-top:16px;font-size:28px;box-sizing:border-box;';
    input.value = initial;
    box.appendChild(h); box.appendChild(input);
    [['Aceptar', true], ['Cancelar', false]].forEach(function (b) {
      var btn = document.createElement('button');
      btn.textContent = b[0];
      btn.style.cssText = 'font-size:28px;margin:16px 16px 0 0;padding:12px 28px;';
      btn.addEventListener('click', function () { closeDialog(b[1] ? input.value : null); });
      box.appendChild(btn);
    });
    // los toques dentro del cuadro no pasan a los controles de la app
    ['touchstart', 'touchmove', 'touchend'].forEach(function (n) {
      box.addEventListener(n, function (e) { e.stopPropagation(); });
    });
    document.body.appendChild(box);
    dialog = { box: box, input: input, id: id };
    input.focus();
  }

  window.Android = {
    play: function (url, ref, ua, fmt) {
      stop(); active = true;
      if (fmt === 'hls') {
        var s = document.createElement('source'), mine = seq;
        s.src = url; s.type = 'application/x-mpegURL';
        s.addEventListener('error', function () { if (mine === seq) failed(); });
        v.appendChild(s); v.load();
      } else v.src = url;
      state('buffering'); play();
    },
    stop: stop,
    pause: function () { v.pause(); },
    resume: play,
    setRect: function (x, y, w, h, vis) {
      var W = window.innerWidth, H = window.innerHeight;
      v.style.left = x * W + 'px'; v.style.top = y * H + 'px';
      v.style.width = w * W + 'px'; v.style.height = h * H + 'px';
      v.style.visibility = vis ? 'visible' : 'hidden';
    },
    selectAudio: function (id) {
      var l = v.audioTracks || [], i;
      for (i = 0; i < l.length; i++) l[i].enabled = String(i) === id;
      tracks();
    },
    selectSub: function (id) {
      var l = v.textTracks || [], i;
      for (i = 0; i < l.length; i++) l[i].mode = String(i) === id ? 'showing' : 'disabled';
      tracks();
    },
    exit: function () { window.close(); },
    prompt: prompt,
    fetchText: function (url, id) { get(url, function (t) { window.__native({ t: 'cb', id: id, data: t }); }); },
    download: function () { }
  };
  // las listas se leen directo, sin guardarlas primero en un archivo
  CG.downloadText = get;

  var keys = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'OK', 461: 'back', 27: 'back',
    404: 'replay', 405: 'options', 415: 'play', 19: 'play', 417: 'fastforward', 412: 'rewind', 413: 'replay' };
  document.addEventListener('keydown', function (e) {
    var k = keys[e.keyCode];
    if (dialog) {
      if (k === 'OK' && dialog.input.tagName !== 'TEXTAREA') { e.preventDefault(); closeDialog(dialog.input.value); }
      else if (e.keyCode === 461 || e.keyCode === 27) { e.preventDefault(); closeDialog(null); }
      else if (e.keyCode === 405 || e.keyCode === 404) { e.preventDefault(); closeDialog(dialog.input.value); }
      return;
    }
    if (!k) return;
    e.preventDefault();
    if (!window.__key(k) && k === 'back') window.close();
  });
})();
