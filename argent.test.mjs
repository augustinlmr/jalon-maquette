// Lancer : node --test projects/jalon/argent.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './argent.js';

const A = globalThis.Argent;
const sum = b => A.ACCOUNTS.reduce((t, a) => t + A.balance(b, a), 0);
const paid = () => { const b = A.create(20000); A.reserve(b, { project: 1, split: [900, 1900, 2000] }); return b; };

test('réserver déplace le devis entier vers le compte protégé', () => {
  const b = paid();
  assert.equal(A.balance(b, 'client'), 15200);
  assert.equal(A.balance(b, 'protege'), 4800);
  assert.equal(A.balance(b, 'artisan'), 0);
  assert.equal(A.stageHeld(b, 1, 1), 1900);
});

test('solde insuffisant : refus et rien ne bouge', () => {
  const b = A.create(1000);
  assert.throws(() => A.reserve(b, { project: 1, split: [600, 600] }), /insuffisant/);
  assert.equal(b.moves.length, 0);
  assert.equal(A.balance(b, 'client'), 1000);
});

test('impossible de payer deux fois le même chantier', () => {
  const b = paid();
  assert.throws(() => A.reserve(b, { project: 1, split: [10] }), /déjà/);
  assert.equal(A.balance(b, 'protege'), 4800);
});

test('impossible de libérer deux fois une étape, ou une étape inconnue', () => {
  const b = paid();
  A.release(b, { project: 1, stage: 0 });
  assert.throws(() => A.release(b, { project: 1, stage: 0 }));
  assert.throws(() => A.release(b, { project: 1, stage: 9 }));
  assert.throws(() => A.release(b, { project: 2, stage: 0 }));
  assert.equal(A.balance(b, 'artisan'), 900);
});

test('le partage doit tomber juste', () => {
  const b = paid();
  assert.throws(() => A.settle(b, { project: 1, stage: 2, artisan: 1500, client: 600 }));
  assert.throws(() => A.settle(b, { project: 1, stage: 2, artisan: 2100, client: -100 }));
  assert.throws(() => A.settle(b, { project: 1, stage: 2, artisan: 1500.5, client: 499.5 }));
  assert.equal(A.stageHeld(b, 1, 2), 2000);
  A.settle(b, { project: 1, stage: 2, artisan: 1500, client: 500 });
  assert.equal(A.stageHeld(b, 1, 2), 0);
  assert.equal(A.balance(b, 'client'), 15700);
  assert.equal(A.received(b, 1), 1500);
  assert.throws(() => A.settle(b, { project: 1, stage: 2, artisan: 0, client: 2000 }));
});

test('un partage peut tout donner à une seule partie', () => {
  const b = paid();
  assert.equal(A.settle(b, { project: 1, stage: 0, artisan: 0, client: 900 }).length, 1);
  assert.equal(A.balance(b, 'client'), 16100);
});

test('l’artisan ne vire que ce qu’il a', () => {
  const b = paid();
  assert.throws(() => A.withdraw(b, { amount: 1 }), /insuffisant/);
  A.release(b, { project: 1, stage: 0 });
  assert.throws(() => A.withdraw(b, { amount: 901 }), /insuffisant/);
  assert.throws(() => A.withdraw(b, { amount: 0 }), /invalide/);
  A.withdraw(b, { amount: 900 });
  assert.equal(A.balance(b, 'banque'), 900);
});

test('parcours complet : le total ne change jamais et le chantier finit à zéro', () => {
  const b = A.create(20000);
  const same = () => { assert.equal(sum(b), 20000); A.ACCOUNTS.forEach(a => assert.ok(A.balance(b, a) >= 0)); };
  A.reserve(b, { project: 1, split: [900, 1900, 2000] }); same();
  A.reserve(b, { project: 2, split: [500] }); same();
  A.release(b, { project: 1, stage: 0 }); same();
  A.settle(b, { project: 1, stage: 1, artisan: 1200, client: 700 }); same();
  A.release(b, { project: 1, stage: 2 }); same();
  A.withdraw(b, { amount: 4100 }); same();
  assert.equal(A.held(b, 1), 0);
  assert.equal(A.held(b, 2), 500);
  assert.equal(new Set(b.moves.map(m => m.ref)).size, b.moves.length);
});
