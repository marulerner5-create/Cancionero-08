'use strict';
const assert = require('assert');
const { Buscador } = require('../src/main/buscar');
const TXT = "[Intro]\nEm C Em C\n\n[Verse 1]\nEm   C   D   G\nMy tea's gone cold the way you know and I am just there for the day\nEm   C   D   G\nThe morning rain is on my window and I can't see at all for you\nEm   C   D   G\nAnd even if I could it would be gray but you are in my wall\n";
const pad = '<!-- ' + 'x'.repeat(600) + ' -->';
const page = (t, b) => `<html><head><title>${t}</title></head><body>${b}${pad}</body></html>`;
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const ug = c => page('THANK YOU CHORDS by Dido', `<div class="js-store" data-content="${esc(JSON.stringify({ store: { page: { data: { tab_view: { wiki_tab: { content: c } } } } } }))}"></div>`);
const results = [[1, 'Chords', 4.9, 87], [57890, 'Chords', 4.85, 2227], [5, 'Tabs', 4.9, 3000], [1752745, 'Chords', 4.85, 382], [9, 'Ukulele Chords', 5, 9000]].map(([i, t, r, v]) => ({ tab_url: 'https://tabs.ultimate-guitar.com/tab/dido/thank-you-chords-' + i, type: t, rating: r, votes: v }));
const SB = page('BPM and key for Thank You by Dido', '<p>Thank You is a neutral song by Dido with a tempo of 80 BPM. It has with a G\u266f/A\u266d key and a minor mode.</p>');
const web = {
  'acordesweb.com/cancion/dido/thank-you': page('Thank You - Dido: Acordes', '<pre>' + TXT + '</pre>'),
  'ultimate-guitar.com/search.php': page('s', `<div class="js-store" data-content="${esc(JSON.stringify({ store: { page: { data: { results } } } }))}"></div>`),
  'tabs.ultimate-guitar.com/tab/dido': ug(TXT.replace(/Em/g, '[ch]Em[/ch]')),
  'bing.com': page('b', '<li class="b_algo"><a href="https://songbpm.com/@dido/thank-you">x</a></li><li class="b_algo"><a href="https://songbpm.com/@dido/thank-you---deep-dish-vocal">y</a></li><li class="b_algo"><a href="https://songbpm.com/@dido/thank-you-248846a7">z</a></li>'),
  'songbpm.com/@dido/thank-you---deep': SB.replace('80', '130'),
  'songbpm.com': SB,
};
const logs = [];
const b = new Buscador({
  log: m => logs.push(m),
  httpGet: async (u, self) => {
    if (u.includes('cifraclub')) { self.lastCode = 403; return null; }
    if (u.includes('lacuerda')) { self.lastCode = 404; return ''; }
    const k = Object.keys(web).find(k => u.includes(k)); self.lastCode = k ? 200 : 404; return k ? web[k] : '';
  },
  browserGet: async u => u.endsWith('imprimir.html') ? page('Thank you - Dido - Cifra Club', '<pre>' + TXT.replace(/Em C/g, '<b>Em</b> <b>C</b>') + '</pre>') : null,
});
(async () => {
  const it = await b.buscarCancion('Thank you', 'Dido', 'G#m');
  assert.deepStrictEqual(it.sources.map(s => s.site), ['Cifra Club', 'AcordesWeb', 'Ultimate Guitar 1', 'Ultimate Guitar 2', 'Ultimate Guitar 3']);
  assert(it.sources[2].url.endsWith('57890'), 'UG ordenadas por puntaje');
  assert.strictEqual(it.bpm, '80'); assert.strictEqual(it.origKey, 'G#m');
  assert(it.notes.includes('La Cuerda omitida (canción en inglés)'));
  const mk = () => new Buscador({ log() {}, httpGet: async (u, self) => { if (u.includes('cifraclub')) { self.lastCode = 403; return null; } if (u.includes('lacuerda')) { self.lastCode = 404; return ''; } const k = Object.keys(web).find(k => u.includes(k)); self.lastCode = k ? 200 : 404; return k ? web[k] : ''; }, browserGet: async () => null });
  const typo = await mk().buscarCancion('Thank you', 'Didoo', 'orig');
  assert(typo.sources.length >= 3 && typo.artist === 'dido', 'artista mal escrito (Didoo) se corrige');
  const sinArtista = await mk().buscarCancion('Thank you', '', 'orig');
  assert(sinArtista.sources.length >= 3 && sinArtista.artist === 'dido', 'busca aunque falte el artista');
  const sinTitulo = await mk().buscarCancion('', 'Dido', 'orig');
  assert(sinTitulo.sources.length >= 3 && /thank you/i.test(sinTitulo.title), 'busca aunque falte la canción');
  await assert.rejects(() => mk().buscarCancion('', '', 'orig'), /al menos/);
  const B = require('../src/main/buscar');
  assert.strictEqual(B.norm("I'm Like a Bird"), B.norm('Im like a bird')); assert.strictEqual(B.norm('I’m like a bird'), 'im like a bird'); assert.strictEqual(B.slug("Don't Stop", '-'), 'dont-stop');
  assert(B.simR('Britny Spears', 'Britney Spears') > 0.9, 'similitud para faltas de ortografía');
  const sinUg = await new Buscador({ log() {}, httpGet: async (u, s) => { s.lastCode = 404; return ''; } }).buscarCancion('X', 'Y', 'orig', { sources: { ug: false } });
  assert.strictEqual(sinUg.sources.length, 0);
  console.log('buscar.test.js: OK (fuentes, puntaje, BPM, tono, idioma)');
})().catch(e => { console.error(e); process.exit(1); });
