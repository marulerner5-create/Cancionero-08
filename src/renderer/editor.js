// Editor de compases: trabaja sobre el texto del cifrado y solo reescribe la línea tocada.
(function (root) {
  const RX = /^\s*(\|\|:|\|\||\|)?\s*(.*?)\s*(?:(:\|\||\|\||\|)\s*(?:[xX](\d+))?)?\s*$/;
  const read = l => { const m = l.match(RX); return { pre: m[1] || '||', bars: m[2].split('|').map(b => b.trim()).filter(Boolean), suf: m[3] || '||', n: m[4] || '' }; };
  const write = o => `${o.pre} ${o.bars.join(' | ')} ${o.suf}${o.n ? ' X' + o.n : ''}`;
  function apply(text, op, li, bi, val) {
    const ls = text.split('\n');
    if (op === 'forma') { const i = ls.findIndex(l => /^forma:/i.test(l)); ls[i < 0 ? 0 : i] = (i < 0 ? 'Forma: ' + val + '\n' + ls[0] : 'Forma: ' + val); return ls.join('\n'); }
    if (op === 'parte') return text.replace(/\s+$/, '') + `\n\n${val}\n|| % ||`;
    const o = read(ls[li]);
    if (op === 'set') o.bars[bi] = String(val).replace(/\|/g, ' ').trim() || '%';
    if (op === 'add') o.bars.splice(bi + 1, 0, '%');
    if (op === 'del') o.bars.splice(bi, 1);
    if (op === 'rep') { const on = o.pre === '||:' || o.suf === ':||'; o.pre = on ? '||' : '||:'; o.suf = on ? '||' : ':||'; if (on) o.n = ''; }
    if (op === 'xn') { o.n = String(val).replace(/\D/g, ''); if (o.n) { o.pre = '||:'; o.suf = ':||'; } }
    if (o.bars.length) ls[li] = write(o); else ls.splice(li, 1);
    return ls.join('\n');
  }
  const undo = {};
  let undoNow = null;
  if (typeof document !== 'undefined') document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z' || !undoNow || !document.querySelector('#sheet .ed')?.offsetParent) return;
    const a = document.activeElement; if (a && a.tagName === 'INPUT' && a.value !== a.defaultValue) return;
    e.preventDefault(); undoNow();
  });
  const reset = id => { delete undo[id]; };
  function mount(el, song, change) {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const hist = undo[song.id] = undo[song.id] || [];
    const ls = song.text.split('\n'), forma = (ls.find(l => /^forma:/i.test(l)) || '').replace(/^forma:\s*/i, '');
    el.innerHTML = `<div class="ed"><div class="rw"><button class="bt" data-op="undo">Deshacer (Ctrl+Z)</button><button class="bt" data-op="parte">+ Parte</button><span class="mu">% = repite el compás anterior · x3 como compás = repite el grupo</span></div>
      <label>Forma <input data-op="forma" value="${esc(forma)}"></label>` + ls.map((l, li) => {
      if (/^forma:/i.test(l) || !l.trim()) return '';
      if (!l.includes('|')) return `<b>${esc(l)}</b>`;
      const o = read(l);
      return `<div class="rw" data-li="${li}">` + o.bars.map((b, bi) => `<span class="edb" data-bi="${bi}"><input data-op="set" value="${esc(b)}" aria-label="Compás ${bi + 1}" class="${b.includes('*') ? 'd' : b.includes('~') ? 'o' : ''}"><button data-op="add" title="Agregar compás después">+</button><button data-op="del" title="Borrar compás">−</button>${/[*~]/.test(b) ? '<button data-op="ok" title="Acorde confirmado">✓</button>' : ''}</span>`).join('') +
        `<button class="bt" data-op="rep">||: :||</button><label>X <input data-op="xn" value="${o.n}" size="2"></label></div>`;
    }).join('') + '</div>';
    const run = (t, val) => {
      const op = t.dataset.op, li = +t.closest('[data-li]')?.dataset.li, bi = +t.closest('[data-bi]')?.dataset.bi;
      if (op === 'undo') { if (hist.length) change(hist.pop()); return; }
      let next;
      if (op === 'ok') next = apply(song.text, 'set', li, bi, read(ls[li]).bars[bi].replace(/[*~]/g, ''));
      else if (op === 'parte') { const used = ls.filter(l => /^[A-F]´*/.test(l)).map(l => l[0]); next = apply(song.text, op, 0, 0, ['A', 'B', 'C', 'D', 'E', 'F'].find(x => !used.includes(x)) || 'Z'); }
      else next = apply(song.text, op, li, bi, val);
      if (next !== song.text) { hist.push(song.text); change(next); }
    };
    undoNow = () => { if (hist.length) change(hist.pop()); };
    el.querySelectorAll('button[data-op]').forEach(b => b.onclick = () => run(b));
    el.querySelectorAll('input[data-op]').forEach(i => i.onchange = () => run(i, i.value));
  }
  root.Editor = { read, write, apply, mount, reset };
  if (typeof module !== 'undefined') module.exports = root.Editor;
})(typeof window !== 'undefined' ? window : globalThis);
