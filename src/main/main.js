'use strict';
const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { Store } = require('./store');
const { Buscador, parseLista } = require('./buscar');
const { exportar } = require('./exporters');
const { hacerBackup, restaurarBackup } = require('./backup');
const E = require('../renderer/engine.js');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
let win = null, store = null, searching = false;

// ---------- navegador integrado: abre la página en una ventana oculta (sirve para sitios que bloquean programas)
async function browserGet(url) {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  try {
    await Promise.race([w.loadURL(url, { userAgent: UA }).catch(() => {}), new Promise(r => setTimeout(r, 30000))]);
    await new Promise(r => setTimeout(r, 2500));
    return await w.webContents.executeJavaScript('document.documentElement.outerHTML');
  } finally { w.destroy(); }
}
// ---------- PDF: se dibuja con el mismo Chromium (la hoja sale igual que en pantalla)
async function renderPdf(html, out) {
  const tmp = path.join(app.getPath('temp'), 'canc_' + Date.now() + '.html');
  fs.writeFileSync(tmp, html, 'utf8');
  const w = new BrowserWindow({ show: false });
  try {
    await w.loadFile(tmp);
    fs.writeFileSync(out, await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true }));
  } finally { w.destroy(); fs.unlink(tmp, () => {}); }
}
async function readAny(p) {
  const ext = path.extname(p).toLowerCase(), name = path.basename(p, ext);
  if (ext === '.can') return { kind: 'can', song: JSON.parse(fs.readFileSync(p, 'utf8')), path: p };
  if (ext === '.cli') return { kind: 'cli', list: JSON.parse(fs.readFileSync(p, 'utf8')), path: p };
  if (ext === '.zip') return { kind: 'backup', path: p };
  if (ext === '.pdf') { const pdf = require('pdf-parse/lib/pdf-parse.js'); const d = await pdf(fs.readFileSync(p)); return { kind: 'text', name, text: d.text }; }
  return { kind: 'text', name, text: fs.readFileSync(p, 'utf8') };
}

