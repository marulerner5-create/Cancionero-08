'use strict';
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const E = require('../src/renderer/engine.js');
const { Store } = require('../src/main/store');
const { exportar } = require('../src/main/exporters');
const B = require('../src/main/buscar');
const fx = require('./fixtures.json');
const mk = a => a.map(x => ({ text: x.text, name: x.name }));
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// ---- motor
let r = E.core(mk(fx.dido), 'G#m', '');
ok(r.text.startsWith('Forma: Intro - A - Intro (instrumental) - A - B'), 'forma Dido');
ok(/Se queda en B hasta el final/.test(r.text), 'nota Dido');
ok(r.key === 'G#m' && r.capo === 4, 'tono real y capo 4 detectado');
ok(Array.isArray(r.letra) && r.letra.map(x => x.l).join('') === 'AABBBB', 'letra completa, en el orden de la canción (A A B B B B)');
ok(E.capoVersion({ title: 'T', artist: 'A', key: r.key, text: r.text }, 4).key === 'Em (capo 4)', 'versión con capo: formas en Em');
ok(!/[A-G]b/.test(E.core(mk(fx.dido), 'G#m', '').text.split('\n').filter(l => l.includes('|')).join(' ')), 'tonalidad con sostenidos: sin bemoles');
const flat = E.core(mk(fx.dido), 'Ebm', '').text.split('\n').filter(l => l.includes('|')).join(' ');
ok(!/#/.test(flat) && /b/.test(flat), 'tonalidad con bemoles (Ebm): sin sostenidos');
ok(E.kn(E.pkey('Eb')) === 'Eb' && E.kn(E.pkey('D#m')) === 'D#m' && E.kn(E.pkey('Ebm')) === 'Ebm', 'nombres de tono respetan bemoles/sostenidos');
const two = [{ name: 'A', text: '[Verse]\nAm F C G\nx\n\n[Chorus]\nF G Am Em\nx\n\n[Verse]\nAm F C G\nx\n\n[Chorus]\nDm Bb C F\nx\n' }, { name: 'B', text: '[Verse]\nAm F C G\nx\n\n[Chorus]\nF G Am Em\nx\n\n[Verse]\nAm F C G\nx\n\n[Chorus]\nDm Bb C F\nx\n' }];
const tw = E.core(two, 'orig', '').text;
ok(/^B\b/m.test(tw) && /^B´/m.test(tw) && !/^G\b/m.test(tw), 'dos estribillos distintos: B y B´ (nunca otra letra)');
r = E.core(mk(fx.flowers), 'Dm', '');
ok(/Loop \(toda la canción\)/.test(r.text) && /\|\|: Dm \| Gm \| F \| A :\|\|/.test(r.text), 'loop Flowers');
ok(E.core(mk(fx.dido), 'orig', '').key === 'G#m', 'orig = tono real con capo');
ok(E.sheetHtml(E.model({ title: 'T', artist: 'A', key: 'C', text: 'Forma: A\n\nA\n|| C ||', letra: { A: 'hola' } }), { mode: 'letra' }).includes('hola'), 'modo letra');
const types = t => E.parseSrc(t).secs.map(x => x.type).join(',');
ok(types('[Introdução]\nC G\nx\n\n[Primera Parte]\nC G\nx\n\n[Pré-Refrão]\nF G\nx\n\n[Estribillo]\nC F\nx\n\n[Coda]\nC\nx\n') === 'Intro,Estrofa,Pre-coro,Coro,Final', 'encabezados en español y portugués');
ok(types('[Intro]\nC G\n\n[Cosa rara]\nF G\nx\n\n[Verso 1]\nC F\nx\n') === 'Intro,?,Estrofa', 'un [Título] desconocido abre una parte nueva');
// ---- buscar
ok(JSON.stringify(B.parseLista('How deep is your love - Bee Gees- orig - orig')) === JSON.stringify({ title: 'How deep is your love', artist: 'Bee Gees', tone: 'orig' }), 'parseLista');
ok(B.langOf('the you and my your we with for but on this all be are was when know just there what like the you and') === 'en', 'idioma');
// ---- store
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'canc-'));
const st = new Store(path.join(tmp, 'u'), tmp);
ok(st.settings().tema === 'claro', 'ajustes por defecto');
st.setSettings({ banco: path.join(tmp, 'MiBanco') });
const { song } = E.itemToSong({ title: 'Thank You', artist: 'Dido', tone: 'G#m', bpm: '80', sources: fx.dido.map(x => ({ site: x.name, text: x.text })) });
song.tags = ['en vivo']; song.favorito = true;
st.saveSong(E.canOf(song));
ok(st.listSongs().length === 1 && st.listSongs()[0].favorito === true, 'guardar y leer .can');
st.saveList({ formato: 'cli', version: 1, nombre: 'Sábado', items: [{ id: song.id, title: song.title, artist: song.artist }] });
ok(st.listLists()[0].items.length === 1, 'guardar lista .cli');
ok(fs.existsSync(path.join(tmp, 'MiBanco', 'canciones')), 'ruta de guardado modificable');
// ---- exportar
(async () => {
  const dir = path.join(tmp, 'exp');
  const files = await exportar({ songs: [song], htmlFor: s => E.exportHtml(s, { cols: 2 }), formats: ['pdf', 'txt', 'cho', 'can', 'cli'], dir, groupName: 'Sábado', list: st.listLists()[0], renderPdf: async (html, p) => fs.writeFileSync(p, html), texts: { txt: E.songToTxt, cho: E.songToChordPro, can: E.canOf } });
  ok(files.length === 5 && files.every(f => fs.existsSync(f)), 'exporta 5 archivos');
  ok(fs.readFileSync(path.join(dir, 'Sábado.pdf'), 'utf8').includes('column-count:2'), 'columnas en el PDF');
  console.log(`main.test.js: ${n} comprobaciones OK`);
})().catch(e => { console.error(e); process.exit(1); });

