'use strict';
/* Visite guidée : un encadré en bas de l'écran suit ce que la personne fait vraiment.
   Une étape se valide quand l'action est faite, pas quand on clique sur « suivant ». */
const Visite = (() => {
  const ID = 2;
  const job = () => find(ID);
  const STEPS = [
    { role: 'particulier', hash: 'chantier/2', target: '[data-do=accept]', title: 'Acceptez le devis',
      text: 'Vous êtes le client. L’artisan propose 4 800 €, en 3 étapes.', done: () => job().status !== 'devis' },
    { role: 'particulier', hash: 'chantier/2', target: '[data-do=pay]', title: 'Mettez l’argent à l’abri',
      text: 'Payez avec de l’argent fictif. Il ne va pas chez l’artisan.', done: () => ['actif', 'fini'].includes(job().status) },
    { role: 'particulier', hash: 'argent', target: '.circuit .main', title: 'Regardez où est l’argent',
      text: 'Il est sur le compte protégé : ni à vous, ni à l’artisan.', done: () => db.tourSeen, ok: 'C’est vu' },
    { role: 'artisan', hash: 'chantier/2', target: '[data-do=submit]', title: 'Terminez la première étape',
      text: 'Vous êtes l’artisan. L’argent est là, vous travaillez serein.', done: () => !['todo', 'doing'].includes(job().stages[0].state) },
    { role: 'particulier', hash: 'chantier/2', target: '[data-do=approve]', title: 'Validez l’étape',
      text: 'De nouveau client. Votre accord libère 900 €, pas plus.', done: () => closed(job().stages[0]) },
    { role: 'artisan', hash: 'argent', target: '[data-do=withdraw]', title: 'L’artisan est payé',
      text: 'L’argent est arrivé sur son solde. Virez-le vers sa banque.',
      done: () => { const m = db.book.moves; return m.slice(m.findIndex(x => x.project === ID && x.stage === 0) + 1).some(x => x.kind === 'withdraw'); } }
  ];
  let last = null;
  const active = () => Number.isInteger(db.tour);
  const here = s => role() === s.role && location.hash === '#' + s.hash;

  function card() {
    if (!active() || !job()) return '';
    while (db.tour < STEPS.length && STEPS[db.tour].done()) db.tour++;
    const s = STEPS[db.tour], fresh = last !== db.tour ? ' fresh' : '';
    last = db.tour;
    const box = (count, title, text, button) => `<section class="tour${fresh}" aria-label="Visite guidée" aria-live="polite">
      <div class="tour-dots" aria-hidden="true">${STEPS.map((_, i) => `<i class="${i < db.tour ? 'past' : i === db.tour ? 'now' : ''}"></i>`).join('')}</div>
      <button class="tour-close" data-do="tour-stop" aria-label="Quitter la visite">×</button>
      <small>${count}</small><b>${title}</b><p>${text}</p>${button}</section>`;
    if (!s) return box('Visite terminée', 'Et s’ils ne sont pas d’accord ?', 'Côté client, ouvrez « Rénovation appartement Nantes » et touchez « Contester ».',
      '<div class="btns"><button class="btn btn-lime" data-do="tour-dispute">Essayer</button><button class="btn btn-dim" data-do="tour-stop">Terminer</button></div>');
    const go = here(s) ? (s.ok ? `<button class="btn btn-lime" data-do="tour-seen">${s.ok}</button>` : '')
      : `<button class="btn btn-lime" data-do="tour-go">${role() === s.role ? 'M’y emmener' : s.role === 'artisan' ? 'Passer côté artisan' : 'Passer côté client'}</button>`;
    return box(`Étape ${db.tour + 1} sur ${STEPS.length}`, s.title, s.text, go);
  }

  /* Fait ressortir le bouton à toucher */
  function glow(moved) {
    const s = active() && STEPS[db.tour];
    const el = s && here(s) && $(s.target, $('#view'));
    if (!el) return;
    el.classList.add('glow');
    if (moved) el.scrollIntoView({ block: 'nearest' });
  }

  function open(r, hash) {
    db.user.role = r;
    dlg.close();
    save();
    if (location.hash === '#' + hash) render(); else location.hash = hash;
  }
  function offer() {
    db.toured = true;
    save();
    modal(`<h2 id="dlg-title">Visite guidée</h2><p>6 étapes, 2 minutes. Vous jouez le client puis l’artisan, avec de l’argent fictif.</p>
      <p class="quote">La démo repart de zéro au début de la visite.</p>
      <div class="form"><button class="btn btn-lime" data-do="tour-start">Commencer</button><button class="btn btn-grey" data-do="close">Explorer seul</button></div>`);
  }
  const actions = {
    'tour-offer'() { offer(); },
    'tour-start'() { const user = db.user; db = seed(); db.user = user; db.toured = true; db.tour = 0; last = null; open('particulier', 'chantier/2'); },
    'tour-go'() { const s = STEPS[db.tour]; if (s) open(s.role, s.hash); },
    'tour-seen'() { db.tourSeen = true; commit(); },
    'tour-stop'() { db.tour = null; commit(); },
    'tour-dispute'() { db.tour = null; open('particulier', 'chantier/1'); }
  };
  return { card, glow, offer, actions };
})();
