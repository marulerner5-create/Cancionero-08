'use strict';
/* Exportación: PDF, TXT, ChordPro, .can y .cli. El PDF lo dibuja un "renderPdf" (en la app: el Chromium integrado). */
const fs = require('fs');
const path = require('path');
const { safe } = require('./store');

async function exportar({ songs, htmlFor, formats, dir, groupName, list, renderPdf, texts }) {
  fs.mkdirSync(dir, { recursive: true });
  const out = [];
  const w = (name, content) => { const p = path.join(dir, name); fs.writeFileSync(p, content, 'utf8'); out.push(p); };
  if (formats.includes('pdf')) {
    const p = path.join(dir, safe(groupName || (songs.length === 1 ? `${songs[0].title} - ${songs[0].artist}` : 'Cancionero')) + '.pdf');
    await renderPdf(htmlFor(songs), p); out.push(p);
  }
  for (const s of songs) {
    const base = safe(`${s.title} - ${s.artist}`);
    if (formats.includes('txt')) w(base + '.txt', texts.txt(s));
    if (formats.includes('cho')) w(base + '.cho', texts.cho(s));
    if (formats.includes('can')) w(base + '.can', JSON.stringify(texts.can(s), null, 2));
  }
  if (formats.includes('cli') && list) w(safe(list.nombre) + '.cli', JSON.stringify(list, null, 2));
  return out;
}
module.exports = { exportar };
