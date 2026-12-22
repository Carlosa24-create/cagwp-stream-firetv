/* =====================================================================
   CAGWP STREAM - Fire TV  |  cg-data.js
   Clasificación de canales, lectura M3U, descarga, caché, favoritos y buscador.
   Es el port directo de FetchTask.brs y de las funciones de datos de MainScene.
   ===================================================================== */
(function () {
  var CG = window.CG, S = CG.S, norm = CG.norm;

  // ---------------------------------------------------------------- listas
  CG.builtinList = function () {
    return [
      ['NOTICIAS | INTERNACIONAL', 'DW Español', 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8'],
      ['NOTICIAS | INTERNACIONAL', 'France 24 Español', 'https://static.france24.com/live/F24_ES_LO_HLS/live_web.m3u8'],
      ['NOTICIAS | INTERNACIONAL', 'Al Jazeera English', 'https://live-hls-web-aje.getaj.net/AJE/index.m3u8'],
      ['NOTICIAS | INTERNACIONAL', 'Al Jazeera Arabic', 'https://live-hls-web-aja.getaj.net/AJA/index.m3u8'],
      ['NOTICIAS | INTERNACIONAL', 'CGTN Español', 'https://livees.cgtn.com/1000e/prog_index.m3u8'],
      ['DEPORTES | GENERAL', 'Red Bull TV', 'https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8'],
      ['DOCUMENTALES | GENERAL', 'NASA TV', 'https://ntv1.akamaized.net/hls/live/2014075/NASA-NTV1-HLS/master.m3u8'],
      ['MUSICA | LATINA', 'Vevo Latino', 'https://amg00056-amg00056c13-rakuten-es-3246.playouts.now.amagi.tv/playlist.m3u8'],
      ['MUSICA | GENERAL', 'Vevo Pop', 'https://amg01076-amg01076c1-rakuten-us-4056.playouts.amagi.tv/playlist.m3u8']
    ];
  };
  CG.publicSources = function () {
    var b = 'https://iptv-org.github.io/iptv/';
    return [b + 'categories/sports.m3u', b + 'categories/news.m3u', b + 'categories/music.m3u', b + 'categories/movies.m3u',
      b + 'countries/mx.m3u', b + 'countries/co.m3u', b + 'countries/ar.m3u', b + 'countries/cu.m3u', b + 'languages/spa.m3u', b + 'countries/us.m3u', b + 'countries/es.m3u'];
  };

  // ---------------------------------------------------------- clasificación
  function compile(t) {
    var out = [];
    for (var i = 0; i < t.length; i++) out.push({ rx: new RegExp(t[i][0], 'i'), cat: t[i][1] });
    return out;
  }
  CG.catRules = function () {
    var strong = [
      ['espn', 'DEPORTES | ESPN'], ['fox ?sports?', 'DEPORTES | FOX SPORTS'], ['bein', 'DEPORTES | BEIN SPORTS'],
      ['\\bd ?sports?\\b|directv sports|\\bdsports', 'DEPORTES | DSPORTS'], ['sky ?sports?', 'DEPORTES | SKY SPORTS'],
      ['\\bnba\\b', 'DEPORTES | NBA'], ['\\bmlb\\b|beisbol|baseball', 'DEPORTES | MLB'], ['\\bnfl\\b|futbol americano', 'DEPORTES | NFL'],
      ['formula ?1|\\bf1\\b|motogp|nascar|motorsport|automovil', 'DEPORTES | MOTOR'],
      ['futbol|soccer|laliga|la liga|premier league|champions league|uefa|fifa|libertadores|bundesliga|calcio|\\bliga\\b', 'DEPORTES | FUTBOL'],
      ['tenis|tennis|\\batp\\b|\\bwta\\b', 'DEPORTES | TENIS'], ['boxeo|boxing|\\bufc\\b|\\bmma\\b|\\bwwe\\b|lucha libre', 'DEPORTES | BOXEO Y MMA'],
      ['\\bsports?\\b|deportes?|golf|olimp', 'DEPORTES | GENERAL'],
      ['\\bcnn\\b', 'NOTICIAS | CNN'], ['telemundo', 'NOTICIAS | TELEMUNDO'], ['univision', 'NOTICIAS | UNIVISION'],
      ['noticia|noticiero|informativo|\\bnews\\b|\\bdw\\b|france ?24|al ?jazeera|euronews|\\bcgtn\\b|\\bbbc\\b|bloomberg|cnbc|telesur|ntn ?24|24 ?horas', 'NOTICIAS | INTERNACIONAL']
    ];
    var other = [
      ['salsa', 'MUSICA | SALSA'], ['regueton|reggaeton|urbano', 'MUSICA | REGUETON'], ['concierto|concert|festival|live music', 'MUSICA | CONCIERTOS'],
      ['musica latina|vevo latino|latin hits|tropical', 'MUSICA | LATINA'], ['\\bmtv\\b|vevo|\\bmusic\\b|musica|\\bhits\\b|radio|\\brock\\b|\\bpop\\b|jazz|\\bfm\\b', 'MUSICA | GENERAL'],
      ['hbo|cinemax|starz|showtime|\\btcm\\b|cine|cinema|movie|film|pelicula|studio universal|golden|\\bamc\\b|warner|paramount', 'PELICULAS | CINE'],
      ['series|novela|sitcom|drama|\\baxn\\b|\\bfx\\b|comedy central|\\bsyfy\\b', 'SERIES | CANALES'],
      ['kids|infantil|cartoon|\\bnick|disney|boomerang|baby|junior|anime|\\btoon|pocoyo|peppa|dreamworks|ninos', 'INFANTIL | GENERAL'],
      ['document|discovery|national geographic|nat geo|history|animal planet|ciencia|science|viaje|travel|\\bnasa\\b', 'DOCUMENTALES | GENERAL'],
      ['religi|cristian|iglesia|catolic|biblia|gospel|\\bdios\\b|\\bjesus\\b', 'RELIGION | GENERAL'],
      ['pluto', 'ENTRETENIMIENTO | PLUTO TV'], ['\\bvix\\b', 'ENTRETENIMIENTO | VIX']
    ];
    var gm = { sports: 'DEPORTES | GENERAL', news: 'NOTICIAS | GENERAL', weather: 'NOTICIAS | GENERAL', business: 'NOTICIAS | GENERAL', legislative: 'NOTICIAS | GENERAL', music: 'MUSICA | GENERAL', movies: 'PELICULAS | CINE', series: 'SERIES | CANALES', kids: 'INFANTIL | GENERAL', animation: 'INFANTIL | GENERAL', family: 'INFANTIL | GENERAL', documentary: 'DOCUMENTALES | GENERAL', science: 'DOCUMENTALES | GENERAL', education: 'DOCUMENTALES | GENERAL', culture: 'DOCUMENTALES | GENERAL', travel: 'DOCUMENTALES | GENERAL', outdoor: 'DOCUMENTALES | GENERAL', religious: 'RELIGION | GENERAL' };
    return {
      strong: compile(strong), other: compile(other), gmap: gm,
      gorder: ['sports', 'news', 'music', 'movies', 'series', 'kids', 'animation', 'family', 'documentary', 'science', 'education', 'culture', 'travel', 'outdoor', 'religious', 'weather', 'business', 'legislative'],
      gen: ['entertainment', 'general', 'comedy', 'lifestyle', 'cooking', 'classic', 'relax', 'auto', 'shop', 'interactive'],
      reSer: /\bs\d{1,2}e\d{1,2}\b|\btemporada\b|\bseason\b|\bepisod|\bcapitulo\b/i,
      reExt: /\.(mp4|mkv|avi|mov|m4v)(\?|$)/i,
      reVod: /(^|[^a-z])vod([^a-z]|$)|pelicula/i
    };
  };

  CG.classify = function (name, grp, url, rules) {
    var n = norm(name), g = norm(grp), i, r;
    if (rules.reSer.test(n)) return { cat: 'SERIES | EPISODIOS', type: 'series' };
    if (rules.reExt.test(url) || rules.reVod.test(g)) return { cat: 'PELICULAS | VOD', type: 'movie' };
    for (i = 0; i < rules.strong.length; i++) { r = rules.strong[i]; if (r.rx.test(n)) return { cat: r.cat, type: 'live' }; }
    var tset = {}, parts = g.split(';');
    for (i = 0; i < parts.length; i++) tset[parts[i].trim()] = true;
    for (i = 0; i < rules.gorder.length; i++) { if (tset[rules.gorder[i]]) return { cat: rules.gmap[rules.gorder[i]], type: 'live' }; }
    var full = n + ' ' + g;
    for (i = 0; i < rules.other.length; i++) { r = rules.other[i]; if (r.rx.test(full)) return { cat: r.cat, type: 'live' }; }
    for (i = 0; i < rules.gen.length; i++) { if (tset[rules.gen[i]]) return { cat: 'ENTRETENIMIENTO | GENERAL', type: 'live' }; }
    return { cat: 'OTROS | VARIOS', type: 'live' };
  };

  CG.secOfCat = function (c) {
    var i = String(c || '').indexOf(' | ');
    return i > 0 ? c.substring(0, i) : (c || '');
  };

  // ------------------------------------------------------------------- M3U
  CG.parseM3U = function (text, rules, out, seen, cmap, hadCache) {
    var reGrp = /group-title="([^"]*)"/i;
    var name = '', grp = '', cur = false, ref = '', ua = '';
    var lines = String(text).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.substring(0, 7) === '#EXTINF') {
        name = 'Sin nombre'; grp = ''; ref = ''; ua = '';
        var ci = line.lastIndexOf(',');
        if (ci >= 0) { var nm = line.substring(ci + 1).trim(); if (nm) name = nm; }
        var m2 = reGrp.exec(line); if (m2) grp = m2[1].trim();
        cur = true;
      } else if (line.substring(0, 11) === '#EXTVLCOPT:') {
        var lo = line.toLowerCase(), eq = line.indexOf('=');
        if (eq >= 0) {
          var val = line.substring(eq + 1).trim();
          if (lo.indexOf('http-referrer') >= 0 || lo.indexOf('http-referer') >= 0) ref = val;
          if (lo.indexOf('http-user-agent') >= 0) ua = val;
        }
      } else if (line !== '' && line.charAt(0) !== '#' && cur) {
        cur = false;
        if (!seen[line]) {
          seen[line] = true;
          var c = CG.classify(name, grp, line, rules);
          var o = { name: name, url: line, cat: c.cat, type: c.type, isnew: (hadCache && !cmap[line]), k: norm(name) + '|' + norm(c.cat) };
          if (ref) o.ref = ref;
          if (ua) o.ua = ua;
          out.push(o);
        }
      }
    }
  };

  // --------------------------------------------------------------- caché v2
  CG.loadCache = function () {
    var v = CG.reg.read('channels_v2', []);
    if (Object.prototype.toString.call(v) !== '[object Array]') return [];
    for (var i = 0; i < v.length; i++) v[i].k = norm(v[i].name) + '|' + norm(v[i].cat);
    return v;
  };
  CG.saveCache = function (list) {
    var o = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i], q = { name: it.name, url: it.url, cat: it.cat, type: it.type };
      if (it.ref) q.ref = it.ref;
      if (it.ua) q.ua = it.ua;
      o.push(q);
    }
    CG.reg.write('channels_v2', o);
  };
  CG.combine = function (merged, cache, seen) {
    var out = merged.slice(0);
    for (var i = 0; i < cache.length; i++) {
      if (!seen[cache[i].url] && out.length < 8000) out.push(cache[i]);
    }
    return out;
  };

  // ------------------------------------------------------------- descarga
  var dlSeq = 0;
  var xhrText = CG.xhrText = function (url, cb) {
    var x = new XMLHttpRequest();
    x.onreadystatechange = function () {
      if (x.readyState === 4) cb((x.status === 200 || x.status === 0) ? (x.responseText || '') : '');
    };
    try { x.open('GET', url, true); x.send(); } catch (e) { cb(''); }
  };
  // descarga una URL (lista M3U) con el cliente HTTP nativo (sin CORS) y devuelve el texto
  CG.downloadText = function (url, cb) {
    if (CG.native.present()) {
      dlSeq++;
      var name = 'dl_' + (dlSeq % 4) + '.m3u';
      CG.native.download(url, name, function (ok) {
        if (!ok) { cb(''); return; }
        CG.xhrText('/files/' + name + '?t=' + Date.now(), cb);
      });
    } else {
      CG.native.fetchText(url, cb);
    }
  };

  CG.startFetch = function () {
    if (S.loading) return;
    S.loading = true;
    S.okL = 0; S.totL = 0;
    CG.refreshStatus();
    var rules = CG.catRules();
    var cache = CG.loadCache();
    var hadCache = cache.length > 0, cmap = {}, i;
    for (i = 0; i < cache.length; i++) cmap[cache[i].url] = true;
    var bi = [], seen0 = {}, bl = CG.builtinList();
    for (i = 0; i < bl.length; i++) {
      var e = bl[i];
      bi.push({ name: e[1], url: e[2], cat: e[0], type: 'live', isnew: (hadCache && !cmap[e[2]]), k: norm(e[1]) + '|' + norm(e[0]) });
      seen0[e[2]] = true;
    }
    CG.setAll(CG.combine(bi, cache, seen0));
    var merged = [], seen2 = {};
    var queue = [], cu = S.custom || [];
    for (i = 0; i < cu.length; i++) queue.push({ u: cu[i], pub: false });
    var step = function (qi, builtinDone) {
      if (qi >= queue.length) {
        if (!builtinDone) {
          for (var j = 0; j < bi.length; j++) { if (!seen2[bi[j].url]) { seen2[bi[j].url] = true; merged.push(bi[j]); } }
          var ps = CG.publicSources();
          for (j = 0; j < ps.length; j++) queue.push({ u: ps[j], pub: true });
          builtinDone = true;
          CG.setAll(CG.combine(merged, cache, seen2));
          if (qi >= queue.length) { finish(); return; }
        } else { finish(); return; }
      }
      var q = queue[qi];
      if (q.pub && merged.length >= 6000) { step(qi + 1, builtinDone); return; }
      CG.downloadText(q.u, function (t) {
        S.totL++; if (t) S.okL++;
        if (t) {
          CG.parseM3U(t, rules, merged, seen2, cmap, hadCache);
          if (q.pub) CG.setAll(CG.combine(merged, cache, seen2));
        }
        setTimeout(function () { step(qi + 1, builtinDone); }, 0);
      });
    };
    var finish = function () {
      var all = CG.combine(merged, cache, seen2);
      CG.saveCache(all);
      CG.setAll(all);
      S.loading = false; S.lastUpdate = CG.nowHM();
      CG.refreshStatus();
      if (CG.onFetchStop) CG.onFetchStop();
    };
    step(0, false);
  };

  // reparte la lista completa en canales / películas / series (onFetched de Roku)
  CG.setAll = function (all) {
    var ch = [], mv = [], sr = [], nc = 0;
    S.all = all;
    for (var i = 0; i < all.length; i++) {
      var it = all[i], sc = CG.secOfCat(it.cat);
      if (it.type === 'live') ch.push(it);
      if (sc === 'PELICULAS') mv.push(it);
      if (sc === 'SERIES') sr.push(it);
      if (it.isnew) nc++;
    }
    S.channels = ch; S.movies = mv; S.series = sr; S.newCount = nc; S.altIdx = null;
    CG.refreshStatus();
    if (S.view === 'home' && CG.updateHome) CG.updateHome();
  };

  // ------------------------------------------------------------ favoritos
  CG.slim = function (it) {
    var q = { name: it.name, url: it.url, cat: it.cat, type: it.type };
    if (it.ref) q.ref = it.ref;
    if (it.ua) q.ua = it.ua;
    return q;
  };
  CG.isFav = function (url) {
    for (var i = 0; i < S.favs.length; i++) if (S.favs[i].url === url) return true;
    return false;
  };
  CG.toggleFav = function (it) {
    if (!it) return;
    var idx = -1;
    for (var i = 0; i < S.favs.length; i++) if (S.favs[i].url === it.url) idx = i;
    if (idx >= 0) S.favs.splice(idx, 1);
    else if (S.favs.length < 80) S.favs.push(CG.slim(it));
    CG.reg.write('fav', S.favs);
    if (CG.updateSel) CG.updateSel();
  };
  CG.addHistory = function (it) {
    var h = [CG.slim(it)];
    for (var i = 0; i < S.hist.length; i++) if (S.hist[i].url !== it.url && h.length < 25) h.push(S.hist[i]);
    S.hist = h;
    CG.reg.write('hist', S.hist);
  };

  // -------------------------------------------------------------- buscador
  // Normaliza acentos, exige todas las palabras (parciales), ordena por relevancia y elimina duplicados.
  CG.searchItems = function (q) {
    var toks = [], parts = norm(q).split(' '), i;
    for (i = 0; i < parts.length; i++) { var tw = parts[i].trim(); if (tw) toks.push(tw); }
    var out = [];
    if (!toks.length) return out;
    var s3 = [], s2 = [], s1 = [], seen = {};
    for (i = 0; i < S.all.length; i++) {
      var it = S.all[i];
      var k = it.k || (norm(it.name) + '|' + norm(it.cat));
      var ok = true;
      for (var j = 0; j < toks.length; j++) if (k.indexOf(toks[j]) < 0) { ok = false; break; }
      if (!ok) continue;
      var bar = k.indexOf('|');
      var nm = k.substring(0, bar);
      var key = nm + it.type;
      if (seen[key]) continue;
      seen[key] = true;
      if (nm.substring(0, toks[0].length) === toks[0]) s3.push(it);
      else if (nm.indexOf(' ' + toks[0]) >= 0) s2.push(it);
      else s1.push(it);
    }
    return out.concat(s3, s2, s1);
  };

  // ---------------------------------------------------------------- reloj
  CG.tzOff = [0, -3, -4, -5, -6, -7, -8, 0, 1, 2, 3];
  CG.tzNames = ['Automática (dispositivo)', 'UTC-3 Argentina', 'UTC-4 Puerto Rico', 'UTC-5 Colombia / Perú', 'UTC-6 México', 'UTC-7 EE.UU. Montaña', 'UTC-8 EE.UU. Pacífico', 'UTC Londres', 'UTC+1 España invierno', 'UTC+2 España verano', 'UTC+3 Moscú / Turquía'];
  CG.readClk = function () {
    var c = { tz: 0, h12: 0 }, v = CG.reg.read('clk', null);
    if (v && typeof v === 'object') { c.tz = CG.toInt(v.tz, 0); c.h12 = CG.toInt(v.h12, 0); }
    if (c.tz < 0 || c.tz > 10) c.tz = 0;
    if (c.h12 < 0 || c.h12 > 1) c.h12 = 0;
    return c;
  };
  CG.clockText = function (withSec) {
    var d = new Date(), h, mi, se;
    if (S.clk.tz === 0) { h = d.getHours(); mi = d.getMinutes(); se = d.getSeconds(); }
    else { var x = new Date(d.getTime() + CG.tzOff[S.clk.tz] * 3600000); h = x.getUTCHours(); mi = x.getUTCMinutes(); se = x.getUTCSeconds(); }
    var ap = '', t;
    if (S.clk.h12 === 1) { ap = (h >= 12) ? ' PM' : ' AM'; h = h % 12; if (h === 0) h = 12; t = String(h); }
    else t = CG.pad2(h);
    t += ':' + CG.pad2(mi);
    if (withSec) t += ':' + CG.pad2(se);
    return t + ap;
  };
  CG.nowHM = function () { return CG.clockText(false); };
})();
