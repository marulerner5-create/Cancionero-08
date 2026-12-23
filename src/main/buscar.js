'use strict';
/* Busca cifrados en varias páginas y devuelve las fuentes en crudo. El armado lo hace renderer/engine.js */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const ENGINE_BAD = /(bing|microsoft|duckduckgo|yahoo|brave|google|gstatic|w3|msn)\.(com|net|org)/i;
const BLOCK = /<title>\s*Just a moment|cf-browser-verification|Attention Required! \| Cloudflare|Enable JavaScript and cookies to continue/i;
const ES = new Set('el la los las de que y en un una por con para mi tu te se lo es al del como pero yo ya sin muy mas'.split(' '));
const EN = new Set('the and you i to of in it that is my your we with for but on this all be are was when know just there what like'.split(' '));

const norm = s => String(s).normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/['\u2019\u2018\u00B4`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const lev = (a, b) => { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; };
const simR = (a, b) => { a = norm(a); b = norm(b); const m = Math.max(a.length, b.length); return m ? 1 - lev(a, b) / m : 1; };
const fuzzyHas = (t, w) => { if (t.includes(w)) return true; const tol = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0; return tol > 0 && t.split(' ').some(x => Math.abs(x.length - w.length) <= tol && lev(x, w) <= tol); };
const slugName = x => x.replace(/-/g, ' ');
const slug = (s, sep) => norm(s).replace(/ /g, sep);
const unescapeHtml = s => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
  const t = e.toLowerCase();
  if (t === 'amp') return '&'; if (t === 'lt') return '<'; if (t === 'gt') return '>'; if (t === 'quot') return '"'; if (t === 'apos') return "'"; if (t === 'nbsp') return ' ';
  const n = t[1] === 'x' ? parseInt(t.slice(2), 16) : parseInt(t.slice(1), 10);
  return Number.isFinite(n) ? String.fromCodePoint(n) : m;
});
const longest = s => (norm(s).split(' ').sort((a, b) => b.length - a.length)[0]) || '';

