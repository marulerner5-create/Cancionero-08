'use strict';
/* Backup del proyecto completo (canciones, listas, ajustes y, si se quiere, los audios) en un solo .zip, y su restauración. */
const fs = require('fs');
const path = require('path');
const { writeZip, readZip } = require('./zip');
const { safe } = require('./store');

function hacerBackup(store, { audios = false } = {}) {
  const entries = [], songs = store.listSongs(), lists = store.listLists(), s = store.settings();
  let nAud = 0;
  for (const song of songs) {
    const c = JSON.parse(JSON.stringify(song));
    if (audios && c.audio) for (const k of Object.keys(c.audio)) {
      const p = c.audio[k];
      if (p && fs.existsSync(p) && fs.statSync(p).isFile()) { const n = `audios/${song.id}-${k}-${safe(path.basename(p))}`; entries.push({ name: n, data: fs.readFileSync(p) }); c.audio[k] = '@' + n; nAud++; }
    }
    entries.push({ name: `canciones/${safe(song.id)}.can`, data: JSON.stringify(c, null, 2) });
  }
  lists.forEach(l => entries.push({ name: `listas/${safe(l.nombre)}.cli`, data: JSON.stringify(l, null, 2) }));
  entries.push({ name: 'ajustes.json', data: JSON.stringify({ tema: s.tema, fuente: s.fuente, tamano: s.tamano, columnas: s.columnas }, null, 2) });
  entries.unshift({ name: 'manifiesto.json', data: JSON.stringify({ formato: 'cancionero-backup', version: 1, fecha: new Date().toISOString(), canciones: songs.length, listas: lists.length, audios: nAud }, null, 2) });
  return { buffer: writeZip(entries), canciones: songs.length, listas: lists.length, audios: nAud };
}

function restaurarBackup(store, buf, { sobrescribir = true } = {}) {
  const files = readZip(buf), man = files.find(f => f.name === 'manifiesto.json');
  if (!man || JSON.parse(man.data.toString('utf8')).formato !== 'cancionero-backup') throw new Error('No es un backup de Cancionero');
  const res = { canciones: 0, listas: 0, audios: 0, omitidas: 0 }, audioDir = store.settings().audioDir;
  const exist = new Set(store.listSongs().map(s => s.id)), existL = new Set(store.listLists().map(l => l.nombre));
  for (const f of files) {
    if (f.name.startsWith('audios/')) { const dest = path.join(audioDir, path.basename(f.name)); fs.mkdirSync(audioDir, { recursive: true }); fs.writeFileSync(dest, f.data); res.audios++; }
  }
  for (const f of files) {
    if (f.name.startsWith('canciones/') && f.name.endsWith('.can')) {
      const s = JSON.parse(f.data.toString('utf8'));
      if (!sobrescribir && exist.has(s.id)) { res.omitidas++; continue; }
      if (s.audio) for (const k of Object.keys(s.audio)) if (String(s.audio[k]).startsWith('@audios/')) s.audio[k] = path.join(audioDir, path.basename(s.audio[k]));
      store.saveSong(s); res.canciones++;
    } else if (f.name.startsWith('listas/') && f.name.endsWith('.cli')) {
      const l = JSON.parse(f.data.toString('utf8'));
      if (!sobrescribir && existL.has(l.nombre)) { res.omitidas++; continue; }
      store.saveList(l); res.listas++;
    }
  }
  return res;
}
module.exports = { hacerBackup, restaurarBackup };
