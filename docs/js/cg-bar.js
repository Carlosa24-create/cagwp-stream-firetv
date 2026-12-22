/* Barra de botones para iPad, debajo de la interfaz. */
(function () {
  var CG = window.CG, S = CG.S, H = 76;

  // deja sitio abajo para la barra
  CG.layout = function () {
    var W = window.innerWidth, Hh = window.innerHeight;
    // el iPad es 4:3: ancho y alto se escalan por separado para llenar la pantalla
    var s = W / 1920, sy = (Hh - H) / 1080, ox = 0, oy = 0;
    var st = document.getElementById('stage');
    st.style.webkitTransform = st.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + s + ',' + sy + ')';
    CG.scale = { s: s, sy: sy, ox: ox, oy: oy, W: W, H: Hh };
    if (CG.onLayout) CG.onLayout();
    if (S.ready) CG.syncVideo();
  };
  window.addEventListener('resize', CG.layout);
  CG.native.setRect = function (x, y, w, h, vis) {
    var L = CG.scale;
    if (window.Android && L) window.Android.setRect((L.ox + x * L.s) / L.W, (L.oy + y * L.sy) / L.H, w * L.s / L.W, h * L.sy / L.H, !!vis);
  };

  function inList() { return S.zone !== 'player' && S.zone !== 'tracks' && CG.vis(S.listView); }
  function home() {
    if (S.zone === 'set') CG.leaveSettings();
    S.navIdx = 0; CG.showView('home'); CG.setZone('nav');
  }
  var acts = [
    ['◀', 'Atrás', function () {
      if (S.zone === 'tracks' || S.zone === 'player') CG.onKey('back');
      else if (S.view !== 'home') home();
    }],
    ['⌂', 'Inicio', function () {
      if (S.zone === 'tracks') CG.closeTracks();
      if (S.zone === 'player') CG.exitFull();
      home();
    }],
    ['▲', 'Subir', function () { if (inList()) { CG.setZone('chans'); CG.moveChan(-10); } }],
    ['▼', 'Bajar', function () { if (inList()) { CG.setZone('chans'); CG.moveChan(10); } }],
    ['⛶', 'Completa', function () { if (inList() && S.sel) { CG.setZone('chans'); CG.onChanSelect(); } }],
    ['❚❚', 'Pausa', function () {
      if (S.sel && (S.zone === 'player' || inList())) { CG.togglePause(); if (S.zone === 'player') CG.showCtl(); }
    }],
    ['★', 'Favorito', function () {
      if (S.sel && (S.zone === 'player' || inList())) { CG.toggleFav(S.sel); if (S.zone === 'player') CG.showCtl(); }
    }],
    ['♫', 'Audio', function () {
      if (!S.sel || S.zone === 'tracks') return;
      if (inList()) CG.setZone('chans');
      CG.openTracks();
    }],
    ['⌕', 'Buscar', function () {
      if (S.zone === 'tracks') CG.closeTracks();
      if (S.zone === 'player') CG.exitFull();
      CG.openDialog('search');
    }],
    ['↻', 'Actualizar', function () { CG.startFetch(); }]
  ];

  var bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:' + H + 'px;display:flex;background:#0C0E20;z-index:4;';
  acts.forEach(function (a) {
    var b = document.createElement('button');
    b.innerHTML = '<span style="font-size:24px">' + a[0] + '</span><br>' + a[1];
    b.style.cssText = 'flex:1;min-width:0;margin:6px 3px;padding:0;border:1px solid #2A3570;border-radius:10px;background:#1B2250;color:#fff;font:500 13px Poppins,sans-serif;-webkit-appearance:none;';
    b.addEventListener('touchend', function (e) { e.preventDefault(); if (S.ready) a[2](); });
    b.addEventListener('click', function () { if (S.ready) a[2](); });
    bar.appendChild(b);
  });
  ['touchstart', 'touchmove', 'touchend'].forEach(function (n) {
    bar.addEventListener(n, function (e) { e.stopPropagation(); if (n === 'touchmove') e.preventDefault(); });
  });
  document.body.appendChild(bar);
})();