function handlers() {
  const h = (c, f) => ipcMain.handle(c, (e, ...a) => f(...a, e));
  h('settings:get', () => store.settings());
  h('settings:set', p => store.setSettings(p));
  h('songs:list', () => store.listSongs());
  h('songs:save', s => { const c = E.canOf(s); c.actualizado = Date.now(); return store.saveSong(c); });
  h('songs:delete', id => store.deleteSong(id));
  h('songs:saveAs', async s => {
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(store.settings().banco, `${s.title} - ${s.artist}.can`), filters: [{ name: 'Canción (.can)', extensions: ['can'] }] });
    return r.canceled ? null : store.saveSongAs(E.canOf(s), r.filePath);
  });
  h('lists:list', () => store.listLists());
  h('lists:save', l => store.saveList(l));
  h('lists:delete', n => store.deleteList(n));
  h('lists:saveAs', async l => {
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(store.settings().banco, `${l.nombre}.cli`), filters: [{ name: 'Lista (.cli)', extensions: ['cli'] }] });
    return r.canceled ? null : store.saveListAs(l, r.filePath);
  });
  h('file:open', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Cancionero, texto y PDF', extensions: ['can', 'cli', 'txt', 'cho', 'crd', 'pdf'] }] });
    return r.canceled ? null : readAny(r.filePaths[0]);
  });
  h('file:read', p => readAny(p));
  h('import:files', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Canciones, listas, texto, PDF y backups', extensions: ['can', 'cli', 'txt', 'cho', 'crd', 'pdf', 'zip'] }] });
    if (r.canceled) return null;
    const out = []; for (const p of r.filePaths) { try { out.push(await readAny(p)); } catch (e) { out.push({ kind: 'error', name: path.basename(p), error: e.message }); } } return out;
  });
  h('import:folder', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] });
    if (r.canceled) return null;
    const out = [], walk = (d, depth) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory() && depth < 3) walk(p, depth + 1); else if (/\.(can|cli|txt|cho|crd|pdf)$/i.test(f.name)) out.push(p); } };
    walk(r.filePaths[0], 0);
    const res = []; for (const p of out) { try { res.push(await readAny(p)); } catch (e) { res.push({ kind: 'error', name: path.basename(p), error: e.message }); } } return res;
  });
  h('backup:make', async (o = {}) => {
    const b = hacerBackup(store, { audios: !!o.audios }), d = new Date(), pad = n => String(n).padStart(2, '0');
    const file = path.join(o.dir || store.settings().exportDir, `Cancionero-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.zip`);
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, b.buffer);
    return { path: file, canciones: b.canciones, listas: b.listas, audios: b.audios, bytes: b.buffer.length };
  });
  h('backup:restore', async (o = {}) => {
    let p = o.path;
    if (!p) { const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Backup de Cancionero (.zip)', extensions: ['zip'] }] }); if (r.canceled) return null; p = r.filePaths[0]; }
    return restaurarBackup(store, fs.readFileSync(p), { sobrescribir: o.sobrescribir !== false });
  });
  h('dialog:folder', async dir => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: dir }); return r.canceled ? null : r.filePaths[0]; });
  h('dialog:audio', async () => {
    const r = await dialog.showOpenDialog(win, { defaultPath: store.settings().audioDir, properties: ['openFile'], filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'opus', 'wma', 'aiff'] }] });
    return r.canceled ? null : r.filePaths[0];
  });
  h('explorer:list', dir => store.explorer(dir));
  h('shell:reveal', p => { shell.showItemInFolder(p); return true; });
  h('win:fullscreen', () => { win.setFullScreen(!win.isFullScreen()); return win.isFullScreen(); });
  h('search:run', async (payload, e) => {
    const opts = payload.opts, queries = payload.queries || (payload.lines || []).map(parseLista).filter(Boolean);
    if (searching) return { error: 'ya hay una búsqueda en curso' };
    searching = true;
    const fuentesFile = path.join(app.getPath('userData'), 'fuentes.txt'); fs.writeFileSync(fuentesFile, '', 'utf8');
    const log = [], send = (c, d) => { try { e.sender.send(c, d); } catch (x) { /* ventana cerrada */ } };
    let hechas = 0;
    const b = new Buscador({ prog: p => send('search:prog', Math.round((hechas + p / 100) / queries.length * 100)), log: m => { log.push(m); send('search:log', m); }, browserGet });
    try {
      for (const [n, q] of queries.entries()) {
        hechas = n;
        try {
          const it = await b.buscarCancion(q.title, q.artist, q.tone || 'orig', opts);
          fs.appendFileSync(fuentesFile, it.sources.map(x => `##### ${it.title} - ${it.artist} | ${x.site} | ${x.url}\n${x.text}\n\n`).join(''), 'utf8');
          send('search:item', it);
        } catch (x) { send('search:log', 'ERROR: ' + x.message); }
      }
    } catch (x) { send('search:log', 'ERROR: ' + x.message); } finally {
      searching = false;
      try { fs.writeFileSync(path.join(app.getPath('userData'), 'registro.txt'), log.join('\n'), 'utf8'); } catch (x) { /* sin registro */ }
      send('search:done', { fuentes: fuentesFile });
    }
    return { ok: true };
  });
  h('export:run', p => exportar({ songs: p.songs, htmlFor: s => E.exportHtml(s, p.opts), formats: p.formats, dir: p.dir, groupName: p.groupName, list: p.list, renderPdf, texts: { txt: E.songToTxt, cho: E.songToChordPro, can: E.canOf } }));
}

function menu() {
  const go = a => () => win && win.webContents.send('menu', a);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Archivo', submenu: [
      { label: 'Nueva búsqueda', accelerator: 'CmdOrCtrl+N', click: go('nuevo') }, { label: 'Abrir…', accelerator: 'CmdOrCtrl+O', click: go('abrir') },
      { label: 'Guardar', accelerator: 'CmdOrCtrl+S', click: go('guardar') }, { label: 'Guardar como…', accelerator: 'CmdOrCtrl+Shift+S', click: go('guardar-como') },
      { label: 'Exportar…', accelerator: 'CmdOrCtrl+E', click: go('exportar') }, { type: 'separator' }, { role: 'quit', label: 'Salir' }] },
    { label: 'Ir a', submenu: [
      { label: 'Buscador', accelerator: 'CmdOrCtrl+1', click: go('sec-buscar') }, { label: 'Cifrado y listas', accelerator: 'CmdOrCtrl+2', click: go('sec-visor') }, { label: 'Exportación', accelerator: 'CmdOrCtrl+3', click: go('sec-export') }] },
    { label: 'Ver', submenu: [
      { label: 'Cambiar tema claro / oscuro', accelerator: 'CmdOrCtrl+T', click: go('tema') }, { label: 'Pantalla completa', accelerator: 'F11', click: go('pantalla') },
      { label: 'Prompter', accelerator: 'F8', click: go('prompter') }, { label: 'Ajustes y rutas…', accelerator: 'CmdOrCtrl+,', click: go('ajustes') }] },
  ]));
}

app.whenReady().then(() => {
  store = new Store(app.getPath('userData'), app.getPath('documents'));
  const s = store.settings();
  [s.banco, s.exportDir, s.audioDir].forEach(d => fs.mkdirSync(d, { recursive: true }));
  handlers(); menu();
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 1000, minHeight: 640, title: 'Cancionero', backgroundColor: '#14161a', webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.on('closed', () => { win = null; });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