// ---- zip y backup del proyecto completo
(async () => {
  const { writeZip, readZip } = require('../src/main/zip');
  const { hacerBackup, restaurarBackup } = require('../src/main/backup');
  const z = readZip(writeZip([{ name: 'a/ñ.txt', data: 'hola '.repeat(100) }, { name: 'b.mp3', data: Buffer.from([1, 2, 3, 4]) }]));
  assert.strictEqual(z[0].name, 'a/ñ.txt'); assert.strictEqual(z[0].data.toString(), 'hola '.repeat(100)); assert.deepStrictEqual([...z[1].data], [1, 2, 3, 4]);
  const t2 = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-')), A = new Store(path.join(t2, 'u1'), path.join(t2, 'd1'));
  const audio = path.join(t2, 'pista.mp3'); fs.writeFileSync(audio, Buffer.alloc(5000, 7));
  A.saveSong({ formato: 'can', id: 's1', title: 'Uno', artist: 'X', key: 'C', text: 'Forma: A\n\nA\n|| C ||', letra: {}, tags: ['a'], favorito: true, audio: { original: audio } });
  A.saveSong({ formato: 'can', id: 's2', title: 'Dos', artist: 'Y', key: 'D', text: '', letra: {}, tags: [] });
  A.saveList({ formato: 'cli', version: 1, nombre: 'Lista 1', items: [{ id: 's1' }] });
  const bk = hacerBackup(A, { audios: true });
  assert(bk.canciones === 2 && bk.listas === 1 && bk.audios === 1, 'backup cuenta');
  const B = new Store(path.join(t2, 'u2'), path.join(t2, 'd2'));
  const r = restaurarBackup(B, bk.buffer);
  assert(r.canciones === 2 && r.listas === 1 && r.audios === 1, 'restaura todo');
  const s1 = B.listSongs().find(s => s.id === 's1');
  assert(s1.favorito && fs.existsSync(s1.audio.original) && fs.statSync(s1.audio.original).size === 5000, 'audio restaurado y enlazado');
  assert(restaurarBackup(B, bk.buffer, { sobrescribir: false }).omitidas === 3, 'sin sobrescribir omite lo existente');
  console.log('backup: zip + proyecto completo OK');
})().catch(e => { console.error(e); process.exit(1); });