function parseLista(line) {
  let l = String(line).replace(/[–—]/g, '-').trim().replace(/^\d+\s*[\).]\s+/, '');
  if (!l || l.startsWith('#')) return null;
  let parts = l.split(/\s+-\s*|\s*-\s+/).map(p => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  let tone = 'orig', first = true;
  while (parts.length > 2 && /^(orig|[A-Ga-g][#b]?m?)$/i.test(parts[parts.length - 1])) {
    if (first) { tone = parts[parts.length - 1]; first = false; }
    parts = parts.slice(0, -1);
  }
  return { title: parts.slice(0, -1).join(' - '), artist: parts[parts.length - 1], tone };
}

function extract(h) {
  let best = '';
  for (const rx of [/<pre[^>]*>([\s\S]*?)<\/pre>/gi, /<code[^>]*>([\s\S]*?)<\/code>/gi]) {
    for (const m of h.matchAll(rx)) if (m[1].length > best.length) best = m[1];
    if (best.length > 150) break;
  }
  if (/cifraclub/i.test(h)) { const all = [...h.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/gi)].map(m => m[1]); if (all.length > 1) best = all.join('\n'); }
  if (best.length <= 150) return null;
  const x = unescapeHtml(best.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));
  const nc = (x.match(/^\s*(?:[A-G][#b]?[A-Za-z0-9#+()/\-]*\s*)+$/gm) || []).length;
  const nt = (x.match(/^\s*[eEBGDAa]\|[-0-9hpbrx/\\~()|\s]+/gm) || []).length;
  return nc < 3 || nt > nc ? null : x;
}
function walk(o, acc) {
  if (Array.isArray(o)) o.forEach(v => walk(v, acc));
  else if (o && typeof o === 'object') { if ('tab_url' in o) acc.push(o); Object.values(o).forEach(v => walk(v, acc)); }
}
function ugText(h) {
  const m = h.replace(/\\\//g, '/').match(/class="js-store"\s+data-content="([^"]+)"/);
  if (m) {
    try { return JSON.parse(unescapeHtml(m[1])).store.page.data.tab_view.wiki_tab.content.replace(/\[\/?(ch|tab)\]/g, ''); } catch (e) { /* sigue */ }
  }
  return extract(h);
}
function okTitle(h, title, artist) {
  const m = h.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return false;
  const t = norm(unescapeHtml(m[1])), w = norm(title).split(' ').filter(Boolean), aw = longest(artist);
  const hit = w.filter(x => fuzzyHas(t, x)).length;
  return hit >= Math.ceil(w.length * 0.75) && (!aw || fuzzyHas(t, aw));
}
function langOf(text) {
  if (!text) return '?';
  const w = text.toLowerCase().match(/[a-z']+/g) || [];
  let ce = 0, cn = 0; w.forEach(x => { if (ES.has(x)) ce++; if (EN.has(x)) cn++; });
  if (cn > ce * 1.5 && cn >= 8) return 'en';
  if (ce > cn * 1.5 && ce >= 8) return 'es';
  return '?';
}
function extractUrls(h0) {
  const h = unescapeHtml(h0).replace(/\\\//g, '/'), o = [];
  for (const m of h.matchAll(/[?&]u=a1([A-Za-z0-9_\-]+)/g)) {
    try { const u = Buffer.from(m[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'); if (u.startsWith('http')) o.push(u); } catch (e) { /* ignora */ }
  }
  for (const m of h.matchAll(/uddg=([^&"\s]+)/g)) o.push(decodeURIComponent(m[1]));
  for (const m of h.matchAll(/\/RU=([^/"\s]+)\/R[KV]/g)) o.push(decodeURIComponent(m[1]));
  for (const m of h.matchAll(/href="(https?:\/\/[^"]+)"/g)) o.push(m[1]);
  return [...new Set(o)].filter(u => u.startsWith('http') && !ENGINE_BAD.test(u));
}

const SITES = {
  cifraclub: { n: 'Cifra Club', d: 'cifraclub.com', g: (t, a) => [`https://www.cifraclub.com/${slug(a, '-')}/${slug(t, '-')}/`, `https://www.cifraclub.com/${slug(a, '-')}/${slug(t, '-')}/imprimir.html`] },
  acordesweb: { n: 'AcordesWeb', d: 'acordesweb.com', g: (t, a) => [`https://acordesweb.com/cancion/${slug(a, '-')}/${slug(t, '-')}`] },
  lacuerda: { n: 'La Cuerda', d: 'lacuerda.net', g: (t, a) => [`https://acordes.lacuerda.net/${slug(a, '_')}/${slug(t, '_')}.shtml`] },
};

// Sitios que se suman solo con "Buscar en más sitios"
const EXTRA = [['E-Chords', 'e-chords.com'], ['TusAcordes', 'tusacordes.com'], ['Letras y Acordes', 'letrasyacordes.net'], ['LosAcordes', 'losacordes.com']].map(([n, d]) => ({ n, d, g: () => [] }));

class Buscador {
  constructor({ prog = () => {}, log = () => {}, browserGet = null, httpGet = null } = {}) {
    this.prog = prog; this.log = log; this.browserGet = browserGet; this._http = httpGet;
    this.lastCode = 0; this.cifraOk = false; this.cifraBlocked = false; this.usedBrowser = false;
  }
  async httpGet(url) {
    if (this._http) return this._http(url, this);
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 25000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-AR,es;q=0.9,en;q=0.8', Accept: 'text/html,application/xhtml+xml' }, signal: ctl.signal });
      clearTimeout(to); this.lastCode = r.status;
      if (r.status === 404) { this.log('    no existe (404): ' + url); return ''; }
      if (!r.ok) { this.log(`    conexión directa falló (${r.status}): ${url}`); return null; }
      const b = Buffer.from(await r.arrayBuffer());
      let t = b.toString('utf8'); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(b);
      return t;
    } catch (e) { this.lastCode = 0; this.log(`    conexión directa falló (${e.name}): ${url}`); return null; }
  }
  async getBrowser(url) {
    if (!this.browserGet) return null;
    this.usedBrowser = true;
    try { const t = await this.browserGet(url); if (t && t.length > 300) return t; } catch (e) { this.log('    el navegador integrado falló: ' + e.message); }
    this.log('    el navegador integrado no devolvió nada: ' + url);
    return null;
  }
  async getPage(url) {
    this.usedBrowser = false;
    const h = await this.httpGet(url);
    if (h === '') return null;
    if (h && h.length >= 500 && !BLOCK.test(h)) return h;
    return this.getBrowser(url);
  }
  async search(q) {
    const e = encodeURIComponent(q);
    const engines = [['Bing', `https://www.bing.com/search?q=${e}&setlang=es`], ['Yahoo', `https://search.yahoo.com/search?p=${e}`], ['Brave', `https://search.brave.com/search?q=${e}`], ['DuckDuckGo', `https://html.duckduckgo.com/html/?q=${e}`]];
    let out = [], used = '';
    for (const [n, u] of engines) { const h = await this.httpGet(u); if (h) out = extractUrls(h); if (out.length) { used = n; break; } }
    if (!out.length) for (const [n, u] of [engines[0], engines[2]]) { const h = await this.getBrowser(u); if (h) out = extractUrls(h); if (out.length) { used = n + ' (navegador)'; break; } }
    this.log(`    búsqueda web "${q}": ${out.length} resultados ${used}`);
    return out;
  }
  async tryUrl(site, url, t, a) {
    if (/[/-](tablatura|tabs?|bass|ukulele|drums)([-/.]|$)/.test(url)) { this.log('    salto (es tablatura/otro instrumento): ' + url); return null; }
    const h = await this.getPage(url); let x = null;
    if (h && !okTitle(h, t, a)) { const m = h.match(/<title[^>]*>([\s\S]*?)<\/title>/i); this.log('    título no coincide: ' + (m ? m[1].trim() : '')); }
    if (h && okTitle(h, t, a)) x = extract(h);
    if (!x && h && !this.usedBrowser) { const h2 = await this.getBrowser(url); if (h2 && okTitle(h2, t, a)) x = extract(h2); }
    if (x) { this.log(`    OK  ${site.n}: ${url}`); return { site: site.n, url, text: x }; }
    this.log('    sin cifrado utilizable: ' + url);
    return null;
  }
  async getSrc(site, t, a) {
    if (site.n === 'Cifra Club' && this.cifraBlocked) return null;
    const tried = [];
    for (const u of site.g(t, a)) {
      tried.push(u); const r = await this.tryUrl(site, u, t, a);
      if (r) { if (site.n === 'Cifra Club') this.cifraOk = true; return r; }
    }
    if (site.n === 'Cifra Club' && this.lastCode === 403 && !this.cifraOk) { this.cifraBlocked = true; this.log('    Cifra Club no deja entrar: la salto en las próximas canciones'); return null; }
    for (const u of await this.search(`site:${site.d} ${t} ${a}`)) {
      if (u.includes(site.d) && !tried.includes(u)) { tried.push(u); const r = await this.tryUrl(site, u, t, a); if (r) return r; }
      if (tried.length >= 3) break;
    }
    return null;
  }
  async ugCandidates(q) {
    const page = await this.getPage('https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(q));
    if (!page) { this.log('    Ultimate Guitar: no pude abrir la búsqueda'); return null; }
    const cand = [], mk = (url, art, song, o) => ({ url, art, song, songName: (o && o.song_name) || slugName(song).replace(/ chords?$/i, ''), artistName: (o && o.artist_name) || slugName(art), score: 0, rating: '?', votes: '?' });
    const m = page.replace(/\\\//g, '/').match(/class="js-store"\s+data-content="([^"]+)"/);
    if (m) {
      try {
        const acc = []; walk(JSON.parse(unescapeHtml(m[1])), acc);
        for (const o of acc) {
          const mm = String(o.tab_url || '').match(/tabs\.ultimate-guitar\.com\/tab\/([a-z0-9\-_]+)\/([a-z0-9\-_]+)-chords-\d+/);
          if (!mm || o.type !== 'Chords') continue;
          const c = mk(o.tab_url, mm[1], mm[2], o); c.score = (Number(o.rating) || 0) * Math.log10((Number(o.votes) || 0) + 10); c.rating = o.rating; c.votes = o.votes; cand.push(c);
        }
      } catch (e) { /* sigue */ }
    }
    if (cand.length) this.log(`    UG: ${cand.length} versiones de acordes con puntaje`);
    else {
      for (const mm of unescapeHtml(page.replace(/\\\//g, '/')).matchAll(/https:\/\/tabs\.ultimate-guitar\.com\/tab\/([a-z0-9\-_]+)\/([a-z0-9\-_]+)-chords-(\d+)/g)) cand.push(mk(mm[0], mm[1], mm[2]));
      this.log('    UG: sin puntajes, uso el orden de la página');
    }
    return cand.filter(c => !/ukulele|bass|solo|piano|power|drum/.test(c.song));
  }
  // elige la canción real aunque el nombre esté mal escrito o falte un dato
  pickCanon(cands, t, a) {
    const sc = cands.map(c => {
      const st = t ? Math.max(simR(t, c.songName), norm(c.songName).startsWith(norm(t)) ? 0.9 : 0) : 1, sa = a ? Math.max(simR(a, c.artistName), norm(c.artistName).includes(norm(a)) ? 0.9 : 0) : 1;
      return { c, ok: st >= 0.6 && sa >= 0.6, v: st + sa + c.score / 100 };
    }).filter(x => x.ok).sort((x, y) => y.v - x.v);
    return sc.length ? sc[0].c : null;
  }
  async ugSources(cands, canon) {
    const res = [], seen = new Set();
    for (const c of cands.filter(c => c.art === canon.art && simR(slugName(c.song), slugName(canon.song)) >= 0.8).sort((x, y) => y.score - x.score)) {
      if (seen.has(c.url)) continue; seen.add(c.url);
      const h = await this.getPage(c.url), x = h ? ugText(h) : null;
      if (x && x.length > 150) { res.push({ site: `Ultimate Guitar ${res.length + 1}`, url: c.url, text: x }); this.log(`    OK  Ultimate Guitar (puntaje ${c.rating}, votos ${c.votes}): ${c.url}`); }
      else this.log('    sin cifrado utilizable: ' + c.url);
      if (res.length >= 3) break;
    }
    if (!res.length) this.log('    Ultimate Guitar: sin resultados utilizables');
    return res;
  }
  async getBpm(t, a) {
    const vals = [], keys = [], aw = longest(a);
    for (const u of await this.search(`songbpm ${t} ${a}`)) {
      if (!/songbpm\.com\/@|tunebat\.com|getsongbpm\.com|musicnotes\.com/.test(u)) continue;
      if (/[-/@](remix|live|edit|dub|acoustic|instrumental|karaoke|cover|version|mix)([-/]|$)/.test(u)) continue;
      if (!norm(u.replace(/[-_/@.]/g, ' ')).includes(aw)) continue;
      const h = await this.getPage(u);
      if (!h || !okTitle(h, t, a)) continue;
      const x = h.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ');
      let m = x.match(/tempo of (\d{2,3}) BPM/i) || x.match(/(\d{2,3})\s*BPM/i) || x.match(/BPM[^0-9]{0,30}(\d{2,3})/i);
      if (m && +m[1] >= 40 && +m[1] <= 220) { vals.push(+m[1]); this.log(`    BPM ${m[1]} <- ${u}`); }
      m = x.match(/with an? ([A-G][#b\u266F\u266D]?)(?:\/[A-G][#b\u266F\u266D]?)? key and an? (major|minor) mode/i);
      if (m) { const k = m[1].replace('\u266F', '#').replace('\u266D', 'b') + (m[2].toLowerCase() === 'minor' ? 'm' : ''); keys.push(k); this.log(`    Tono ${k} <- ${u}`); }
      if (vals.length >= 3) break;
    }
    let bpm = null;
    for (const v of vals) if (vals.filter(w => Math.abs(w - v) <= 2).length >= 2) { bpm = v; break; }
    if (bpm === null && vals.length === 1) bpm = vals[0];
    let key = '';
    if (keys.length) { const top = [...new Set(keys)].sort((x, y) => keys.filter(k => k === y).length - keys.filter(k => k === x).length)[0]; if (keys.filter(k => k === top).length >= 2 || keys.length === 1) key = top; }
    return { bpm, vals, key, keys };
  }
  async buscarCancion(t, a, tone, opts = {}) {
    t = String(t || '').trim(); a = String(a || '').trim();
    if (!t && !a) throw new Error('Escribí al menos la canción o el artista');
    const on = Object.assign({ cifraclub: true, acordesweb: true, ug: true, lacuerda: true }, opts.sources || {});
    this.log(''); this.log(`== ${t || '(canción sin indicar)'} - ${a || '(artista sin indicar)'}`);
    const src = [], notes = [];
    const cands = await this.ugCandidates(`${t} ${a}`.trim());
    let canon = null;
    this.prog(10);
    if (cands && cands.length) {
      canon = this.pickCanon(cands, t, a);
      if (canon) {
        if (norm(canon.songName) !== norm(t) || norm(canon.artistName) !== norm(a)) { this.log(`  Corregí o completé: "${t}" / "${a}"  ->  "${canon.songName}" / "${canon.artistName}"`); notes.push(`Nombre corregido: ${canon.songName} - ${canon.artistName}`); }
        t = canon.songName; a = canon.artistName;
      }
    }
    if (!t || !a) { this.log('  No pude identificar la canción. Probá escribiendo también el otro dato.'); return { title: t, artist: a, tone, bpm: '', origKey: '', sources: [], notes: ['No se pudo identificar la canción'] }; }
    for (const k of ['cifraclub', 'acordesweb']) {
      if (!on[k]) continue;
      const r = await this.getSrc(SITES[k], t, a);
      if (r) { src.push(r); notes.push(`OK ${r.site}: ${r.url}`); } else notes.push('No encontrado: ' + SITES[k].n);
    }
    this.prog(40);
    if (on.ug) {
      const ugs = canon ? await this.ugSources(cands, canon) : [];
      ugs.forEach(r => { src.push(r); notes.push(`OK ${r.site}: ${r.url}`); });
      if (!ugs.length) notes.push('No encontrado: Ultimate Guitar');
    }
    this.prog(65);
    if (on.lacuerda) {
      const lang = opts.lang === 'es' ? 'es' : opts.lang === 'en' ? 'en' : langOf(src.map(x => x.text).join('\n'));
      if (lang === 'en') { this.log('  La Cuerda omitida: la canción es en inglés'); notes.push('La Cuerda omitida (canción en inglés)'); }
      else { const r = await this.getSrc(SITES.lacuerda, t, a); if (r) { src.push(r); notes.push(`OK ${r.site}: ${r.url}`); } else notes.push('No encontrado: La Cuerda'); }
    }
    this.prog(75);
    if (opts.otros) {
      this.log('  Busco en más sitios…');
      for (const s of EXTRA) {
        const r = await this.getSrc(s, t, a);
        if (r) { src.push(r); notes.push(`OK ${r.site}: ${r.url}`); } else notes.push('No encontrado: ' + s.n);
      }
    }
    this.log(`  Fuentes encontradas: ${src.length}`);
    this.prog(85);
    const { bpm, vals, key, keys } = await this.getBpm(t, a);
    this.prog(100);
    if (bpm) this.log('  BPM: ' + bpm); else { this.log('  BPM: ?'); notes.push(vals.length ? 'BPM sin confirmar: ' + vals.join(', ') : 'BPM no encontrado'); }
    if (key) { notes.push('Tono original (songbpm): ' + key); this.log('  Tono original: ' + key); } else if (keys.length) notes.push('Tono original sin confirmar: ' + keys.join(', '));
    return { title: t, artist: a, tone, bpm: bpm ? String(bpm) : '', origKey: key, sources: src, notes };
  }
}
module.exports = { Buscador, simR, parseLista, extract, ugText, okTitle, langOf, extractUrls, norm, slug, SITES };
