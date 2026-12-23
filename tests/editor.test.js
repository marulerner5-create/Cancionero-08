const a=require('assert'),E=require('../src/renderer/engine.js'),D=require('../src/renderer/editor.js');
const t='Forma: A\n\nA\n||: G#m - E | F# | B - F# - G#m | x3 | E - G#m | E :||';
a.strictEqual(D.write(D.read(t.split('\n')[3])),t.split('\n')[3]);
const n=D.apply(t,'set',3,1,'F#m');a(n.includes('| F#m |'));
a(D.apply(t,'add',3,0).includes('- E | % |'));
a(D.apply(t,'xn',3,0,'2').endsWith(':|| X2'));
const m=E.model({text:n,letra:[]});a.strictEqual(m.secs[0].bars.length,5);a.strictEqual(m.secs[0].bars[2].m,'x3');
console.log('editor.test.js: OK');
