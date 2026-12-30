import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { limpa } from '../comum.js';

const pasta = new URL('../casas/', import.meta.url);
for (const f of readdirSync(pasta).filter((x) => x.endsWith('.json'))) {
  test(`${f} abre sem perder dados`, () => {
    const { proposta, ...cru } = JSON.parse(readFileSync(new URL(f, pasta), 'utf8'));
    assert.deepEqual(limpa(cru), { ...cru });
    assert.ok(cru.nome && cru.zap && cru.classes.length);
    assert.equal(new Set(cru.classes.map((c) => c.n)).size, cru.classes.length, 'classes repetidas');
    assert.ok(proposta === true || proposta === undefined);
  });
}
