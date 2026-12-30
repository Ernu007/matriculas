import test from 'node:test';
import assert from 'node:assert/strict';
import { limpa, codifica, descodifica, telefone, mt, primeiroPagamento, mensagem, linkZap } from '../comum.js';

const base = {
  tipo: 'escola', nome: 'Colégio Exemplo', zap: '87 000 0000', zona: 'Matola', taxa: '1.500', cor: 'verde',
  transporte: true, classes: [{ n: '1ª classe', p: 1700 }, { n: '2ª classe', p: null }], docs: ['BI ou cédula', '3 fotos'],
};
const ficha = { classe: '1ª classe', aluno: 'Ana', nascimento: '2020-03-05', situacao: 'Aluno novo', encarregado: 'Rui', contacto: '840000000', transporte: false, docs: [0] };

test('telefone aceita os formatos usados em Moçambique e recusa o resto', () => {
  for (const v of ['87 000 0000', '+258 870000000', '00258870000000', '258870000000']) assert.equal(telefone(v), '258870000000');
  for (const v of ['', '12345', '21 300 000', '+351 912345678', '890000000']) assert.equal(telefone(v), '');
});
test('o link guarda e devolve os mesmos dados, com acentos', () => {
  assert.deepEqual(descodifica(codifica(base)), limpa(base));
  assert.match(codifica(base), /^[\w-]+$/);
});
test('link estragado não rebenta a página', () => {
  for (const v of ['', 'abc', '%%%', btoa('[9]'), btoa('null')]) assert.equal(descodifica(v), null);
});
test('limpa corta excessos e valores maus', () => {
  const x = limpa({ tipo: '__proto__', cor: 'constructor', nome: 'a'.repeat(500), taxa: '-5', classes: [{ n: '' }, { n: 'x', p: 'abc' }] });
  assert.equal(x.tipo, 'escola'); assert.equal(x.cor, 'azul'); assert.equal(x.nome.length, 60);
  assert.equal(x.taxa, null); assert.deepEqual(x.classes, [{ n: 'x', p: null }]);
});
test('dinheiro', () => { assert.equal(mt(1500), '1.500 MT'); assert.equal(mt(0), '0 MT'); assert.equal(mt(1234567), '1.234.567 MT'); });
test('o total só aparece quando os dois valores existem', () => {
  const d = limpa(base);
  assert.equal(primeiroPagamento(d, d.classes[0]), 3200);
  assert.equal(primeiroPagamento(d, d.classes[1]), null);
  assert.equal(primeiroPagamento({ ...d, taxa: null }, d.classes[0]), null);
});
test('mensagem para a secretaria', () => {
  const m = mensagem(limpa(base), ficha);
  for (const s of ['Colégio Exemplo', '1ª classe', 'Ana', '05/03/2020', 'Rui', '84 000 0000', 'Transporte: não', 'Já tenho: BI ou cédula', 'Falta: 3 fotos', 'Total: 3.200 MT']) assert.ok(m.includes(s), s);
  assert.ok(!mensagem(limpa(base), { ...ficha, classe: '2ª classe' }).includes('Total'));
  assert.equal(decodeURIComponent(linkZap('258870000000', m).split('text=')[1]), m);
});
test('preços escritos de várias formas', () => {
  const casos = { '1.500': 1500, '1 500 MT': 1500, '1500,00': 1500, '1.500,00 MT': 1500, '1500.50': 1501, '1700mzn': 1700, '0': 0, '1.234.567': 1234567 };
  for (const [v, n] of Object.entries(casos)) assert.equal(limpa({ taxa: v }).taxa, n, v);
  for (const v of ['', null, undefined, 'abc', '-3', '1e9']) assert.equal(limpa({ taxa: v }).taxa, null, String(v));
});
