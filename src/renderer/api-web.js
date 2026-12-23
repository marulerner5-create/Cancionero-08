/* Modo navegador (pruebas o "npm run web"): si no existe la API de escritorio, guarda en el navegador. */
(function () {
  if (window.api) return;
  const L = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const W = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const bus = {}, on = (ch, cb) => { (bus[ch] = bus[ch] || []).push(cb); return () => {}; };
  const emit = (ch, d) => (bus[ch] || []).forEach(f => f(d));
  const dl = (name, content, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: type || 'text/plain;charset=utf-8' })); a.download = name; a.click(); };
  const pick = (accept, asText) => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = async () => { const f = i.files[0]; if (!f) return res(null); res(asText ? { f, text: await f.text() } : { f }); }; i.click(); });
  const def = { tema: 'claro', banco: '(navegador)', exportDir: '(Descargas)', audioDir: '', fuente: 'Georgia', tamano: 16, columnas: 1 };
  const E = window.Engine;
  window.api = {
    desktop: false, on,
    settings: { get: async () => ({ ...def, ...L('c_set', {}) }), set: async p => { const s = { ...def, ...L('c_set', {}), ...p }; W('c_set', s); return s; } },
    songs: {
      list: async () => L('c_songs', []).sort((a, b) => a.title.localeCompare(b.title)),
      save: async s => { const a = L('c_songs', []), i = a.findIndex(x => x.id === s.id), c = E.canOf(s); i < 0 ? a.push(c) : a[i] = c; W('c_songs', a); return 'navegador'; },
      delete: async id => { W('c_songs', L('c_songs', []).filter(x => x.id !== id)); return true; },
      saveAs: async s => { dl(`${s.title} - ${s.artist}.can`, JSON.stringify(E.canOf(s), null, 2)); return 'descarga'; },
    },
    lists: {
      list: async () => L('c_lists', []),
      save: async l => { const a = L('c_lists', []), i = a.findIndex(x => x.nombre === l.nombre); i < 0 ? a.push(l) : a[i] = l; W('c_lists', a); return 'navegador'; },
      delete: async n => { W('c_lists', L('c_lists', []).filter(x => x.nombre !== n)); return true; },
      saveAs: async l => { dl(l.nombre + '.cli', JSON.stringify(l, null, 2)); return 'descarga'; },
    },
    file: {
      open: async () => { const r = await pick('.can,.cli,.txt,.cho,.crd', true); if (!r) return null; const ext = r.f.name.split('.').pop().toLowerCase(), name = r.f.name.replace(/\.[^.]+$/, ''); return ext === 'can' ? { kind: 'can', song: JSON.parse(r.text) } : ext === 'cli' ? { kind: 'cli', list: JSON.parse(r.text) } : { kind: 'text', name, text: r.text }; },
      read: async () => null,
    },
    dialog: { folder: async () => null, audio: async () => { const r = await pick('audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus', false); return r ? URL.createObjectURL(r.f) : null; } },
    import: {
      files: () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.can,.cli,.txt,.cho,.crd'; i.onchange = async () => { const out = []; for (const f of i.files) { const t = await f.text(), ext = f.name.split('.').pop().toLowerCase(), name = f.name.replace(/\.[^.]+$/, ''); out.push(ext === 'can' ? { kind: 'can', song: JSON.parse(t) } : ext === 'cli' ? { kind: 'cli', list: JSON.parse(t) } : { kind: 'text', name, text: t }); } res(out.length ? out : null); }; i.click(); }),
      folder: async () => null,
    },
    backup: {
      make: async () => { const data = { formato: 'cancionero-backup-web', songs: L('c_songs', []), lists: L('c_lists', []) }; dl('Cancionero-backup.json', JSON.stringify(data, null, 2)); return { path: '(descarga) Cancionero-backup.json', canciones: data.songs.length, listas: data.lists.length, audios: 0 }; },
      restore: async () => { const r = await pick('.json', true); if (!r) return null; const d = JSON.parse(r.text); W('c_songs', d.songs || []); W('c_lists', d.lists || []); return { canciones: (d.songs || []).length, listas: (d.lists || []).length, audios: 0, omitidas: 0 }; },
    },
    explorer: { list: async () => [] },
    search: { run: async () => { emit('search:log', 'La búsqueda funciona en la aplicación de escritorio (npm start).'); emit('search:done', {}); return { ok: true }; } },
    export: {
      run: async p => {
        const out = [];
        if (p.formats.includes('pdf')) { const w = window.open('', '_blank'); if (w) { w.document.write(E.exportHtml(p.songs, p.opts)); w.document.close(); w.focus(); setTimeout(() => w.print(), 400); } out.push('PDF: usá "Guardar como PDF" en la ventana de impresión'); }
        p.songs.forEach(s => {
          const b = `${s.title} - ${s.artist}`;
          if (p.formats.includes('txt')) { dl(b + '.txt', E.songToTxt(s)); out.push(b + '.txt'); }
          if (p.formats.includes('cho')) { dl(b + '.cho', E.songToChordPro(s)); out.push(b + '.cho'); }
          if (p.formats.includes('can')) { dl(b + '.can', JSON.stringify(E.canOf(s), null, 2)); out.push(b + '.can'); }
        });
        if (p.formats.includes('cli') && p.list) { dl(p.list.nombre + '.cli', JSON.stringify(p.list, null, 2)); out.push(p.list.nombre + '.cli'); }
        return out;
      },
    },
    shell: { reveal: async () => true },
    win: { fullscreen: async () => { if (document.fullscreenElement) { await document.exitFullscreen(); return false; } await document.documentElement.requestFullscreen(); return true; } },
  };
})();
