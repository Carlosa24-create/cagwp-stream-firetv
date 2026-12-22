/* iPad: interfaz a toda la pantalla y botones transparentes solo sobre el video. */
(function () {
  var CG = window.CG, S = CG.S, timer = null;

  // el iPad es 4:3: ancho y alto se escalan por separado para llenar la pantalla
  CG.layout = function () {
    var W = window.innerWidth, H = window.innerHeight, s = W / 1920, sy = H / 1080;
    var st = document.getElementById('stage');
    st.style.webkitTransform = st.style.transform = 'scale(' + s + ',' + sy + ')';
    CG.scale = { s: s, sy: sy, ox: 0, oy: 0, W: W, H: H };
    if (S.ready) CG.syncVideo();
  };
  window.addEventListener('resize', CG.layout);
  CG.native.setRect = function (x, y, w, h, vis) {
    if (window.Android) window.Android.setRect(x / 1920, y / 1080, w / 1920, h / 1080, !!vis);
  };

  var bar = document.createElement('div'), pause;
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:24px;display:none;justify-content:center;z-index:4;';
  function hide() { clearTimeout(timer); bar.style.display = 'none'; }
  function show() {
    if (S.zone !== 'player') return;
    pause.textContent = S.paused ? '▶' : '❚❚';
    bar.style.display = 'flex';
    clearTimeout(timer);
    if (!S.paused) timer = setTimeout(hide, 6000);
  }
  function add(icon, name, fn) {
    var b = document.createElement('button');
    b.textContent = icon;
    b.setAttribute('aria-label', name);
    b.style.cssText = 'width:72px;height:72px;margin:0 14px;padding:0;border:1px solid rgba(255,255,255,.35);border-radius:36px;background:rgba(0,0,0,.35);color:#fff;font-size:28px;-webkit-appearance:none;';
    b.addEventListener('touchend', function (e) { e.preventDefault(); fn(); });
    b.addEventListener('click', fn);
    bar.appendChild(b);
    return b;
  }
  add('◀', 'Atrás', function () { hide(); CG.onKey('back'); });
  pause = add('❚❚', 'Pausa', function () { CG.togglePause(); show(); });
  add('♫', 'Audio y subtítulos', function () { hide(); CG.openTracks(); });
  add('★', 'Favorito', function () { CG.toggleFav(S.sel); show(); });
  add('↻', 'Recargar', function () { S.tries = 0; CG.reloadFull(); show(); });
  ['touchstart', 'touchmove', 'touchend'].forEach(function (n) {
    bar.addEventListener(n, function (e) { e.stopPropagation(); if (n === 'touchmove') e.preventDefault(); });
  });
  document.body.appendChild(bar);

  // estos botones reemplazan la barra grande de la version de TV
  CG.showCtl = show;
  CG.toggleBar = function () { if (bar.style.display === 'none') show(); else hide(); };
  var sync = CG.syncVideo;
  CG.syncVideo = function () { sync(); if (S.zone !== 'player') hide(); };
})();
