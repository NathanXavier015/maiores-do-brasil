import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ler, gravar } from '../js/armazenamento.js';

function comArmazenamento(valor, fn) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', valor);
  try { fn(); } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
}

const quebra = () => { throw new Error('bloqueado'); };

test('armazenamento com métodos que lançam erro: gravar → false, ler → null', () => {
  comArmazenamento({ configurable: true, value: { getItem: quebra, setItem: quebra, removeItem: quebra } }, () => {
    assert.equal(gravar('mdb-atual', { nome: 'x' }), false);
    assert.equal(ler('mdb-atual'), null);
  });
});

test('armazenamento cujo acesso ao localStorage lança erro', () => {
  comArmazenamento({ configurable: true, get: quebra }, () => {
    assert.equal(gravar('mdb-atual', 1), false);
    assert.equal(ler('mdb-atual'), null);
  });
});

test('ida e volta em JSON; chave ausente ou texto inválido dá null', () => {
  const dados = new Map();
  const falso = { getItem: (k) => (dados.has(k) ? dados.get(k) : null), setItem: (k, v) => dados.set(k, v) };
  comArmazenamento({ configurable: true, value: falso }, () => {
    assert.equal(ler('mdb-salvas'), null);
    assert.equal(gravar('mdb-salvas', { a: { b: 1 } }), true);
    assert.deepEqual(ler('mdb-salvas'), { a: { b: 1 } });
    dados.set('mdb-atual', '{quebrado');
    assert.equal(ler('mdb-atual'), null);
  });
});
