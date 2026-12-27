'use strict';
/* Moteur d'argent fictif. Règles seulement, aucun affichage.
   Tout est écrit dans un journal (moves) ; les soldes se calculent depuis ce journal,
   ils ne sont jamais stockés, donc ils ne peuvent pas se contredire. Montants entiers en euros. */
globalThis.Argent = (() => {
  const ACCOUNTS = ['client', 'protege', 'artisan', 'banque'];
  const fail = message => { throw new Error(message); };
  const whole = n => Number.isInteger(n) && n > 0;

  const create = opening => ({ opening, moves: [] });

  const balance = (book, account) => book.moves.reduce(
    (t, m) => t + (m.to === account ? m.amount : 0) - (m.from === account ? m.amount : 0),
    account === 'client' ? book.opening : 0);

  const reservation = (book, project) => book.moves.find(m => m.kind === 'reserve' && m.project === project);
  const out = (book, test) => book.moves.reduce((t, m) => t + (m.from === 'protege' && test(m) ? m.amount : 0), 0);

  /* Ce qui reste protégé pour une étape, puis pour un chantier entier */
  const stageHeld = (book, project, stage) => {
    const r = reservation(book, project);
    return r ? (r.split[stage] || 0) - out(book, m => m.project === project && m.stage === stage) : 0;
  };
  const held = (book, project) => {
    const r = reservation(book, project);
    return r ? r.amount - out(book, m => m.project === project) : 0;
  };
  const received = (book, project) => out(book, m => m.project === project && m.to === 'artisan');

  function write(book, move) {
    if (!whole(move.amount)) fail('Montant invalide');
    if (balance(book, move.from) < move.amount) fail('Solde insuffisant');
    const full = { ref: 'JAL-' + (1001 + book.moves.length), ...move };
    book.moves.push(full);
    return full;
  }

  /* Client vers compte protégé, pour tout le devis */
  function reserve(book, { project, split, date, method }) {
    if (reservation(book, project)) fail('Fonds déjà réservés');
    if (!split.length || !split.every(whole)) fail('Montant invalide');
    return write(book, { kind: 'reserve', from: 'client', to: 'protege', amount: split.reduce((a, b) => a + b, 0), project, split: [...split], date, method });
  }

  /* Compte protégé vers artisan, pour une étape validée */
  function release(book, { project, stage, date }) {
    const amount = stageHeld(book, project, stage);
    if (!amount) fail('Rien à libérer pour cette étape');
    return write(book, { kind: 'release', from: 'protege', to: 'artisan', amount, project, stage, date });
  }

  /* Partage accepté par les deux : une part à l'artisan, le reste rendu au client */
  function settle(book, { project, stage, artisan, client, date }) {
    const amount = stageHeld(book, project, stage);
    if (!amount) fail('Rien à partager pour cette étape');
    if (![artisan, client].every(n => Number.isInteger(n) && n >= 0) || artisan + client !== amount) fail('Le partage ne correspond pas au montant');
    const base = { from: 'protege', project, stage, date };
    return [
      artisan && write(book, { ...base, kind: 'release', to: 'artisan', amount: artisan, shared: true }),
      client && write(book, { ...base, kind: 'refund', to: 'client', amount: client, shared: true })
    ].filter(Boolean);
  }

  /* Solde Jalon de l'artisan vers sa banque */
  const withdraw = (book, { amount, date }) => write(book, { kind: 'withdraw', from: 'artisan', to: 'banque', amount, date });

  return { ACCOUNTS, create, balance, held, stageHeld, received, reserve, release, settle, withdraw };
})();
