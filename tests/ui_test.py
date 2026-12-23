"""Prueba de la interfaz en un navegador real (solo para desarrollo): python tests/ui_test.py  (requiere: pip install playwright && playwright install chromium)"""
import asyncio, json, base64, math, struct, os, sys, io, wave
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fx = json.load(open(os.path.join(ROOT, 'tests', 'fixtures.json'), encoding='utf8'))
buf = io.BytesIO(); w = wave.open(buf, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000)
w.writeframes(b''.join(struct.pack('<h', int(8000 * math.sin(2 * math.pi * 440 * i / 8000))) for i in range(8000 * 4))); w.close()
WAV = base64.b64encode(buf.getvalue()).decode()
MOCK = """
(() => {
  const db = { songs: [], lists: [], set: { tema: 'claro', banco: '/tmp/banco', exportDir: '/tmp/exp', audioDir: '/tmp/aud', fuente: 'Georgia', tamano: 16, columnas: 1 }, calls: [] };
  window.__db = db; const bus = {};
  const wav = Uint8Array.from(atob(%s), c => c.charCodeAt(0));
  window.api = { desktop: true, on: (ch, cb) => { (bus[ch] = bus[ch] || []).push(cb); },
    settings: { get: async () => ({ ...db.set }), set: async p => { Object.assign(db.set, p); return { ...db.set }; } },
    songs: { list: async () => db.songs.map(s => ({ ...s })), save: async s => { const c = Engine.canOf(s), i = db.songs.findIndex(x => x.id === s.id); i < 0 ? db.songs.push(c) : db.songs[i] = c; return 'ok'; }, delete: async id => { db.songs = db.songs.filter(s => s.id !== id); return true; }, saveAs: async () => '/tmp/x.can' },
    lists: { list: async () => db.lists.map(l => ({ ...l })), save: async l => { const i = db.lists.findIndex(x => x.nombre === l.nombre); i < 0 ? db.lists.push(l) : db.lists[i] = l; return 'ok'; }, delete: async n => { db.lists = db.lists.filter(l => l.nombre !== n); return true; }, saveAs: async () => '/tmp/x.cli' },
    file: { open: async () => null, read: async () => null }, import: { files: async () => null, folder: async () => null },
    backup: { make: async o => { db.calls.push(['backup', o]); return { path: '/tmp/exp/backup.zip', canciones: db.songs.length, listas: db.lists.length, audios: 0 }; }, restore: async () => ({ canciones: 1, listas: 0, audios: 0 }) },
    dialog: { folder: async () => null, audio: async () => URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })) },
    explorer: { list: async () => [] }, shell: { reveal: async () => true }, win: { fullscreen: async () => true },
    search: { run: async ({ queries, opts }) => { db.calls.push(['search', queries, opts]); setTimeout(() => { (bus['search:log'] || []).forEach(f => f('buscando…')); (bus['search:item'] || []).forEach(f => f(window.__fixtureItem)); (bus['search:done'] || []).forEach(f => f({})); }, 100); return { ok: true }; } },
    export: { run: async p => { db.calls.push(['export', p.formats, p.groupName, p.songs.length, p.opts]); return ['/tmp/exp/' + (p.groupName || 'x') + '.pdf']; } } };
})();
""" % json.dumps(WAV)
item = {'title': 'Thank You', 'artist': 'Dido', 'tone': 'orig', 'bpm': '80', 'origKey': 'G#m', 'notes': ['n'], 'sources': [{'site': x['name'], 'text': x['text']} for x in fx['dido']]}
async def main():
    ok = lambda c, m: (print(('OK   ' if c else 'FALLA ') + m), c or sys.exit(1))
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context(viewport={'width': 1400, 'height': 950}, bypass_csp=True)).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.add_init_script(MOCK); await pg.add_init_script('window.__fixtureItem=%s' % json.dumps(item))
        await pg.goto('file://' + os.path.join(ROOT, 'src/renderer/index.html')); await pg.wait_for_timeout(300)
        # tema global
        await pg.click('#bTema'); ok(await pg.evaluate("document.documentElement.dataset.theme") == 'oscuro' and await pg.evaluate("__db.set.tema") == 'oscuro', 'tema oscuro global y guardado')
        await pg.click('#bTema')
        # buscador
        await pg.fill('#qT', 'Thank You'); await pg.fill('#qA', 'Dido'); await pg.click('#bBuscar'); await pg.wait_for_function("document.querySelector('#prevBox').textContent.includes('FORMA')")
        ok('Intro - A - Intro (instrumental) - A - B' in await pg.inner_text('#prevBox'), 'buscador arma el cifrado con la forma')
        ok(await pg.evaluate("__db.calls.find(c=>c[0]=='search')[1][0].title") == 'Thank You', 'consulta de búsqueda correcta')
        await pg.fill('#qA', ''); await pg.click('#bBuscar'); await pg.wait_for_timeout(300); ok(await pg.evaluate("__db.calls.filter(c=>c[0]=='search').pop()[1][0].artist") == '', 'busca aunque falte el artista')
        await pg.fill('#qT', ''); await pg.fill('#qA', ''); await pg.click('#bBuscar'); await pg.wait_for_timeout(100); ok(await pg.evaluate("__db.calls.filter(c=>c[0]=='search').length") == 2, 'sin nada escrito no busca')
        await pg.fill('#qT', 'Thank You'); await pg.fill('#qA', 'Dido')
        await pg.click('[data-m="letra"]'); ok('lyric' in await pg.inner_text('#prevBox'), 'vista solo letra')
        await pg.click('#bGuardarB'); await pg.wait_for_timeout(200); ok(await pg.evaluate("__db.songs.length") == 1, 'guardar en el banco')
        # visor
        ok('Thank You' in await pg.inner_text('#sideRecent'), 'barra izquierda: últimos cifrados')
        await pg.click('[data-sec=visor]'); await pg.click('#libList [data-open]'); await pg.wait_for_selector('#sheet .sec')
        await pg.wait_for_selector('#cSrc:not([hidden])'); await pg.click('#cSrc'); ok('formas en Em' in await pg.inner_text('#cInfo') and 'Em (capo 4)' in await pg.inner_text('#sheet'), 'versión con capo (formas en Em)'); await pg.click('#cSrc'); ok(await pg.inner_text('#cInfo') == '', 'versión sin capo (tono real)')
        await pg.select_option('#selFont', 'Verdana'); ok('Verdana' in await pg.evaluate("document.getElementById('sheet').style.fontFamily"), 'tipo de letra')
        await pg.click('[data-c="2"]'); ok(await pg.evaluate("document.getElementById('sheet').style.columnCount") == '2', 'columnas')
        k0 = await pg.input_value('#tKey'); await pg.click('#tUp'); k1 = await pg.input_value('#tKey'); ok(k0 == 'G#m' and k1 == 'Am', 'transponer +1 (G#m → Am)')
        await pg.fill('#tagIn', 'En vivo'); await pg.click('#tagAdd'); await pg.click('#bFav'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("__db.songs[0].tags.includes('en vivo') && __db.songs[0].favorito"), 'etiqueta y favorito guardados')
        await pg.click('[data-vm="letra+cifrado"]'); ok('lyric' in await pg.inner_text('#sheet'), 'cifrado y letra')
        # buscador interno y filtros
        await pg.fill('#qLib', 'zzz'); ok('No hay' in await pg.inner_text('#libList'), 'buscador interno sin resultados'); await pg.fill('#qLib', 'dido'); ok('Thank' in await pg.inner_text('#libList'), 'buscador interno encuentra')
        await pg.check('#fFav'); ok('Thank' in await pg.inner_text('#libList'), 'filtro favoritos'); await pg.select_option('#fTag', 'en vivo'); ok('Thank' in await pg.inner_text('#libList'), 'filtro por etiqueta')
        # listas y exportación rápida
        await pg.click('[data-tab=listas]'); await pg.click('#bNuevaLista'); await pg.fill('#nIn', 'Sábado'); await pg.click('#dName button[value=ok]'); await pg.wait_for_timeout(200)
        await pg.click('#bAddLista'); await pg.wait_for_timeout(200); ok(await pg.evaluate("__db.lists[0].items.length") == 1, 'lista .cli con la canción')
        ok('Sábado' in await pg.inner_text('#sideLists'), 'barra izquierda: listas')
        await pg.click('#bNuevaLista'); await pg.fill('#nIn', 'Ensayo'); await pg.click('#dName button[value=ok]'); await pg.wait_for_timeout(200)
        await pg.select_option('#selMover', 'Ensayo'); await pg.wait_for_timeout(300); ok(await pg.evaluate("__db.lists.find(l=>l.nombre=='Sábado').items.length") == 0 and await pg.evaluate("__db.lists.find(l=>l.nombre=='Ensayo').items.length") == 1, 'cambiar un cifrado de lista')
        await pg.select_option('#selMover', ''); await pg.wait_for_timeout(300); ok(await pg.evaluate("__db.lists.every(l=>l.items.length==0)") and await pg.evaluate("__db.songs.length") == 1, 'pasar un cifrado a (sin lista)')
        await pg.select_option('#selMover', 'Sábado'); await pg.wait_for_timeout(300)
        await pg.click('[data-tab=banco]'); await pg.select_option('#fLista', '__none'); ok('No hay' in await pg.inner_text('#libList'), 'filtro: sin lista'); await pg.select_option('#fLista', 'Sábado'); ok('Thank' in await pg.inner_text('#libList'), 'filtro por lista'); await pg.select_option('#fLista', '')
        await pg.click('[data-tab=listas]'); await pg.select_option('#selLista', 'Sábado'); await pg.click('#bExpLista'); await pg.wait_for_timeout(300); ex = await pg.evaluate("__db.calls.filter(c=>c[0]=='export').pop()")
        ok(ex[1] == ['pdf', 'cli'] and ex[2] == 'Sábado', 'exportar lista (acceso directo)')
        await pg.click('[data-sec=visor]'); await pg.click('[data-tab=banco]'); await pg.click('#bExpFav'); await pg.wait_for_timeout(300); ex = await pg.evaluate("__db.calls.filter(c=>c[0]=='export').pop()")
        ok(ex[2] == 'Favoritos' and ex[3] == 1, 'exportar favoritos (acceso directo)')
        await pg.click('[data-sec=export]'); await pg.check('input[name=xSrc][value=fav]'); await pg.select_option('#xCapo', 'ambas'); await pg.click('#bExportar'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("__db.calls.filter(c=>c[0]=='export').pop()[3]") == 2, 'exportar ambas versiones (con y sin capo)')
        # audio: dos pistas, velocidad, tono, bucle
        await pg.click('[data-sec=visor]'); await pg.click('#players [data-key=orig] [data-a=open]'); await pg.wait_for_function("document.querySelector('[data-key=orig] [data-a=time]').textContent.includes('0:04')")
        await pg.click('#players [data-key=pista] [data-a=open]'); await pg.wait_for_function("document.querySelector('[data-key=pista] [data-a=time]').textContent.includes('0:04')"); ok(True, 'dos audios cargados (original y pista)')
        await pg.evaluate("(()=>{const r=document.querySelector('[data-key=orig] [data-a=speed]');r.value=50;r.dispatchEvent(new Event('input',{bubbles:true}))})()")
        ok(await pg.evaluate("__app.S.pl.orig.el.playbackRate") == 0.5 and await pg.evaluate("__app.S.pl.orig.el.preservesPitch"), 'velocidad 50% manteniendo el tono')
        await pg.click('#players [data-key=orig] [data-a=up]'); ok(not await pg.evaluate("__app.S.pl.orig.el.preservesPitch") and abs(await pg.evaluate("__app.S.pl.orig.el.playbackRate") - 0.5 * 2 ** (1 / 12)) < 1e-6, 'cambiar tono +1 semitono')
        await pg.evaluate("(()=>{const r=document.querySelector('[data-key=orig] [data-a=speed]');r.value=100;r.dispatchEvent(new Event('input',{bubbles:true}))})()")
        await pg.click('#players [data-key=orig] [data-a=dn]')
        await pg.evaluate("(()=>{const a=__app.S.pl.orig.el;a.currentTime=0.5})()"); await pg.click('#players [data-key=orig] [data-a=setA]')
        await pg.evaluate("__app.S.pl.orig.el.currentTime=1.2"); await pg.click('#players [data-key=orig] [data-a=setB]'); await pg.check('#players [data-key=orig] [data-a=loop]')
        await pg.evaluate("__app.S.pl.orig.el.currentTime=0.6"); await pg.click('#players [data-key=orig] [data-a=play]'); await pg.wait_for_timeout(3000)
        t = await pg.evaluate("__app.S.pl.orig.el.currentTime"); ok(0.4 <= t <= 1.35, 'bucle A–B se mantiene (t=%.2f)' % t)
        await pg.click('#players [data-key=orig] [data-a=play]')
        # seguimiento de la letra con la música
        await pg.evaluate("__app.S.pl.orig.el.currentTime=0.7"); await pg.select_option('#players [data-key=orig] [data-a=part]', 'A'); await pg.click('#players [data-key=orig] [data-a=mark]')
        await pg.evaluate("__app.S.pl.orig.el.currentTime=0.9"); await pg.wait_for_timeout(400); ok(await pg.locator('#sheet .sec.now').count() == 1, 'seguimiento: parte resaltada en la hoja')
        # exportación: backup general
        await pg.click('[data-sec=export]'); await pg.check('input[name=xSrc][value=all]'); await pg.check('#xAud'); await pg.click('#bExportar'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("__db.calls.filter(c=>c[0]=='backup').pop()[1].audios") is True and 'backup.zip' in await pg.inner_text('#xOut'), 'exportar todo el proyecto (backup con audios)')
        # importar
        await pg.evaluate("__app.importResults([{kind:'text',name:'Mi texto',text:%s},{kind:'cli',list:{formato:'cli',version:1,nombre:'Importada',items:[]}}])" % json.dumps('[Intro]\nC G Am F\n\n[Verse 1]\nC G\nuna\nAm F\ndos\n'))
        await pg.wait_for_timeout(400); ok(await pg.evaluate("__db.songs.length") == 2 and await pg.evaluate("__db.lists.length") == 3, 'importar texto y lista')
        await pg.screenshot(path='/tmp/ui_final.png'); ok(not errs, 'sin errores de JavaScript ' + str(errs)); await b.close()
asyncio.run(main())
