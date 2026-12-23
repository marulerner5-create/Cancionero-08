'use strict';
/* Guardado en disco: canciones (.can), listas (.cli) y ajustes. Sin Electron: se puede probar con Node. */
const fs = require('fs');
const path = require('path');

const safe = s => String(s).replace(/[\\/:*?"<>|]/g, '').trim() || 'sin-nombre';
const readJson = (p, def) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return def; } };
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); const t = p + '.tmp'; fs.writeFileSync(t, JSON.stringify(o, null, 2), 'utf8'); fs.renameSync(t, p); };

class Store {
  constructor(userDir, docsDir) {
    this.settingsFile = path.join(userDir, 'ajustes.json');
    this.defaults = { tema: 'claro', banco: path.join(docsDir, 'Cancionero', 'Banco'), exportDir: path.join(docsDir, 'Cancionero', 'Exportaciones'), audioDir: path.join(docsDir, 'Cancionero', 'Audios'), fuente: 'Georgia', tamano: 16, columnas: 1 };
  }
  settings() { return Object.assign({}, this.defaults, readJson(this.settingsFile, {})); }
  setSettings(patch) { const s = Object.assign(this.settings(), patch); writeJson(this.settingsFile, s); return s; }
  get songsDir() { return path.join(this.settings().banco, 'canciones'); }
  get listsDir() { return path.join(this.settings().banco, 'listas'); }
  songFile(id) { return path.join(this.songsDir, safe(id) + '.can'); }
  listSongs() {
    try { return fs.readdirSync(this.songsDir).filter(f => f.endsWith('.can')).map(f => readJson(path.join(this.songsDir, f), null)).filter(s => s && s.formato === 'can').sort((a, b) => a.title.localeCompare(b.title)); } catch (e) { return []; }
  }
  saveSong(s) { writeJson(this.songFile(s.id), s); return this.songFile(s.id); }
  saveSongAs(s, file) { writeJson(file, s); return file; }
  deleteSong(id) { try { fs.unlinkSync(this.songFile(id)); return true; } catch (e) { return false; } }
  listLists() {
    try { return fs.readdirSync(this.listsDir).filter(f => f.endsWith('.cli')).map(f => readJson(path.join(this.listsDir, f), null)).filter(l => l && l.formato === 'cli').sort((a, b) => a.nombre.localeCompare(b.nombre)); } catch (e) { return []; }
  }
  saveList(l) { const f = path.join(this.listsDir, safe(l.nombre) + '.cli'); writeJson(f, l); return f; }
  saveListAs(l, file) { writeJson(file, l); return file; }
  deleteList(nombre) { try { fs.unlinkSync(path.join(this.listsDir, safe(nombre) + '.cli')); return true; } catch (e) { return false; } }
  explorer(dir) {
    try {
      return fs.readdirSync(dir, { withFileTypes: true }).map(d => ({ name: d.name, dir: d.isDirectory(), path: path.join(dir, d.name) }))
        .sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name));
    } catch (e) { return []; }
  }
}
module.exports = { Store, safe, readJson, writeJson };
