'use strict';
(function () {
  const E = window.Engine, api = window.api;
  const $ = id => document.getElementById(id), qa = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FONTS = [['Georgia', 'Georgia, serif'], ['Times New Roman', '"Times New Roman", Times, serif'], ['Palatino', '"Palatino Linotype", Palatino, serif'], ['Garamond', 'Garamond, "Hoefler Text", serif'], ['Cambria', 'Cambria, Charter, serif'], ['Baskerville', 'Baskerville, "Libre Baskerville", serif'],
    ['Segoe UI', '"Segoe UI", "Helvetica Neue", sans-serif'], ['Arial', 'Arial, Helvetica, sans-serif'], ['Verdana', 'Verdana, Geneva, sans-serif'], ['Trebuchet', '"Trebuchet MS", sans-serif'], ['Calibri', 'Calibri, Optima, sans-serif'], ['Courier New', '"Courier New", Courier, monospace']];
  const fontStack = n => (FONTS.find(f => f[0] === n) || FONTS[0])[1];
  const S = { capo: 0, sec: 'buscar', songs: [], lists: [], view: null, mode: 'cifrado', bmode: 'cifrado', cols: 1, font: 'Georgia', size: 16, set: {}, draft: null, pl: {}, dir: null };
  let msgT = null;
  const msg = t => { $('msg').textContent = t; clearTimeout(msgT); msgT = setTimeout(() => { $('msg').textContent = ''; }, 6000); };
  const cntTxt = () => `${S.songs.length} ${S.songs.length === 1 ? 'canción' : 'canciones'} · ${S.lists.length} ${S.lists.length === 1 ? 'lista' : 'listas'}`;
  const inBanco = id => S.songs.some(s => s.id === id);
  const ask = (title, def) => new Promise(res => { $('nTitle').textContent = title; $('nIn').value = def || ''; const d = $('dName'); d.onclose = () => res(d.returnValue === 'ok' ? $('nIn').value.trim() : null); d.showModal(); $('nIn').focus(); });
  const audioSrc = p => (/^(blob:|https?:|file:)/.test(p) ? p : encodeURI('file:///' + p.replace(/\\/g, '/').replace(/^\/+/, '')));

  // ---------- tema (vale para todo el programa)
  function setTheme(t, save) { document.documentElement.dataset.theme = t; $('bTema').textContent = 'Tema: ' + t; S.set.tema = t; if (save !== false) api.settings.set({ tema: t }); }
  const toggleTheme = () => setTheme(S.set.tema === 'oscuro' ? 'claro' : 'oscuro');

  // ---------- secciones
  function go(sec) {
    S.sec = sec; qa('main > section').forEach(s => { s.hidden = s.id !== 'sec-' + sec; }); qa('.nv').forEach(b => b.classList.toggle('on', b.dataset.sec === sec));
    if (sec === 'visor') renderVisor(); if (sec === 'export') renderExport();
  }
  async function loadAll() {
    S.songs = await api.songs.list(); S.lists = await api.lists.list(); fillListFilter();
    $('cnt').textContent = cntTxt(); fillTags(); renderLib();
  }
  const allTags = () => [...new Set(S.songs.flatMap(s => s.tags || []))].sort();
  function fillTags() { const v = $('fTag').value; $('fTag').innerHTML = '<option value="">Etiqueta: todas</option>' + allTags().map(t => `<option>${esc(t)}</option>`).join(''); $('fTag').value = v; }

  // ---------- banco
  const listOfSong = id => S.lists.find(l => l.items.some(i => i.id === id));
  function renderSide() {
    $('sideLists').innerHTML = S.lists.map(l => `<button class="nv sm" data-sl="${esc(l.nombre)}">${esc(l.nombre)} <span class="mu">${l.items.length}</span></button>`).join('') || '<div class="mu pad">Sin listas</div>';
    const rec = [...S.songs].sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0)).slice(0, 8);
    $('sideRecent').innerHTML = rec.map(s => `<button class="nv sm" data-sr="${esc(s.id)}" title="${esc(s.artist)}">${esc(s.title)}</button>`).join('') || '<div class="mu pad">Todavía no hay</div>';
  }
  function fillListFilter() { const v = $('fLista').value; $('fLista').innerHTML = '<option value="">Lista: todas</option><option value="__none">Sin lista</option>' + S.lists.map(l => `<option>${esc(l.nombre)}</option>`).join(''); $('fLista').value = v; }
  function renderLib() {
    renderSide();
    const q = $('qLib').value.toLowerCase(), fav = $('fFav').checked, tag = $('fTag').value, fl = $('fLista').value;
    const inList = s => !fl || (fl === '__none' ? !listOfSong(s.id) : S.lists.some(l => l.nombre === fl && l.items.some(i => i.id === s.id)));
    const l = S.songs.filter(s => inList(s) && (!fav || s.favorito) && (!tag || (s.tags || []).includes(tag)) && (!q || (s.title + ' ' + s.artist + ' ' + (s.tags || []).join(' ')).toLowerCase().includes(q)));
    $('libList').innerHTML = l.map(s => `<div class="row-s" data-open="${esc(s.id)}"><span><b>${esc(s.title)}</b> <small>${esc(s.artist)} · ${esc(s.key)}</small></span><button class="star" data-fav="${esc(s.id)}" aria-label="Favorito">${s.favorito ? '★' : '☆'}</button></div>`).join('') || '<div class="mu pad">No hay canciones.</div>';
  }
  async function persist(quiet) {
    if (!S.view) return; S.view.actualizado = Date.now(); await api.songs.save(S.view);
    const i = S.songs.findIndex(x => x.id === S.view.id), c = { ...S.view }; if (i < 0) S.songs.push(c); else S.songs[i] = c;
    $('cnt').textContent = cntTxt(); fillTags(); renderLib(); if (!quiet) msg('Guardado en el banco: ' + S.view.title);
  }
  async function toggleFav(id) {
    const s = S.songs.find(x => x.id === id); if (!s) return; s.favorito = !s.favorito; await api.songs.save(s);
    if (S.view && S.view.id === id) { S.view.favorito = s.favorito; updateFavBtn(); } renderLib();
  }
  function openSong(id) {
    const s = S.songs.find(x => x.id === id); if (!s) return;
    S.view = { ...s, tags: [...(s.tags || [])] }; S.capo = 0; go('visor'); loadPlayers();
  }

  // ---------- visor
  function updateFavBtn() { $('bFav').textContent = (S.view && S.view.favorito ? '★' : '☆') + ' Favorito'; }
  function renderTags() { $('tagChips').innerHTML = ((S.view && S.view.tags) || []).map((t, i) => `<span class="tg">${esc(t)}<button data-rmtag="${i}" aria-label="Quitar etiqueta">✕</button></span>`).join(''); }
  function fillMover() { if (!S.view) return; const cur = listOfSong(S.view.id); $('selMover').innerHTML = '<option value="">(sin lista)</option>' + S.lists.map(l => `<option>${esc(l.nombre)}</option>`).join(''); $('selMover').value = cur ? cur.nombre : ''; }
  function renderSheet() {
    const el = $('sheet');
    if (!S.view) { el.textContent = 'Elegí una canción del banco o buscala en el Buscador.'; return; }
    const shown = S.capo ? E.capoVersion(S.view, S.capo) : S.view;
    const locked = S.view.estado === 'aprobada', editing = S.edit === S.view.id && !locked;
    $('bEditar').textContent = editing ? 'Terminar edición' : '✎ Editar'; $('bEditar').disabled = locked;
    $('bCancelar').hidden = !editing;
    $('bAprobar').textContent = locked ? '🔒 Aprobada (desbloquear)' : 'Aprobar';
    if (editing) window.Editor.mount(el, S.view, text => { S.view = { ...S.view, text, auto: false }; renderSheet(); });
    else el.innerHTML = E.sheetHtml(E.model(shown), { mode: S.mode });
    $('cVal').textContent = S.capo; $('cInfo').textContent = S.capo ? 'formas en ' + E.kn(E.shapeKey(S.view, S.capo)) : '';
    const cs = $('cSrc'); cs.hidden = !(S.view.capo > 0); cs.textContent = S.capo === S.view.capo ? 'Ver sin capo' : 'Ver con el capo de la fuente (' + S.view.capo + ')';
    fillMover();
    Object.assign(el.style, { fontFamily: fontStack(S.font), fontSize: S.size + 'px', columnCount: editing ? 1 : S.cols, columnGap: '24px' });
    $('tKey').value = S.view.key; updateFavBtn(); renderTags();
    const parts = E.model(S.view).secs.map(s => s.l); if (S.pl.orig) S.pl.orig.parts(parts);
  }
  function renderVisor() {
    qa('[data-vm]').forEach(b => b.classList.toggle('on', b.dataset.vm === S.mode)); qa('[data-c]').forEach(b => b.classList.toggle('on', +b.dataset.c === S.cols));
    $('selFont').value = S.font; renderLib(); renderListas(); renderSheet();
  }
  function transposeBy(d) {
    const ck = E.pkey(S.view.key); if (!ck) return msg('Esta canción no tiene un tono válido');
    const sh = ((d % 12) + 12) % 12, nk = { r: (ck.r + sh) % 12, m: ck.m };
    S.view = { ...S.view, text: E.trText(S.view.text, sh, E.isFl(nk)), key: E.kn(nk) }; renderSheet();
  }
  function setKey(v) {
    const nt = E.pkey(v), ck = E.pkey(S.view.key); if (!nt || !ck) return msg('Escribí un tono como G, Am o Bb');
    const sh = (nt.r - ck.r + 12) % 12, nk = { r: nt.r, m: ck.m, hint: nt.hint };
    S.view = { ...S.view, text: E.trText(S.view.text, sh, E.isFl(nk)), key: E.kn(nk) }; renderSheet();
  }
  const transposeSong = (s, key) => { const nt = E.pkey(key), ck = E.pkey(s.key); if (!nt || !ck) return s; const sh = (nt.r - ck.r + 12) % 12, nk = { r: nt.r, m: ck.m, hint: nt.hint }; return { ...s, text: E.trText(s.text, sh, E.isFl(nk)), key: E.kn(nk) }; };

  // ---------- listas (.cli)
  const curList = () => S.lists.find(l => l.nombre === $('selLista').value) || null;
  function renderListas() {
    const v = $('selLista').value; $('selLista').innerHTML = S.lists.map(l => `<option>${esc(l.nombre)}</option>`).join(''); if (v) $('selLista').value = v; showListItems();
  }
  function showListItems() {
    const l = curList();
    $('listaItems').innerHTML = l ? l.items.map((it, i) => `<div class="row-s"><span data-open="${esc(it.id)}"><b>${i + 1}. ${esc(it.title)}</b> <small>${esc(it.artist)}${it.tono ? ' · ' + esc(it.tono) : ''}</small></span><span><select class="in" data-mv="${i}" aria-label="Mover a otra lista"><option value="">Mover a…</option><option value="__none">(sin lista)</option>${S.lists.filter(x => x.nombre !== l.nombre).map(x => `<option>${esc(x.nombre)}</option>`).join('')}</select><button class="bt" data-up="${i}" aria-label="Subir">↑</button><button class="bt" data-dn="${i}" aria-label="Bajar">↓</button><button class="bt" data-rm="${i}" aria-label="Quitar">✕</button></span></div>`).join('') || '<div class="mu pad">La lista está vacía.</div>' : '<div class="mu pad">Creá una lista con "Nueva".</div>';
  }
  async function moveSong(id, target) {
    const s = S.songs.find(x => x.id === id); if (!s) return msg('Guardá la canción en el banco primero');
    for (const l of S.lists.filter(x => x.items.some(i => i.id === id))) { if (l.nombre === target) continue; l.items = l.items.filter(i => i.id !== id); await api.lists.save(l); }
    const t = S.lists.find(l => l.nombre === target);
    if (t && !t.items.some(i => i.id === id)) { t.items.push({ id, title: s.title, artist: s.artist, tono: '' }); await api.lists.save(t); }
    S.lists = await api.lists.list(); renderListas(); renderLib(); if (S.view) renderSheet(); msg(target ? `Pasada a la lista "${target}"` : 'Quitada de las listas (sigue en el banco)');
  }
  async function saveList(l) { await api.lists.save(l); S.lists = await api.lists.list(); const v = l.nombre; renderListas(); $('selLista').value = v; showListItems(); $('cnt').textContent = cntTxt(); renderSide(); fillListFilter(); fillMover(); }

  // ---------- explorador
  async function renderExpl(dir) {
    S.dir = dir || S.set[$('selDir').value === 'banco' ? 'banco' : $('selDir').value]; if (!S.dir) return;
    const items = await api.explorer.list(S.dir), up = S.dir.replace(/[\\/][^\\/]+[\\/]?$/, '');
    $('explList').innerHTML = `<div class="mu pad pre">${esc(S.dir)}</div><div class="row-s" data-dir="${esc(up)}"><b>..</b></div>` + items.map(f => `<div class="row-s" data-${f.dir ? 'dir' : 'file'}="${esc(f.path)}"><span>${f.dir ? '▸ ' : ''}${esc(f.name)}</span></div>`).join('');
  }
  async function openFile(p) {
    if (/\.(mp3|wav|flac|ogg|m4a|aac|opus|wma|aiff)$/i.test(p)) { if (!S.view) return msg('Abrí una canción primero'); S.pl.orig.load(p); return; }
    handleOpened(await api.file.read(p));
  }

  // ---------- importar
  async function importResults(list) {
    if (!list || !list.length) return; let n = 0, nl = 0, err = 0, bk = null;
    for (const r of list) {
      try {
        if (r.kind === 'can') { const s = E.songFromCan(r.song); s.id = s.id || E.newId(s.title, s.artist); await api.songs.save(s); n++; }
        else if (r.kind === 'cli') { await api.lists.save(r.list); nl++; }
        else if (r.kind === 'text') { const { song } = E.itemToSong({ title: r.name, artist: '', tone: 'orig', sources: [{ site: 'Archivo', text: r.text }] }); song.tags = ['importada']; song.id = E.newId(r.name, 'importada'); await api.songs.save(song); n++; }
        else if (r.kind === 'backup') bk = r; else err++;
      } catch (e) { err++; }
    }
    if (bk && confirm('Se encontró un backup (.zip). ¿Restaurarlo ahora?')) await restoreBackup(bk.path);
    await loadAll(); msg(`Importado: ${n} canciones, ${nl} listas${err ? ', ' + err + ' con error' : ''}`);
  }
  function handleOpened(res) {
    if (!res) return;
    if (res.kind === 'can') { S.view = E.songFromCan(res.song); S.view.tags = S.view.tags || []; go('visor'); loadPlayers(); }
    else if (res.kind === 'cli') { api.lists.save(res.list).then(loadAll).then(() => msg('Lista importada: ' + res.list.nombre)); }
    else if (res.kind === 'text') { const { r, song } = E.itemToSong({ title: res.name, artist: '', tone: 'orig', sources: [{ site: 'Archivo', text: res.text }] }); S.draft = song; go('buscar'); $('qT').value = res.name; renderDraft(); msg(r.err ? r.err : 'Archivo leído: revisalo y guardalo'); }
    else if (res.kind === 'backup') restoreBackup(res.path);
  }
  async function restoreBackup(p) {
    const r = await api.backup.restore(p ? { path: p } : {}); if (!r) return; await loadAll();
    msg(`Backup restaurado: ${r.canciones} canciones, ${r.listas} listas, ${r.audios} audios`);
  }

  // ---------- buscador
  function renderDraft() {
    $('bOtra').hidden = $('bSrcB').hidden = !S.draft;
    if (!S.draft) { $('prevBox').textContent = 'El cifrado aparece acá.'; $('infoBox').textContent = 'Todavía no hay búsqueda.'; return; }
    $('prevBox').innerHTML = E.sheetHtml(E.model(S.draft), { mode: S.bmode }); $('infoBox').textContent = S.draft.info || '';
  }
  async function doSearch(otros) {
    const t = $('qT').value.trim(), a = $('qA').value.trim(), k = $('qK').value.trim() || 'orig';
    if (!t && !a) return msg('Escribí al menos la canción o el artista');
    $('logPre').textContent = ''; $('bBuscar').disabled = true; S.otros = otros === true; if (!S.otros) { S.draft = null; renderDraft(); }
    const res = await api.search.run({ queries: [{ title: t, artist: a, tone: k }], opts: { otros: S.otros, sources: { cifraclub: $('sCc').checked, ug: $('sUg').checked, acordesweb: $('sAw').checked, lacuerda: $('sLc').checked }, lang: $('fLang').value } });
    if (res && res.error) { msg(res.error); $('bBuscar').disabled = false; }
  }
  async function saveDraft() {
    if (!S.draft) return msg('No hay nada para guardar'); const ex = S.songs.find(s => s.id === S.draft.id);
    if (ex && !ex.auto && !confirm('Ya hay una canción revisada con este nombre. ¿Reemplazarla?')) return;
    S.draft.auto = false; S.draft.actualizado = Date.now(); await api.songs.save(S.draft); await loadAll(); msg('Guardada en el banco: ' + S.draft.title);
  }

  // ---------- exportación
  function renderExport() {
    $('xCurName').textContent = S.view ? S.view.title : '(ninguna abierta)'; $('xList').innerHTML = S.lists.map(l => `<option>${esc(l.nombre)}</option>`).join('');
    $('xFavN').textContent = S.songs.filter(s => s.favorito).length + ' canciones';
    $('xSel').innerHTML = S.songs.map(s => `<label class="ln"><span><input type="checkbox" class="xs" value="${esc(s.id)}"> ${esc(s.title)}</span><small class="mu">${esc(s.artist)}</small></label>`).join(''); $('xDir').value = S.set.exportDir || '';
  }
  function collect() {
    const src = qa('input[name=xSrc]').find(r => r.checked).value; let songs = [], name = '', list = null;
    if (src === 'cur') { if (S.view) songs = [S.view]; }
    else if (src === 'fav') { songs = S.songs.filter(s => s.favorito); name = 'Favoritos'; }
    else if (src === 'sel') { songs = qa('.xs').filter(c => c.checked).map(c => S.songs.find(s => s.id === c.value)).filter(Boolean); name = 'Selección'; }
    else if (src === 'list') { list = S.lists.find(l => l.nombre === $('xList').value); if (list) { songs = list.items.map(it => { const s = S.songs.find(x => x.id === it.id); return s ? (it.tono ? transposeSong(s, it.tono) : s) : null; }).filter(Boolean); name = list.nombre; } }
    return { src, songs, groupName: name, list, formats: qa('.xf').filter(c => c.checked).map(c => c.value), dir: $('xDir').value, mode: $('xMode').value, cols: +$('xCols').value, size: +$('xSize').value };
  }
  async function runExport(over) {
    const x = Object.assign(collect(), over || {});
    if (x.src === 'all') {
      const r = await api.backup.make({ audios: $('xAud').checked, dir: x.dir || undefined });
      $('xOut').innerHTML = `<div>Backup completo creado:</div><div>${esc(r.path)}</div><div>${r.canciones} canciones, ${r.listas} listas, ${r.audios} audios</div>`; return msg('Backup completo listo');
    }
    if (!x.songs.length) return msg('No hay canciones para exportar'); if (!x.formats.length) return msg('Elegí al menos un formato');
    const tone = $('xTone').value.trim(), base = tone ? x.songs.map(s => transposeSong(s, tone)) : x.songs, cm = $('xCapo').value, songs = [];
    base.forEach(s => { const n = s.capo || 0; if (cm === 'sin' || !n) { songs.push(s); return; } const cv = { ...E.capoVersion(s, n), title: `${s.title} (con capo ${n})` }; if (cm === 'ambas') songs.push(s); songs.push(cv); });
    const files = await api.export.run({ songs, formats: x.formats, dir: x.dir, groupName: x.groupName, list: x.list, opts: { mode: x.mode, cols: x.cols, size: x.size, font: fontStack(S.font) } });
    $('xOut').innerHTML = `<div>${files.length} archivo(s):</div>` + files.map(f => `<div>${esc(f)}</div>`).join('') + '<div class="rw"><button class="bt" id="xReveal">Mostrar en la carpeta</button></div>';
    const rv = $('xReveal'); if (rv) rv.onclick = () => api.shell.reveal(files[0]); msg('Exportado');
  }
  async function quickExport(kind) {
    go('export'); qa('input[name=xSrc]').forEach(r => { r.checked = r.value === kind; }); if (kind === 'list') { const l = curList(); if (l) $('xList').value = l.nombre; }
    await runExport({ formats: kind === 'list' ? ['pdf', 'cli'] : ['pdf'] });
  }

  // ---------- audio: dos pistas (original y pista de acompañamiento) con bucle, velocidad y tono
  function Player(root, key) {
    const a = new Audio(); a.preload = 'metadata'; let A = null, B = null, semi = 0, lastL = null;
    const q = n => root.querySelector(`[data-a=${n}]`), fmt = t => (isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00');
    const rate = () => { const sp = +q('speed').value / 100; q('sp').textContent = Math.round(sp * 100) + '%'; a.preservesPitch = q('keep').checked && semi === 0; a.playbackRate = Math.min(4, Math.max(.25, sp * Math.pow(2, semi / 12))); q('semi').textContent = (semi > 0 ? '+' : '') + semi; };
    const ab = () => { q('ab').textContent = A === null && B === null ? 'sin marcas' : `A ${A === null ? '–' : fmt(A)} · B ${B === null ? '–' : fmt(B)}`; };
    const follow = t => {
      if (key !== 'orig' || !S.view) return; const marks = (S.view.sync || []).slice().sort((x, y) => x.t - y.t); let ci = -1; marks.forEach((m, i) => { if (m.t <= t) ci = i; });
      const cur = ci >= 0 ? marks[ci].l : null, n = ci >= 0 ? marks.slice(0, ci + 1).filter(m => m.l === cur).length : 0;
      const same = cur ? qa('#sheet .sec').filter(sec => sec.querySelector('.lab b').textContent === cur) : [], target = same.length ? same[Math.min(n, same.length) - 1] : null, id = cur ? cur + '#' + n : null;
      qa('#sheet .sec').forEach(sec => sec.classList.toggle('now', sec === target)); if (target && id !== lastL && q('follow').checked) target.scrollIntoView({ block: 'center', behavior: 'smooth' }); lastL = id;
    };
    const showMarks = () => { const e = q('marks'); if (e) e.textContent = ((S.view && S.view.sync) || []).slice().sort((x, y) => x.t - y.t).map(m => `${m.l} ${fmt(m.t)}`).join(' · '); };
    const tick = () => {
      q('seek').value = a.duration ? a.currentTime / a.duration * 1000 : 0; q('time').textContent = fmt(a.currentTime) + ' / ' + fmt(a.duration);
      if (q('loop').checked && A !== null && B !== null && B > A && a.currentTime >= B) a.currentTime = A; follow(a.currentTime);
    };
    const api2 = {
      load(p) { a.src = audioSrc(p); q('name').textContent = p.split(/[\\/]/).pop().slice(0, 36); a.load(); rate(); if (S.view) { S.view.audio = { ...(S.view.audio || {}), [key]: p }; if (inBanco(S.view.id)) persist(true); } },
      clear() { a.pause(); a.removeAttribute('src'); a.load(); q('name').textContent = '(sin audio)'; A = B = null; ab(); q('play').textContent = 'Reproducir'; tick(); },
      showMarks,
      parts(l) { const sel = q('part'); if (sel) { const v = sel.value; sel.innerHTML = l.map(x => `<option>${esc(x)}</option>`).join(''); if (v) sel.value = v; } },
      el: a, state: () => ({ A, B, semi }),
    };
    root.onclick = async e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const k = b.dataset.a;
      if (k === 'open') { const p = await api.dialog.audio(); if (p) api2.load(p); }
      else if (k === 'play') { if (!a.src) return msg('Abrí un audio primero'); if (a.paused) { await a.play(); b.textContent = 'Pausar'; } else { a.pause(); b.textContent = 'Reproducir'; } }
      else if (k === 'setA') { A = a.currentTime; ab(); } else if (k === 'setB') { B = a.currentTime; ab(); }
      else if (k === 'dn') { semi = Math.max(-12, semi - 1); rate(); } else if (k === 'up') { semi = Math.min(12, semi + 1); rate(); }
      else if (k === 'mark') { if (!S.view) return; const l = q('part').value; if (!l) return; const t0 = Math.round(a.currentTime * 10) / 10; S.view.sync = (S.view.sync || []).filter(m => Math.abs(m.t - t0) > 0.5).concat({ l, t: t0 }); showMarks(); if (inBanco(S.view.id)) persist(true); msg(`Parte ${l} marcada en ${fmt(a.currentTime)}`); }
      else if (k === 'clearMarks') { if (S.view) { S.view.sync = []; showMarks(); lastL = null; if (inBanco(S.view.id)) persist(true); } }
    };
    root.oninput = e => { const k = e.target.dataset.a; if (k === 'speed' || k === 'keep') rate(); else if (k === 'seek' && a.duration) a.currentTime = e.target.value / 1000 * a.duration; else if (k === 'vol') a.volume = e.target.value / 100; };
    a.addEventListener('timeupdate', tick); a.addEventListener('loadedmetadata', tick); a.addEventListener('ended', () => { q('play').textContent = 'Reproducir'; });
    setInterval(() => { if (!a.paused) tick(); }, 50); rate(); ab();
    return api2;
  }
  const playerHtml = (title, key) => `<div class="cd pl" data-key="${key}"><b>${title}</b>
    <div class="rw"><button class="bt" data-a="open">Abrir audio…</button><span class="mu" data-a="name">(sin audio)</span></div>
    <div class="rw"><button class="bt p" data-a="play">Reproducir</button><input type="range" data-a="seek" min="0" max="1000" value="0" aria-label="Posición"><span class="mu" data-a="time">0:00 / 0:00</span></div>
    <div class="rw"><button class="bt" data-a="setA">A</button><button class="bt" data-a="setB">B</button><label class="ch"><input type="checkbox" data-a="loop"> Bucle A–B</label><span class="mu" data-a="ab"></span></div>
    <div class="rw"><label>Velocidad <input type="range" data-a="speed" min="50" max="150" value="100"> <span data-a="sp">100%</span></label><label class="ch"><input type="checkbox" data-a="keep" checked> Mantener tono</label></div>
    <div class="rw"><span>Tono</span><button class="bt" data-a="dn" aria-label="Bajar tono">−</button><span data-a="semi">0</span><button class="bt" data-a="up" aria-label="Subir tono">+</button><label>Volumen <input type="range" data-a="vol" min="0" max="100" value="100"></label></div>
    ${key === 'orig' ? '<div class="rw"><select class="in" data-a="part" aria-label="Parte"></select><button class="bt" data-a="mark">Marcar parte aquí</button><button class="bt" data-a="clearMarks">Borrar marcas</button><label class="ch"><input type="checkbox" data-a="follow" checked> Seguir en la hoja</label><span class="mu" data-a="marks"></span></div>' : ''}</div>`;
  function loadPlayers() {
    ['orig', 'pista'].forEach(k => { S.pl[k].clear(); S.pl[k].showMarks(); const p = S.view && S.view.audio && S.view.audio[k]; if (p) S.pl[k].load(p); });
  }

  // ---------- prompter y pantalla completa
  let pT = null;
  function openPrompter() { if (!S.view) return msg('Abrí una canción primero'); $('pText').innerHTML = E.sheetHtml(E.model(S.view), { mode: S.mode }); $('pText').style.fontFamily = fontStack(S.font); $('prompter').hidden = false; $('prompter').scrollTop = 0; }
  function closePrompter() { clearInterval(pT); pT = null; $('pGo').textContent = 'Iniciar'; $('prompter').hidden = true; }

  // ---------- ajustes
  function openSettings() { $('sBanco').value = S.set.banco; $('sExp').value = S.set.exportDir; $('sAud').value = S.set.audioDir; $('sTema').value = S.set.tema; $('dSet').showModal(); }

  // ---------- eventos
  function wire() {
    $('bTema').onclick = toggleTheme; $('bFull').onclick = () => api.win.fullscreen(); $('bSet').onclick = openSettings;
    qa('.nv[data-sec]').forEach(b => { b.onclick = () => go(b.dataset.sec); });
    $('side').addEventListener('click', e => {
      const l = e.target.closest('[data-sl]'), s = e.target.closest('[data-sr]');
      if (l) { go('visor'); qa('[data-tab]')[1].click(); $('selLista').value = l.dataset.sl; showListItems(); } else if (s) openSong(s.dataset.sr);
    });
    $('fLista').onchange = renderLib;
    $('cUp').onclick = () => { if (S.view) { S.capo = Math.min(11, S.capo + 1); renderSheet(); } }; $('cDn').onclick = () => { if (S.view) { S.capo = Math.max(0, S.capo - 1); renderSheet(); } };
    $('cSrc').onclick = () => { if (S.view) { S.capo = S.capo === S.view.capo ? 0 : S.view.capo; renderSheet(); } };
    $('selMover').onchange = e => { if (S.view) moveSong(S.view.id, e.target.value); };
    $('listaItems').addEventListener('change', e => { const m = e.target.closest('[data-mv]'); const l = curList(); if (m && l && m.value) { const it = l.items[+m.dataset.mv]; if (it) moveSong(it.id, m.value === '__none' ? '' : m.value); } });
    $('sTema').onchange = e => setTheme(e.target.value);
    $('dSet').onclick = async e => { const b = e.target.closest('[data-pick]'); if (!b) return; const k = b.dataset.pick, p = await api.dialog.folder(S.set[k]); if (p) { S.set = await api.settings.set({ [k]: p }); openSettings(); await loadAll(); } };
    // buscador
    S.lblBuscar = $('bBuscar').textContent;
    const verFuentes = song => { if (!song || !song.fuentes) return msg('Esta canción no tiene fuentes guardadas'); const d = document.createElement('dialog'); d.innerHTML = '<textarea readonly style="width:75vw;height:70vh"></textarea><div><button class="bt">Copiar</button> <button class="bt">Cerrar</button></div>'; const t = d.firstChild, [c, x] = d.querySelectorAll('button'); t.value = song.fuentes; c.onclick = () => { t.select(); document.execCommand('copy'); msg('Fuentes copiadas'); }; x.onclick = () => d.close(); d.onclose = () => d.remove(); document.body.appendChild(d); d.showModal(); };
    $('bSrcB').onclick = () => verFuentes(S.draft); $('bSrcV').onclick = () => verFuentes(S.view);
    $('bBuscar').onclick = doSearch; $('qA').onkeydown = $('qT').onkeydown = e => { if (e.key === 'Enter') doSearch(); };
    $('bAbrir').onclick = async () => handleOpened(await api.file.open()); $('bImportar').onclick = async () => importResults(await api.import.files());
    $('tabsB').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; S.bmode = b.dataset.m; qa('#tabsB .ch').forEach(x => x.classList.toggle('on', x === b)); renderDraft(); };
    $('bFuentes').onclick = () => S.fuentes && api.shell.reveal(S.fuentes);
    $('bGuardarB').onclick = saveDraft; $('bGuardarComo').onclick = async () => { if (S.draft) { const p = await api.songs.saveAs(S.draft); if (p) msg('Guardada como: ' + p); } };
    $('bVerB').onclick = () => { if (!S.draft) return msg('No hay nada para abrir'); S.view = { ...S.draft }; go('visor'); loadPlayers(); };
    $('bOtra').onclick = () => doSearch(true);
    $('bDescartar').onclick = () => { S.draft = null; renderDraft(); };
    api.on('search:log', m => { const p = $('logPre'); p.textContent += m + '\n'; p.scrollTop = 1e9; });
    api.on('search:item', it => { const { r, song } = E.itemToSong(it, { simple: $('fSimple').checked }); if (S.otros && r.err && S.draft) return msg('No encontré nada mejor: dejo el anterior'); S.draft = song; renderDraft(); if (r.err) msg(r.err); });
    api.on('search:prog', p => { $('bBuscar').textContent = `Buscando… ${p}%`; });
    api.on('search:done', d => { $('bBuscar').textContent = S.lblBuscar; if (d && d.fuentes) { S.fuentes = d.fuentes; $('bFuentes').hidden = false; } $('bBuscar').disabled = false; msg('Búsqueda terminada: revisá el cifrado y guardalo'); });
    // banco
    qa('[data-tab]').forEach(b => { b.onclick = () => { qa('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); ['banco', 'listas', 'expl'].forEach(t => { $('tab-' + t).hidden = t !== b.dataset.tab; }); if (b.dataset.tab === 'expl') renderExpl(); }; });
    $('qLib').oninput = renderLib; $('fFav').onchange = renderLib; $('fTag').onchange = renderLib;
    $('libList').onclick = e => { const f = e.target.closest('[data-fav]'); if (f) { e.stopPropagation(); toggleFav(f.dataset.fav); return; } const o = e.target.closest('[data-open]'); if (o) openSong(o.dataset.open); };
    $('bImpFiles').onclick = async () => importResults(await api.import.files()); $('bImpDir').onclick = async () => importResults(await api.import.folder()); $('bExpFav').onclick = () => quickExport('fav');
    // explorador
    $('selDir').onchange = () => renderExpl(); $('explList').onclick = e => { const d = e.target.closest('[data-dir]'), f = e.target.closest('[data-file]'); if (d) renderExpl(d.dataset.dir); else if (f) openFile(f.dataset.file); };
    // listas
    $('selLista').onchange = showListItems;
    $('bNuevaLista').onclick = async () => { const n = await ask('Nombre de la lista'); if (n) await saveList({ formato: 'cli', version: 1, nombre: n, items: [] }); };
    $('bAddLista').onclick = async () => { const l = curList(); if (!l) return msg('Creá una lista primero'); if (!S.view) return msg('Abrí una canción primero'); if (!l.items.some(i => i.id === S.view.id)) l.items.push({ id: S.view.id, title: S.view.title, artist: S.view.artist, tono: '' }); await saveList(l); };
    $('listaItems').onclick = async e => {
      const l = curList(); if (!l) return; const up = e.target.closest('[data-up]'), dn = e.target.closest('[data-dn]'), rm = e.target.closest('[data-rm]'), o = e.target.closest('[data-open]');
      if (up) { const i = +up.dataset.up; if (i > 0) { [l.items[i - 1], l.items[i]] = [l.items[i], l.items[i - 1]]; await saveList(l); } }
      else if (dn) { const i = +dn.dataset.dn; if (i < l.items.length - 1) { [l.items[i + 1], l.items[i]] = [l.items[i], l.items[i + 1]]; await saveList(l); } }
      else if (rm) { l.items.splice(+rm.dataset.rm, 1); await saveList(l); } else if (o) openSong(o.dataset.open);
    };
    $('bExpLista').onclick = () => quickExport('list'); $('bListaComo').onclick = async () => { const l = curList(); if (l) { const p = await api.lists.saveAs(l); if (p) msg('Lista guardada: ' + p); } };
    $('bBorrarLista').onclick = async () => { const l = curList(); if (l && confirm('¿Borrar la lista "' + l.nombre + '"?')) { await api.lists.delete(l.nombre); S.lists = await api.lists.list(); renderListas(); renderSide(); fillListFilter(); fillMover(); } };
    // visor
    qa('[data-vm]').forEach(b => { b.onclick = () => { S.mode = b.dataset.vm; renderVisor(); }; });
    qa('[data-c]').forEach(b => { b.onclick = () => { S.cols = +b.dataset.c; api.settings.set({ columnas: S.cols }); renderVisor(); }; });
    $('selFont').innerHTML = FONTS.map(f => `<option>${f[0]}</option>`).join(''); $('selFont').onchange = e => { S.font = e.target.value; api.settings.set({ fuente: S.font }); renderSheet(); };
    $('bMenos').onclick = () => { S.size = Math.max(10, S.size - 2); api.settings.set({ tamano: S.size }); renderSheet(); }; $('bMas').onclick = () => { S.size = Math.min(48, S.size + 2); api.settings.set({ tamano: S.size }); renderSheet(); };
    $('tDn').onclick = () => S.view && transposeBy(-1); $('tUp').onclick = () => S.view && transposeBy(1); $('tKey').onkeydown = e => { if (e.key === 'Enter' && S.view) setKey(e.target.value); };
    $('bFav').onclick = async () => { if (!S.view) return; S.view.favorito = !S.view.favorito; updateFavBtn(); if (inBanco(S.view.id)) await persist(true); };
    $('bEditar').onclick = () => { if (!S.view) return msg('No hay canción abierta'); S.edit = S.edit === S.view.id ? null : S.view.id; S.capo = 0; if (S.edit) { S.base = { ...S.view }; window.Editor.reset(S.view.id); } renderSheet(); };
    $('bCancelar').onclick = () => { S.view = { ...S.base }; S.edit = null; renderSheet(); msg('Cambios descartados'); };
    $('bAprobar').onclick = async () => { if (!S.view) return msg('No hay canción abierta'); S.view.estado = S.view.estado === 'aprobada' ? 'borrador' : 'aprobada'; S.edit = null; await persist(); renderSheet(); };
    $('bGuardar').onclick = () => { if (!S.view) return msg('No hay canción abierta'); S.view.auto = false; S.base = { ...S.view }; persist(); };
    $('bComo').onclick = async () => { if (S.view) { const p = await api.songs.saveAs(S.view); if (p) msg('Guardada como: ' + p); } };
    $('bEdit').onclick = () => { if (!S.view) return; $('edText').value = S.view.text; $('edLetra').value = E.letraToText(S.view.letra); $('editor').hidden = !$('editor').hidden; };
    $('edOk').onclick = () => { S.view = { ...S.view, text: $('edText').value, letra: E.textToLetra($('edLetra').value) }; $('editor').hidden = true; renderSheet(); };
    $('edNo').onclick = () => { $('editor').hidden = true; };
    const addTag = async () => { const t = $('tagIn').value.trim().toLowerCase(); if (!t || !S.view) return; S.view.tags = S.view.tags || []; if (!S.view.tags.includes(t)) S.view.tags.push(t); $('tagIn').value = ''; renderTags(); if (inBanco(S.view.id)) await persist(true); };
    $('tagAdd').onclick = addTag; $('tagIn').onkeydown = e => { if (e.key === 'Enter') addTag(); };
    $('tagChips').onclick = async e => { const b = e.target.closest('[data-rmtag]'); if (!b) return; S.view.tags.splice(+b.dataset.rmtag, 1); renderTags(); if (inBanco(S.view.id)) await persist(true); };
    $('bPrompter').onclick = openPrompter; $('pClose').onclick = closePrompter;
    $('pGo').onclick = () => { if (pT) { clearInterval(pT); pT = null; $('pGo').textContent = 'Iniciar'; return; } $('pGo').textContent = 'Pausar'; pT = setInterval(() => { $('prompter').scrollTop += +$('pSpeed').value * 0.6; }, 30); };
    $('bExpCur').onclick = () => { go('export'); qa('input[name=xSrc]').forEach(r => { r.checked = r.value === 'cur'; }); };
    // exportación
    $('bExportar').onclick = () => runExport(); $('bRestaurar').onclick = () => restoreBackup();
    $('xDirBtn').onclick = async () => { const p = await api.dialog.folder($('xDir').value); if (p) { $('xDir').value = p; S.set = await api.settings.set({ exportDir: p }); } };
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closePrompter(); });
    api.on('menu', a => {
      if (a.startsWith('sec-')) go(a.slice(4)); else if (a === 'tema') toggleTheme(); else if (a === 'pantalla') api.win.fullscreen(); else if (a === 'prompter') openPrompter(); else if (a === 'ajustes') openSettings();
      else if (a === 'abrir') $('bAbrir').click(); else if (a === 'nuevo') { go('buscar'); $('qT').focus(); } else if (a === 'exportar') { go('export'); }
      else if (a === 'guardar') (S.sec === 'buscar' ? saveDraft() : $('bGuardar').click()); else if (a === 'guardar-como') (S.sec === 'buscar' ? $('bGuardarComo') : $('bComo')).click();
    });
  }

  async function init() {
    S.set = await api.settings.get(); S.font = S.set.fuente || 'Georgia'; S.size = S.set.tamano || 16; S.cols = S.set.columnas || 1; setTheme(S.set.tema || 'claro', false);
    $('players').innerHTML = playerHtml('Audio original', 'orig') + playerHtml('Pista de acompañamiento (backing track)', 'pista');
    S.pl.orig = Player($('players').children[0], 'orig'); S.pl.pista = Player($('players').children[1], 'pista');
    wire(); await loadAll(); renderDraft();
    window.__app = { S, go, openSong, runExport, importResults };
  }
  init();
})();
