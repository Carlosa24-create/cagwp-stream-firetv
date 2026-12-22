// Prueba de humo de la interfaz web (jsdom): navegación, categorías, buscador, ajustes, skins.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { ({ JSDOM } = require('/home/claude/tools/node_modules/jsdom')); }
const fs = require('fs'), path = require('path');
const WWW = path.join(__dirname, '../app/src/main/assets/www');
const DATA = path.join(__dirname, 'data');
const dom = new JSDOM('<!DOCTYPE html><body><div id="stage"><div id="under"><div id="bg"></div><div id="panel"></div></div><div id="ui"></div><div id="over"></div></div></body>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://appassets.androidplatform.net/assets/www/index.html' });
const w = dom.window; w.__CG_NOAUTO = true;
const errs = []; w.console.log = (...a) => errs.push(a.join(' '));
for (const f of ['cg-core', 'cg-data', 'cg-ui', 'cg-player', 'cg-main']) w.eval(fs.readFileSync(path.join(WWW, 'js', f + '.js'), 'utf8'));
const CG = w.CG, S = CG.S;
// --- simulación de red / archivos / diálogos ---
const lists = ['sports', 'news', 'music', 'movies'].map(c => null);
const fake = fs.readdirSync(DATA).filter(f => f.endsWith('.m3u')).map(f => fs.readFileSync(path.join(DATA, f), 'utf8'));
let li = 0;
CG.testFetchText = (u, cb) => { if (/skin\.json/.test(u)) return cb('{"name":"Remota","accent":"#FF8800","panel":1}'); cb(fake[li++ % fake.length] || ''); };
CG.xhrText = (u, cb) => { try { cb(fs.readFileSync(path.join(WWW, u), 'utf8')); } catch (e) { cb(''); } };
const prompts = []; CG.testPrompt = (t, i, cb) => { const a = prompts.shift(); cb(a === undefined ? null : a); };
const calls = []; w.Android = undefined;
let pass = 0, fail = 0;
const HEAD = '<base href="file://' + WWW + '/"><link rel="stylesheet" href="css/app.css"><style>#stage{transform:none!important}body{background:#000}</style>';
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log('FALLA: ' + m); } };
const key = k => w.__key(k);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  CG.init(); await wait(1500);
  ok(S.ready, 'app lista');
  ok(S.all.length > 500, 'canales cargados: ' + S.all.length);
  ok(S.channels.length > 0 && S.movies.length > 0 && S.series.length >= 0, 'particiones live/movies/series');
  // firma
  const sig = [...w.document.querySelectorAll('.lab')].find(e => e.textContent.indexOf('Wanguemert') >= 0);
  ok(sig && sig.style.color === 'rgb(255, 255, 255)', 'firma blanca');
  ok(sig && /Carlos Alejandro\s+Gómez\s+Wanguemert\s+Pérez/.test(sig.textContent), 'firma con apellidos separados');
  // inicio -> TV en vivo
  key('down'); key('OK');
  ok(S.view === 'live', 'OK en tarjeta abre TV en vivo; vista=' + S.view);
  key('down'); ok(S.zone === 'cats', 'abajo desde barra entra a categorías');
  // navegar categorías
  const first = S.items.length; key('down'); key('down'); key('down'); key('down');
  ok(S.catIdx === 4, 'baja 4 categorías');
  const catKey = S.catKeys[S.catIdx]; ok(S.items.every(i => catKey.indexOf('SEC:') === 0 || i.cat === catKey || catKey.startsWith('__')), 'canales corresponden a la categoría ' + catKey);
  key('right'); ok(S.zone === 'chans', 'derecha pasa a canales'); key('down'); key('up');
  key('left'); ok(S.zone === 'cats', 'izquierda vuelve a categorías'); ok(S.catIdx === 4, 'conserva categoría');
  // ir a deportes desde inicio
  key('back'); ok(S.zone === 'nav', 'atrás -> barra'); key('left'); key('OK'); ok(S.view === 'home', 'volver a inicio');
  S.homeIdx = 6; key('down'); S.homeIdx = 6; S.zone = 'home'; key('OK');
  ok(S.view === 'live' && S.catKeys[S.catIdx] === 'SEC:DEPORTES', 'pastilla DEPORTES abre sección deportes: ' + S.catKeys[S.catIdx]);
  ok(S.items.length > 0 && S.items.every(i => CG.secOfCat(i.cat) === 'DEPORTES'), 'solo deportes en la sección');
  // clasificación
  const cls = n => CG.classify(n, '', 'http://x/a.m3u8', CG.catRules()).cat;
  ok(cls('ESPN Deportes') === 'DEPORTES | ESPN', 'ESPN'); ok(cls('Fox Sports 2') === 'DEPORTES | FOX SPORTS', 'Fox Sports');
  ok(cls('CNN en Español') === 'NOTICIAS | CNN', 'CNN'); ok(cls('Telemundo 51') === 'NOTICIAS | TELEMUNDO', 'Telemundo');
  ok(cls('Univision HD') === 'NOTICIAS | UNIVISION', 'Univision'); ok(cls('AXN') === 'SERIES | CANALES', 'AXN->series');
  ok(cls('HBO Family') === 'PELICULAS | CINE', 'HBO->cine'); ok(cls('Vevo Latino') === 'MUSICA | LATINA', 'Vevo Latino');
  ok(cls('Canal sin nombre conocido') === 'OTROS | VARIOS', 'sin pista -> OTROS');
  // buscador
  prompts.push('espn'); key('back'); S.navIdx = 6; key('OK');
  ok(S.view === 'search' && S.items.length > 0, 'buscar espn: ' + S.items.length);
  const names = S.src.map(i => CG.norm(i.name) + i.type); ok(new Set(names).size === names.length, 'sin duplicados');
  ok(S.src.every(i => CG.norm(i.name + ' ' + i.cat).indexOf('espn') >= 0), 'todos coinciden');
  prompts.push('ESPÁÑ'); CG.openDialog('search');
  prompts.push('zzzzqqq'); CG.openDialog('search'); ok(S.items.length === 0, 'búsqueda sin resultados');
  ok(CG.searchItems('depor').length > 0 && CG.searchItems('DEPORTES').length > 0, 'palabras parciales y mayúsculas');
  // reproducción: pantalla completa
  S.zone = 'nav'; S.navIdx = 1; key('OK'); key('down'); key('right'); ok(S.zone === 'chans', 'a canales');
  key('OK'); ok(S.zone === 'player', 'OK abre pantalla completa');
  key('up'); ok(CG.vis(S.ctlG), 'flecha muestra barra'); key('up'); ok(S.zone === 'tracks', 'panel de pistas'); 
  ok(S.trkItems.length === 1 && S.trkItems[0].k === 'n', 'sin pistas: solo aviso');
  CG.onTracks({ audio: [{ id: 'a1', lang: 'es', sel: true }, { id: 'a2', lang: 'en' }], subs: [{ id: 's1', lang: 'es' }] });
  key('back'); key('back'); ok(S.zone === 'chans', 'atrás vuelve a lista (zona ' + S.zone + ')'); CG.onVideoState('playing');
  ok(CG.tracksAvailable(), 'pistas detectadas'); key('right'); ok(S.zone === 'tracks' && S.trkItems.length === 4, 'panel con 2 audios + 1 subtítulo + desactivar = ' + S.trkItems.length);
  key('down'); key('OK'); ok(S.prefs.aud === 'en', 'elige audio y recuerda idioma'); key('back');
  // ajustes y skins
  S.zone = 'nav'; S.navIdx = 7; key('OK'); ok(S.view === 'settings' && S.zone === 'set', 'abre Ajustes con foco');
  key('right'); ok(S.pend.card === 1, 'cambia estilo de tarjetas'); key('down'); key('right'); ok(S.pend.bg === 1, 'cambia fondo');
  prompts.push('https://ejemplo.com/f.jpg'); S.setIdx = 3; key('OK'); ok(S.pend.bgurl === 'https://ejemplo.com/f.jpg' && S.pend.bg === 4, 'imagen propia por URL');
  S.setIdx = 9; key('OK'); ok(S.cfg.bg === 4 && JSON.parse(w.localStorage.getItem('cagwp_cfg')).bg === 4, 'aplicar y guardar persiste');
  S.setIdx = 10; key('OK'); ok(S.cfg.bg === 0, 'recuperar ajustes anteriores');
  key('up'); S.setIdx = 0; S.setIdx = 8; key('OK'); ok(S.setPage === 'skins', 'abre SKINS');
  ok(S.builtin.length === 3, 'skins incluidas: ' + S.builtin.length);
  prompts.push('https://x.com/skin.json'); S.setIdx = 1; key('OK'); await wait(20); ok(S.userSkins.length === 1 && S.userSkins[0].name === 'Remota', 'importar skin por URL');
  prompts.push('Mi diseño'); S.setIdx = 3; key('OK'); ok(S.userSkins.length === 2, 'crear skin propia');
  S.pend.skin = S.skins.length - 1; S.setIdx = 4; key('OK'); ok(S.userSkins.length === 1, 'eliminar skin personalizada');
  S.pend.skin = 0; S.setIdx = 4; key('OK'); ok(/Solo se pueden eliminar/.test(S.setMsg), 'no borra skins incluidas');
  S.setIdx = 5; key('OK'); ok(S.pend.skin === -1, 'restaurar skin original');
  key('back'); ok(S.setPage === 'main', 'atrás sale de SKINS'); key('back'); ok(S.zone === 'nav', 'atrás guarda y sale');
  // favoritos
  S.navIdx = 1; key('OK'); key('down'); key('right'); key('options'); ok(S.favs.length === 1, 'favorito agregado'); key('options'); ok(S.favs.length === 0, 'favorito quitado');
  if (process.env.DUMP) { S.view='home'; CG.showView('live'); CG.setZone('cats'); CG.moveCat(3); fs.writeFileSync('/tmp/dump_live.html', HEAD+w.document.documentElement.outerHTML); CG.showView('home'); CG.setZone('home'); fs.writeFileSync('/tmp/dump_home.html', HEAD+w.document.documentElement.outerHTML); CG.showView('settings'); CG.setZone('set'); fs.writeFileSync('/tmp/dump_set.html', HEAD+w.document.documentElement.outerHTML); }
  console.log('\nResultado: ' + pass + ' correctas, ' + fail + ' fallidas');
  if (errs.length) console.log('Mensajes de error JS:', errs.slice(0, 5));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('EXCEPCION', e); process.exit(2); });
