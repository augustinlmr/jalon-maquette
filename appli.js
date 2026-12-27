'use strict';
/* Démo cliquable. Aucune donnée n'est envoyée : tout reste dans le navigateur. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const euro = n => n.toLocaleString('fr-FR').replace(/\s/g, '\u202f') + '\u00a0€';
const icon = id => `<svg class="ic"><use href="#i-${id}"/></svg>`;
const KEY = 'jalon-demo-2';
const LABELS = { paid: 'Versée', doing: 'En cours', submitted: 'À valider', disputed: 'Contestée', settled: 'Partagée', todo: 'À venir' };
const STATUS = { demande: ['todo', 'Devis demandé'], devis: ['doing', 'Devis à accepter'], accepte: ['doing', 'Paiement attendu'], actif: ['doing', 'En cours'], fini: ['paid', 'Terminé'] };
const ARTISAN = 'Entreprise Martin', CLIENT = 'Camille';

const stage = (name, amount, state = 'todo') => ({ name, amount, state, note: '', photos: 0, reason: '' });
const today = () => new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/* Argent de départ : 30 000 € fictifs, dont 10 000 € déjà confiés pour le premier chantier */
function seedBook() {
  const b = Argent.create(30000);
  Argent.reserve(b, { project: 1, split: [2000, 2500, 3000, 2500], date: '5 novembre 2026', method: 'Virement de test' });
  Argent.release(b, { project: 1, stage: 0, date: '18 novembre 2026' });
  Argent.withdraw(b, { amount: 2000, date: '19 novembre 2026' });
  Argent.release(b, { project: 1, stage: 1, date: '9 décembre 2026' });
  return b;
}
const seed = () => ({
  user: null, next: 3, book: seedBook(),
  projects: [
    { id: 1, title: 'Rénovation appartement Nantes', artisan: ARTISAN, client: CLIENT, status: 'actif', need: '',
      stages: [stage('Préparation et démolition', 2000, 'paid'), stage('Plomberie et électricité', 2500, 'paid'),
        { ...stage('Installation et rénovation', 3000, 'submitted'), note: 'Cloisons et sol terminés, les meubles sont posés.', photos: 3 }, stage('Finitions et livraison', 2500)],
      log: [['check', 'Étape 2 validée', '9 décembre 2026', 2500], ['check', 'Étape 1 validée', '18 novembre 2026', 2000], ['lock', 'Fonds réservés', '5 novembre 2026', 10000], ['doc', 'Devis accepté', '3 novembre 2026', 0]],
      messages: [{ from: 'artisan', text: 'Bonjour, l’étape 3 est prête. Vous pouvez passer quand vous voulez.' }] },
    { id: 2, title: 'Salle de bain à Rezé', artisan: ARTISAN, client: CLIENT, status: 'devis', need: 'Remplacer la baignoire par une douche.',
      stages: [stage('Dépose et préparation', 900), stage('Plomberie et étanchéité', 1900), stage('Carrelage et finitions', 2000)],
      log: [['doc', 'Devis reçu', '22 décembre 2026', 0]], messages: [] }
  ],
  notifs: [
    { for: 'particulier', text: 'Une étape attend votre validation', project: 1, read: false },
    { for: 'particulier', text: 'Nouveau devis reçu pour la salle de bain', project: 2, read: false }
  ]
});

let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
let full = false;
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(db)); full = false; }
  catch { if (!full) { full = true; setTimeout(() => toast('Mémoire pleine : la suite ne sera pas gardée si vous fermez. Réinitialisez la démo dans Profil.', 6000), 50); } }
};

const role = () => db.user.role;
const ROLES = { particulier: 'Particulier', artisan: 'Artisan', mediateur: 'Médiateur' };
const other = () => role() === 'artisan' ? 'particulier' : 'artisan';
const find = id => db.projects.find(p => p.id === +id);
const total = p => p.stages.reduce((t, s) => t + s.amount, 0);
const paid = p => Argent.received(db.book, p.id);
const held = p => Argent.held(db.book, p.id);
const who = p => role() === 'mediateur' ? `${p.client} et ${p.artisan}` : role() === 'artisan' ? p.client : p.artisan;
/* Une étape est close quand elle est versée, ou partagée après une contestation */
const closed = s => s.state === 'paid' || s.state === 'settled';
const current = p => p.stages.find(s => !closed(s));
const refunded = p => db.book.moves.reduce((t, m) => t + (m.kind === 'refund' && m.project === p.id ? m.amount : 0), 0);

const track = p => p.stages.length ? `<div class="track" role="img" aria-label="${p.stages.filter(closed).length} étapes closes sur ${p.stages.length}">${p.stages.map(s => `<i style="--w:${s.amount}" data-s="${s.state}"></i>`).join('')}</div>` : '';
const chip = (state, text) => `<span class="chip chip-${state}">${text}</span>`;
const row = (ic, title, sub, right = '', state = '', href = '') => {
  const tag = href ? 'a' : 'div';
  return `<li data-s="${state}"><${tag} class="row"${href ? ` href="${href}"` : ''}><span class="dot">${icon(ic)}</span><span class="txt"><b>${title}</b><small>${sub}</small></span><strong>${right}</strong></${tag}></li>`;
};
const list = (items, empty) => `<div class="card-a">${items.length ? `<ul class="list">${items.join('')}</ul>` : `<p class="empty">${empty}</p>`}</div>`;
const projectCard = p => `<a class="project" href="#chantier/${p.id}">
  <div class="project-top"><span><b>${esc(p.title)}</b><small>${esc(who(p))}${p.stages.length ? ' · ' + euro(total(p)) : ''}</small></span>${chip(...STATUS[p.status])}</div>${track(p)}</a>`;

/* ---------- Affichage de l'argent ---------- */
const MOVES = {
  reserve: ['lock', () => 'Fonds réservés'],
  release: ['check', m => m.shared ? `Étape ${m.stage + 1} : part de l’artisan` : `Étape ${m.stage + 1} libérée`],
  refund: ['back', m => `Étape ${m.stage + 1} : part rendue`],
  withdraw: ['wallet', () => 'Virement vers la banque']
};
const account = a => role() === 'artisan'
  ? { client: 'Client', protege: 'Compte protégé', artisan: 'Votre solde Jalon', banque: 'Votre banque' }[a]
  : { client: 'Votre banque', protege: 'Compte protégé', artisan: 'Artisan', banque: 'Banque de l’artisan' }[a];
const moveRow = m => `<li data-s="${m.kind === 'release' ? 'paid' : ''}"><button type="button" class="row" data-do="receipt" data-ref="${m.ref}"><span class="dot">${icon(MOVES[m.kind][0])}</span>
  <span class="txt"><b>${MOVES[m.kind][1](m)}</b><small>${m.project ? esc(find(m.project).title) + ' · ' : ''}${m.date}</small></span><strong>${euro(m.amount)}</strong></button></li>`;
const stageRow = (p, s, n) => {
  const title = `${n + 1}. ${esc(s.name)}`;
  if (s.state === 'settled') return `<li data-s="settled"><button type="button" class="row" data-do="deal" data-id="${p.id}" data-stage="${n}"><span class="dot">${icon('scale')}</span><span class="txt"><b>${title}</b><small>Partagée : ${euro(s.deal.artisan)} versés, ${euro(s.deal.client)} rendus</small></span><strong>${euro(s.amount)}</strong></button></li>`;
  const m = db.book.moves.find(x => x.kind === 'release' && x.project === p.id && x.stage === n);
  if (!m) return row('flag', title, LABELS[s.state], euro(s.amount), s.state);
  return `<li data-s="${s.state}"><button type="button" class="row" data-do="receipt" data-ref="${m.ref}"><span class="dot">${icon('check')}</span><span class="txt"><b>${title}</b><small>Versée le ${m.date} · voir le reçu</small></span><strong>${euro(m.amount)}</strong></button></li>`;
};
/* Petite animation : l'argent passe d'un compte à l'autre */
const flow = m => `<div class="flow" role="img" aria-label="${euro(m.amount)} : ${account(m.from)} vers ${account(m.to)}"><span>${icon(m.from === 'protege' ? 'lock' : 'wallet')}<small>${account(m.from)}</small></span>
  <i><b>${euro(m.amount)}</b></i><span class="to">${icon(m.to === 'protege' ? 'lock' : 'wallet')}<small>${account(m.to)}</small></span></div>`;
/* Solde de l'artisan, sur son accueil */
const payout = () => {
  const free = Argent.balance(db.book, 'artisan'), bank = Argent.balance(db.book, 'banque');
  return `<div class="card-a payout"><div><small>Disponible sur votre solde</small><b>${euro(free)}</b><small>${euro(bank)} sur votre banque fictive</small></div>
    ${free ? '<button class="btn btn-lime" data-do="withdraw">Virer vers ma banque</button>' : '<p class="muted">Votre prochain paiement arrivera ici après validation d’une étape.</p>'}</div>`;
};
const seen = p => db.notifs.forEach(n => { if (n.project === p.id && n.for === role() && !n.to) n.read = true; });
const noticeLink = n => '#' + (n.to || 'chantier/' + n.project);
const lines = pairs => `<dl class="lines-dl">${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

/* ---------- Écrans ---------- */
const VIEWS = {
  accueil() {
    const sum = db.projects.reduce((t, p) => t + held(p), 0);
    const todo = db.notifs.filter(n => n.for === role() && !n.read);
    return ['Bonjour ' + db.user.name, `<div class="card-a dark"><small>${role() === 'artisan' ? 'Réservé pour vos chantiers' : 'Votre argent encore protégé'}</small><span class="amount">${euro(sum)}</span>
      <a class="btn btn-lime" href="#nouveau">${icon('plus')}&nbsp;${role() === 'artisan' ? 'Nouveau devis' : 'Demander un devis'}</a></div>
      ${role() === 'artisan' ? payout() : ''}
      ${todo.length ? `<h2>À faire</h2>${list(todo.map(n => row('bell', esc(n.text), esc(find(n.project)?.title || ''), '›', 'submitted', noticeLink(n))), '')}` : ''}
      <h2>Vos chantiers</h2>${[...db.projects].reverse().map(projectCard).join('')}`];
  },

  chantier(id) {
    const p = find(id);
    if (!p) return ['Introuvable', '<p class="empty">Ce chantier n’existe plus.</p><a class="btn btn-dark" href="#accueil">Retour</a>'];
    seen(p);
    const i = p.stages.findIndex(s => !closed(s));
    return [p.title, `<div class="cols"><div>
      <div class="card-a dark"><small>Encore protégé · ${esc(who(p))}</small><span class="amount">${euro(held(p))}</span>${track(p)}
        <small style="margin-top:10px">${euro(paid(p))} versés${p.stages.length ? ' sur ' + euro(total(p)) : ''}${refunded(p) ? ` · ${euro(refunded(p))} rendus` : ''}</small>
        <a class="see-money" href="#argent">Voir où est l’argent ›</a></div>
      <h2>Étapes</h2>${list(p.stages.map((s, n) => stageRow(p, s, n)), 'Le devis n’est pas encore rédigé.')}
      <h2>Historique</h2>${list(p.log.map(([ic, t, date, a]) => row(ic, esc(t), date, a ? euro(a) : '')), 'Rien pour le moment.')}
    </div><aside class="first-mobile">${next(p, i)}<div class="card-a stack">${held(p) ? `<button class="btn btn-grey" data-do="proof" data-id="${p.id}">${icon('doc')}&nbsp;Attestation de fonds</button>` : ''}<a class="btn btn-grey" href="#message/${p.id}">${icon('chat')}&nbsp;Ouvrir la discussion</a></div></aside></div>`, true];
  },

  nouveau(id) {
    const p = id && find(id), pro = role() === 'artisan';
    if (!pro) return ['Demander un devis', `<form class="form card-a" data-form="demande">
      <label>Titre des travaux<input name="title" required maxlength="60" placeholder="Peinture du salon"></label>
      <label>Artisan<input name="artisan" required maxlength="40" value="${ARTISAN}"></label>
      <label>Décrivez votre besoin<textarea name="need" rows="4" required maxlength="400"></textarea></label>
      <button class="btn btn-dark">Envoyer la demande</button></form>`, true];
    const line = () => `<div class="line"><input name="step" required maxlength="50" placeholder="Nom de l’étape" aria-label="Nom de l’étape"><input name="amount" required type="number" min="1" max="1000000" step="1" inputmode="numeric" placeholder="€" aria-label="Montant en euros"><button type="button" class="icon-btn" data-do="remove-line" aria-label="Retirer l’étape">×</button></div>`;
    return [p ? 'Rédiger le devis' : 'Nouveau devis', `<form class="form card-a" data-form="devis" data-id="${p ? p.id : ''}">
      ${p ? `<p class="quote">${esc(p.need)}</p>` : `<label>Titre des travaux<input name="title" required maxlength="60" placeholder="Cuisine à Clisson"></label><label>Client<input name="client" required maxlength="40" value="${CLIENT}"></label>`}
      <div class="lines" id="lines">${line()}${line()}</div>
      <button type="button" class="btn btn-grey" data-do="add-line">${icon('plus')}&nbsp;Ajouter une étape</button>
      <div class="total"><span>Total</span><span id="total">${euro(0)}</span></div>
      <button class="btn btn-dark">Envoyer le devis</button></form>`, true];
  },

  argent() {
    const b = db.book, pro = role() === 'artisan', bal = a => Argent.balance(b, a);
    const moves = b.moves.filter(m => pro || m.kind !== 'withdraw');
    const sum = kind => b.moves.reduce((t, m) => t + (m.kind === kind ? m.amount : 0), 0);
    const node = (ic, name, amount, note, main) => `<li${main ? ' class="main"' : ''}><span class="dot">${icon(ic)}</span><span class="txt"><b>${name}</b><small>${note}</small></span><strong>${euro(amount)}</strong></li>`;
    const safe = node('lock', 'Compte protégé', bal('protege'), pro ? 'Garanti présent, pas encore à vous' : 'Ni à vous, ni à l’artisan pour l’instant', true);
    const circuit = pro
      ? node('user', 'Payé par vos clients', sum('reserve'), sum('refund') ? `Dont ${euro(sum('refund'))} rendus` : 'Depuis le début') + safe + node('wallet', 'Votre solde Jalon', bal('artisan'), sum('withdraw') ? `${euro(sum('withdraw'))} déjà virés en banque` : 'Disponible')
      : node('wallet', 'Votre banque', bal('client'), 'Argent fictif disponible') + safe + node('user', 'Versé aux artisans', sum('release'), 'Après vos validations');
    const kept = db.projects.filter(held);
    db.notifs.forEach(n => { if (n.to === 'argent' && n.for === role()) n.read = true; });
    return ['Argent protégé', `<ol class="circuit">${circuit}</ol>${pro && bal('artisan') ? `<button class="btn btn-lime cash-out" data-do="withdraw">Virer ${euro(bal('artisan'))} vers ma banque</button>` : ''}
      <p class="muted explain">Le compte protégé serait tenu par un prestataire de paiement autorisé. Ici, il est simulé.</p>
      <h2>Protégé en ce moment</h2>${list(kept.map(p => row('lock', esc(p.title), esc(who(p)), euro(held(p)), 'submitted', '#chantier/' + p.id)), 'Rien n’est protégé pour le moment.')}
      <h2>Mouvements</h2>${list(moves.slice().reverse().map(moveRow), 'Aucun mouvement.')}`];
  },

  messages() {
    return ['Messages', '<p class="empty wide-only">Choisissez une conversation à gauche.</p><div class="narrow-only">' + list(db.projects.map(p => row('chat', esc(who(p)), esc(p.messages.at(-1)?.text || 'Démarrer la conversation · ' + p.title), '›', '', '#message/' + p.id)), 'Aucune conversation.') + '</div>'];
  },

  message(id) {
    const p = find(id);
    if (!p) return VIEWS.messages();
    return [who(p), `<p class="muted">${esc(p.title)}</p><div class="thread">${p.messages.map(m => `<p class="msg ${m.from === role() ? 'msg-r' : 'msg-l'}">${esc(m.text)}</p>`).join('') || '<p class="empty">Écrivez le premier message.</p>'}</div>
      <form class="send" data-form="message" data-id="${p.id}"><input name="text" required maxlength="300" autocomplete="off" placeholder="Votre message" aria-label="Votre message"><button class="btn btn-dark">Envoyer</button></form>`, true];
  },

  notifications() {
    const mine = db.notifs.filter(n => n.for === role());
    const html = list(mine.slice().reverse().map(n => row('bell', esc(n.text), esc(find(n.project)?.title || ''), '›', n.read ? '' : 'submitted', noticeLink(n))), 'Aucune notification.');
    mine.forEach(n => n.read = true);
    return ['Notifications', html, true];
  },

  profil() {
    return ['Profil', `<div class="card-a"><h3>${esc(db.user.name)}</h3><p class="muted">Compte ${ROLES[role()].toLowerCase()} de démonstration</p></div>
      <h2>Réglages</h2><div class="card-a"><div class="btns" style="flex-direction:column">
      ${installed() ? '' : `<button class="btn btn-lime" data-do="install">Installer l’application</button>`}
      <button class="btn btn-grey" data-do="tour-offer">Lancer la visite guidée</button>
      <button class="btn btn-grey" data-do="reset">Réinitialiser la démo</button>
      <button class="btn btn-dark" data-do="logout">Se déconnecter</button></div></div>
      <p class="note">Projet en cours de développement. Aucune somme réelle n’est en jeu et rien n’est envoyé. <a href="index.html">À propos de Jalon</a></p>`];
  }
};

const proof = s => (s.note ? `<p class="quote">${esc(s.note)}</p>` : '') + Photos.thumbs(s.photos);

/* Ce que la personne peut faire maintenant sur un chantier */
function next(p, i) {
  const pro = role() === 'artisan', s = p.stages[i];
  const card = (state, label, title, text, buttons = '', extra = '') => `<div class="card-a next">${chip(state, label)}<h4>${title}</h4><p class="muted">${text}</p>${extra}${buttons ? `<div class="btns">${buttons}</div>` : ''}</div>`;
  const btn = (action, text, style = 'btn-dark') => `<button class="btn ${style}" data-do="${action}" data-id="${p.id}">${text}</button>`;
  if (p.status === 'demande') return pro
    ? card('doing', 'Demande reçue', 'Rédigez le devis', esc(p.need), `<a class="btn btn-dark" href="#nouveau/${p.id}">Rédiger le devis</a>`)
    : card('todo', 'Envoyée', 'En attente du devis', 'Passez côté artisan, en haut, pour y répondre.');
  if (p.status === 'devis') return pro
    ? card('todo', 'Devis envoyé', 'En attente du client', `Total : ${euro(total(p))}.`)
    : card('doing', 'Devis reçu', `${euro(total(p))} en ${p.stages.length} étapes`, 'Vérifiez le détail avant d’accepter.', btn('accept', 'Accepter le devis', 'btn-lime') + btn('refuse', 'Demander une modification', 'btn-grey'));
  if (p.status === 'accepte') return pro
    ? card('doing', 'Devis accepté', 'Fonds pas encore réservés', 'Ne commencez pas avant la confirmation.')
    : card('doing', 'Devis accepté', 'Réservez les fonds', 'Le chantier démarre une fois le paiement confirmé.', btn('pay', `Payer ${euro(total(p))}`, 'btn-lime'));
  if (p.status === 'fini') return card('paid', 'Terminé', 'Chantier terminé', `${euro(paid(p))} versés à l’artisan${refunded(p) ? `, ${euro(refunded(p))} rendus au client` : ''}.`, pro && Argent.balance(db.book, 'artisan') ? btn('withdraw', 'Virer vers ma banque', 'btn-lime') : '');

  const label = `Étape ${i + 1} · ${LABELS[s.state]}`, a = euro(s.amount);
  if (s.state === 'doing') return pro
    ? card('doing', label, esc(s.name), `${a} réservés pour cette étape.`, btn('submit', 'Terminer l’étape', 'btn-lime'))
    : card('doing', label, esc(s.name), `${a} restent réservés. L’artisan vous préviendra.`);
  if (s.state === 'submitted') return pro
    ? card('submitted', label, 'En attente du client', `${a} seront versés après validation.`, '', proof(s))
    : card('submitted', label, 'Tout est conforme ?', 'Vérifiez sur place avant de répondre.', btn('approve', `Valider et verser ${a}`, 'btn-lime') + btn('dispute', 'Contester', 'btn-grey'), proof(s));
  return Litige.card(p, i, s, card, btn);
}

/* ---------- Accueil et connexion ---------- */
/* Illustration de bienvenue : l'argent part du client, attend au cadenas, puis va à l'artisan */
const SCENE = `<svg class="scene" viewBox="0 0 560 400" role="img" aria-label="Le client paie, l’argent attend à l’abri, puis l’artisan le reçoit">
  <circle cx="290" cy="214" r="172" fill="#143a30"/>
  <g fill="#3c6b5c"><circle cx="478" cy="42" r="3"/><circle cx="500" cy="42" r="3"/><circle cx="522" cy="42" r="3"/><circle cx="478" cy="64" r="3"/><circle cx="500" cy="64" r="3"/><circle cx="522" cy="64" r="3"/><circle cx="38" cy="150" r="3"/><circle cx="60" cy="150" r="3"/><circle cx="38" cy="172" r="3"/><circle cx="60" cy="172" r="3"/></g>
  <!-- arbre -->
  <path d="M52 358v-52" stroke="#3c6b5c" stroke-width="7" stroke-linecap="round"/><circle cx="52" cy="284" r="32" fill="#0f7a52"/><circle cx="70" cy="304" r="19" fill="#0c6344"/>
  <!-- maison : à gauche terminée, à droite en travaux -->
  <path d="M352 170v-34h24v52z" fill="#0c6344"/>
  <path d="M196 218h94v140h-94z" fill="#f1f3f2"/>
  <path d="M290 218h94v140h-94z" fill="#1b4b3e"/>
  <path d="M290 254h94M290 289h94M290 324h94M322 218v36M354 254v35M322 289v35M354 324v34" stroke="#2f6555" stroke-width="3"/>
  <path d="M172 222L290 132l118 90z" fill="#0f7a52"/><path d="M290 132l118 90H290z" fill="#0c6344"/>
  <rect x="212" y="240" width="34" height="38" rx="5" fill="#c6f24e"/><path d="M229 240v38M212 259h34" stroke="#f1f3f2" stroke-width="4"/>
  <path d="M250 358v-52a8 8 0 018-8h22a8 8 0 018 8v52z" fill="#0b2a22"/><circle cx="279" cy="331" r="3.5" fill="#c6f24e"/>
  <rect x="318" y="242" width="38" height="40" rx="5" fill="#0b2a22" stroke="#ffab2e" stroke-width="3" stroke-dasharray="7 6"/>
  <!-- échafaudage -->
  <g stroke="#ffab2e" stroke-width="5" stroke-linecap="round"><path d="M404 190v168M486 190v168"/><path d="M404 296l82-62M404 358l82-60" stroke-width="3" opacity=".6"/></g>
  <rect x="394" y="232" width="102" height="9" rx="4" fill="#ffcf7a"/><rect x="394" y="294" width="102" height="9" rx="4" fill="#ffcf7a"/>
  <!-- artisan -->
  <g stroke-linecap="round"><path d="M440 206v24M453 206v24" stroke="#c9d8d1" stroke-width="9"/><path d="M434 176l-24-12" stroke="#ffab2e" stroke-width="9"/><path d="M410 164l-8-20" stroke="#f1f3f2" stroke-width="4"/><path d="M459 178l12 20" stroke="#ffab2e" stroke-width="9"/></g>
  <rect x="388" y="134" width="24" height="11" rx="4" fill="#c6f24e"/>
  <rect x="430" y="166" width="33" height="44" rx="12" fill="#ffab2e"/><circle cx="446" cy="150" r="13" fill="#a8704a"/><path d="M430 148a16 16 0 0132 0z" fill="#ffcf7a"/><path d="M427 148h38" stroke="#ffcf7a" stroke-width="4" stroke-linecap="round"/>
  <!-- client -->
  <g stroke-linecap="round"><path d="M126 326v28M140 326v28" stroke="#c9d8d1" stroke-width="10"/><path d="M118 292l-10 22M148 292l16-16" stroke="#f1f3f2" stroke-width="9"/></g>
  <rect x="115" y="282" width="36" height="50" rx="13" fill="#f1f3f2"/><circle cx="133" cy="263" r="15" fill="#e6b48c"/><path d="M118 262a15 15 0 0130-3c-9 1-15-2-19-5-2 4-6 7-11 8z" fill="#4a3024"/>
  <!-- pot de peinture -->
  <path d="M508 336h28l-3 22h-22z" fill="#f1f3f2"/><path d="M508 336h28v6h-28z" fill="#c6f24e"/><path d="M510 336a12 12 0 0124 0" fill="none" stroke="#c9d8d1" stroke-width="2.5"/>
  <path d="M14 360h532" stroke="#3c6b5c" stroke-width="5" stroke-linecap="round"/>
  <!-- trajet de l'argent -->
  <g class="route" fill="none" stroke="#c6f24e" stroke-width="4" stroke-linecap="round" stroke-dasharray="3 11"><path d="M133 236C136 130 180 66 246 60"/><path d="M334 60c60 2 104 26 111 66"/></g>
  <rect x="252" y="22" width="76" height="76" rx="23" fill="#c6f24e"/>
  <g fill="none" stroke="#0b2a22" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="273" y="57" width="34" height="25" rx="6"/><path d="M280 57v-7a10 10 0 0120 0v7"/></g>
</svg>`;

function auth(mode, preset) {
  const radio = v => `<label><input type="radio" name="role" value="${v}" ${(preset || 'particulier') === v ? 'checked' : ''}>${v === 'artisan' ? 'Artisan' : 'Particulier'}</label>`;
  const roles = `<fieldset><legend>Vous êtes</legend>${radio('particulier')}${radio('artisan')}</fieldset>`;
  const panel = {
    bienvenue: `<h2>Bienvenue</h2><p>Le paiement des travaux, étape par étape.</p>
      <ul class="auth-points"><li>${icon('lock')}Vous payez sur un compte protégé.</li><li>${icon('eye')}L’artisan voit que l’argent est là.</li><li>${icon('check')}Il est payé à chaque étape validée.</li></ul>
      <div class="form"><a class="btn btn-lime" href="#inscription">Créer un compte</a><a class="btn btn-grey" href="#connexion">J’ai déjà un compte</a></div>`,
    inscription: `<h2>Créer un compte</h2><p>Aucun mot de passe : c’est une démo.</p>
      <form class="form" data-form="auth"><label>Prénom<input name="name" required maxlength="24" autocomplete="off" placeholder="Votre prénom"></label>${roles}
      <button class="btn btn-lime">Commencer</button></form><a class="auth-back" href="#connexion">J’ai déjà un compte</a>`,
    connexion: `<h2>Content de vous revoir</h2><p>Choisissez un compte de démonstration.</p>
      <form class="form" data-form="auth">${roles}<button class="btn btn-lime">Entrer</button></form><a class="auth-back" href="#inscription">Créer un compte</a>`
  }[mode];
  return `<div class="auth"><section class="auth-hero"><span class="logo"><i>${icon('check')}</i>Jalon</span>
      <div class="scene-box">${SCENE}</div>
      <h1>Votre argent à l’abri jusqu’à la fin des travaux.</h1></section>
    <section class="auth-panel"><div>${panel}<p class="note">Projet en développement. Argent fictif, rien n’est envoyé.</p></div></section></div>`;
}

/* ---------- Installation ---------- */
let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* ---------- Navigation ----------
   L'écran ne défile jamais en entier : seul le contenu bouge, comme dans une application. */
const PARENT = { chantier: 'accueil', nouveau: 'accueil', notifications: 'accueil', message: 'messages' };
const depth = (screen, id) => screen === 'nouveau' && id ? 2 : PARENT[screen] ? 1 : 0;
const scrolls = {};
let shown = null, shownDepth = 0, steps = 0;

/* Colonne de gauche sur grand écran : la liste reste visible à côté du détail */
function side(screen, id) {
  if (screen !== 'chantier' && screen !== 'message' && screen !== 'messages') return '';
  const chat = screen !== 'chantier';
  return `<aside class="pane" aria-label="${chat ? 'Conversations' : 'Chantiers'}">${(role() === 'mediateur' ? Litige.open() : [...db.projects].reverse()).map(p => `<a href="#${chat ? 'message' : 'chantier'}/${p.id}"${+id === p.id ? ' aria-current="page"' : ''}>
    <b>${esc(chat ? who(p) : p.title)}</b><small>${esc(chat ? p.title : who(p))}</small>${chat ? '' : chip(...STATUS[p.status])}</a>`).join('')}</aside>`;
}

function render() {
  const hash = location.hash.slice(1) || 'accueil';
  const [name, id] = hash.split('/');
  const [base, preset] = name.split('-');
  const root = $('#root');
  if (!db.user || base === 'connexion' || base === 'inscription') {
    root.innerHTML = auth(base === 'connexion' || base === 'inscription' ? base : 'bienvenue', preset);
    shown = null;
    return;
  }
  const roles = ['particulier', 'artisan', ...(Litige.open().length ? ['mediateur'] : [])];
  if (!roles.includes(role())) db.user.role = 'particulier';
  const mediator = role() === 'mediateur';
  const views = mediator ? { ...Litige.VIEWS, notifications: VIEWS.notifications, profil: VIEWS.profil } : VIEWS;
  const screen = views[name] ? name : 'accueil';
  const same = shown === hash, now = depth(screen, id);
  if (shown) scrolls[shown] = $('#view').scrollTop;
  const [title, html, back] = views[screen](id);
  const active = PARENT[screen] || screen;
  const unread = db.notifs.filter(n => n.for === role() && !n.read).length;
  const badge = unread ? `<span class="count">${unread}</span>` : '';
  const tab = (to, ic, label) => `<a href="#${to}"${active === to ? ' aria-current="page"' : ''}>${icon(ic)}${label}${to === 'accueil' ? badge : ''}</a>`;
  const move = same ? '' : !shown || now === shownDepth ? 'go-fade' : now > shownDepth ? 'go-push' : 'go-pop';
  root.innerHTML = `<div class="demo-strip"><span>Démo · argent fictif</span>
      <div class="role" role="group" aria-label="Voir en tant que">${roles.map(r => `<button data-do="role" data-role="${r}" aria-pressed="${role() === r}">${ROLES[r]}${r !== role() && db.notifs.some(n => n.for === r && !n.read) ? '<i class="ping" title="À son tour"></i>' : ''}</button>`).join('')}</div></div>
    <div class="shell">
      <nav class="side-nav" aria-label="Navigation de l’application"><a class="logo" href="#accueil"><i>${icon('check')}</i>Jalon</a>
        <div class="tabs">${mediator ? tab('accueil', 'scale', 'Dossiers') : tab('accueil', 'home', 'Chantiers') + tab('argent', 'lock', 'Argent') + tab('messages', 'chat', 'Messages')}${tab('profil', 'user', 'Profil')}</div></nav>
      <main class="app-main"><header class="bar-top">${back ? `<button class="icon-btn" data-do="back" aria-label="Retour">${icon('back')}</button>` : ''}<h1>${esc(title)}</h1>
        <a class="icon-btn" href="#notifications" aria-label="Notifications, ${unread} non lues">${icon('bell')}${badge}</a></header>
        <div class="panes">${side(screen, id)}<div class="view view-${screen} ${move}" id="view" tabindex="-1"><div class="view-in">${html}</div></div></div>${Visite.card()}</main></div>`;
  $('#view').scrollTop = same || move === 'go-pop' ? scrolls[hash] || 0 : 0;
  if (screen === 'message') toEnd();
  Visite.glow(!same);
  shown = hash;
  shownDepth = now;
  save();
}
function toEnd() { $('#view').scrollTop = $('#view').scrollHeight; }

/* ---------- Actions ---------- */
let toastTimer;
function toast(text, delay = 2800) {
  clearTimeout(toastTimer);
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), delay);
}
const log = (p, ic, text, amount = 0) => p.log.unshift([ic, text, today(), amount]);
const notify = (to, text, p, link) => db.notifs.push({ for: to, text, project: p.id, read: false, ...(link && { to: link }) });
function commit(message) { save(); render(); if (message) toast(message); }

const dlg = $('#dlg');
function modal(html) { dlg.innerHTML = `<button class="close" data-do="close" aria-label="Fermer">×</button>${html}`; if (!dlg.open) dlg.showModal(); }

const ACTIONS = {
  ...Litige.actions,
  ...Photos.actions,
  ...Visite.actions,
  back() {
    if (steps > 0) { steps -= 2; history.back(); return; }
    location.hash = PARENT[location.hash.slice(1).split('/')[0]] || 'accueil';
  },
  async install() {
    if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; return; }
    modal(`<h2 id="dlg-title">Installer Jalon</h2><p>L’icône s’ajoute à votre écran d’accueil et l’application s’ouvre en plein écran.</p>${lines([
      ['iPhone (Safari)', 'Partager, puis « Sur l’écran d’accueil »'], ['Android (Chrome)', 'Menu ⋮, puis « Installer l’application »'], ['Ordinateur (Chrome)', 'Icône d’installation à droite de l’adresse']])}`);
  },
  close() { dlg.close(); },
  role(el) { db.user.role = el.dataset.role; commit(`Vous voyez maintenant le côté ${ROLES[el.dataset.role].toLowerCase()}`); $('#view').scrollTop = 0; },
  logout() { db.user = null; save(); location.hash = 'connexion'; },
  reset() { const user = db.user; db = seed(); db.user = user; db.toured = true; save(); location.hash = 'accueil'; render(); toast('Démo réinitialisée'); },
  'add-line'() { const l = $('#lines'); if (l.children.length >= 8) return toast('8 étapes au maximum'); l.append(l.lastElementChild.cloneNode(true)); $$('input', l.lastElementChild).forEach(i => i.value = ''); $('input', l.lastElementChild).focus(); },
  'remove-line'(el) { if ($('#lines').children.length > 1) { el.closest('.line').remove(); sumLines(); } else toast('Il faut au moins une étape'); },
  accept(el, p) { p.status = 'accepte'; log(p, 'doc', 'Devis accepté'); notify('artisan', 'Votre devis a été accepté', p); commit('Devis accepté'); },
  refuse(el, p) {
    modal(`<h2 id="dlg-title">Demander une modification</h2><form class="form" data-form="refuse" data-id="${p.id}"><label>Ce qu’il faut changer<textarea name="text" rows="3" required maxlength="300"></textarea></label><button class="btn btn-dark">Envoyer à l’artisan</button></form>`);
  },
  /* Paiement : récapitulatif, code de test, traitement, résultat */
  pay(el, p) {
    modal(`<h2 id="dlg-title">Mettre l’argent à l’abri</h2><p>${esc(p.title)} · ${p.stages.length} étape${p.stages.length > 1 ? 's' : ''}</p>
      <div class="pay-amount">${euro(total(p))}</div>
      <p class="quote">Cette somme part sur le <b>compte protégé</b>, pas chez l’artisan. Il est payé à chaque étape que vous validez.</p>
      <form class="form" data-form="method" data-id="${p.id}"><fieldset class="choices"><legend>Payer avec</legend>
        <label><input type="radio" name="method" value="Carte de test" checked><span><b>Carte de test</b><small>•••• 0000</small></span></label>
        <label><input type="radio" name="method" value="Virement de test"><span><b>Virement de test</b><small>Depuis votre banque fictive</small></span></label></fieldset>
        <button class="btn btn-lime">Continuer</button></form>
      <p class="fake-note">Argent fictif. Aucune coordonnée bancaire n’est demandée.</p>`);
  },
  'fill-code'() { $('#code-error').hidden = true; $('[name="code"]', dlg).value = pending.code; $('[data-form="code"] .btn', dlg).focus(); },
  'see-pro'() {
    db.user.role = 'artisan';
    if (location.hash === '#argent') { dlg.close(); commit(); } else { save(); location.hash = 'argent'; }
  },
  withdraw() {
    const free = Argent.balance(db.book, 'artisan');
    modal(`<h2 id="dlg-title">Virer vers ma banque</h2><p>Disponible : <b>${euro(free)}</b></p>
      <form class="form" data-form="withdraw" novalidate><label>Montant en euros<input name="payout" type="number" inputmode="numeric" min="1" max="${free}" step="1" value="${free}"></label>
      <p class="error" id="payout-error" role="alert" hidden></p>${lines([['Vers', 'Banque de test •••• 0000'], ['Arrivée', 'Immédiate (simulée)']])}
      <button class="btn btn-lime">Virer</button></form><p class="fake-note">Argent fictif. Aucun virement réel.</p>`);
  },
  receipt(el) {
    const m = db.book.moves.find(x => x.ref === el.dataset.ref), p = find(m.project);
    modal(`<h2 id="dlg-title">Reçu</h2><div class="pay-amount">${euro(m.amount)}</div>${flow(m)}${lines([
      ['Opération', MOVES[m.kind][1](m)], ...(p ? [['Chantier', esc(p.title)]] : []), ...(p && m.stage !== undefined ? [['Étape', esc(p.stages[m.stage].name)]] : []),
      ...(m.method && role() !== 'artisan' ? [['Moyen', m.method]] : []), ['Date', m.date], ['Référence', m.ref]])}${p && m.stage !== undefined ? proof(p.stages[m.stage]) : ''}<p class="fake-note">Démo, sans valeur. Argent fictif.</p>`);
  },
  proof(el, p) {
    const m = db.book.moves.find(x => x.kind === 'reserve' && x.project === p.id);
    modal(`<div class="proof"><span class="stamp">Démo, sans valeur</span><div class="done">${icon('lock')}</div><h2 id="dlg-title">Attestation de fonds réservés</h2>
      <p>La somme ci-dessous est présente sur le compte protégé pour ce chantier.</p><div class="pay-amount">${euro(held(p))}</div>${lines([
      ['Chantier', esc(p.title)], ['Client', esc(p.client)], ['Artisan', esc(p.artisan)], ['Réservé au départ', euro(m.amount)], ['Déjà versé', euro(paid(p))], ...(refunded(p) ? [['Rendu au client', euro(refunded(p))]] : []), ['Réservé le', m.date], ['Référence', m.ref]])}</div>`);
  },
  submit(el, p) {
    modal(`<h2 id="dlg-title">Terminer l’étape</h2><p>${esc(current(p).name)}</p><form class="form" data-form="submit" data-id="${p.id}">
      <label>Ce qui a été fait<textarea name="note" rows="3" required maxlength="300"></textarea></label>
      ${Photos.picker('Ajouter des photos')}
      <button class="btn btn-dark">Envoyer au client</button></form>`);
  },
  approve(el, p) {
    const s = current(p);
    modal(`<h2 id="dlg-title">Valider cette étape ?</h2><p><b>${esc(s.name)}</b><br>${euro(s.amount)} seront versés à ${esc(p.artisan)}.</p>
      <div class="form"><button class="btn btn-lime" data-do="confirm-approve" data-id="${p.id}">Oui, valider et verser</button><button class="btn btn-grey" data-do="close">Pas encore</button></div>`);
  },
  'confirm-approve'(el, p) {
    const i = p.stages.findIndex(s => !closed(s)), s = p.stages[i];
    if (s?.state !== 'submitted') return dlg.close();
    const move = Argent.release(db.book, { project: p.id, stage: i, date: today() });
    s.state = 'paid';
    if (p.stages[i + 1]) p.stages[i + 1].state = 'doing'; else p.status = 'fini';
    log(p, 'check', `Étape ${i + 1} validée`, s.amount); notify('artisan', `Vous avez reçu ${euro(s.amount)} pour l’étape ${i + 1}`, p, 'argent');
    commit();
    modal(`<div class="center-dlg"><h2 id="dlg-title">${euro(s.amount)} débloqués</h2>${flow(move)}<p>${held(p) ? `${euro(held(p))} restent protégés pour la suite.` : 'Tout le chantier est réglé.'}</p><div class="form"><button class="btn btn-dark" data-do="close">Continuer</button><button class="btn btn-grey" data-do="see-pro">Voir côté artisan</button></div></div>`);
  },
  dispute(el, p) {
    modal(`<h2 id="dlg-title">Contester l’étape</h2><p>${euro(current(p).amount)} restent bloqués tant que vous n’êtes pas d’accord tous les deux.</p><form class="form" data-form="dispute" data-id="${p.id}"><label>Ce qui ne va pas<textarea name="reason" rows="3" required maxlength="300"></textarea></label>${Photos.picker('Montrer le problème en photo')}<button class="btn btn-dark">Ouvrir la contestation</button></form>`);
  },
};

let pending = null;
const newCode = () => String(Math.floor(100000 + Math.random() * 900000));

const FORMS = {
  ...Litige.forms,
  withdraw(data) {
    const amount = Number(data.get('payout')), free = Argent.balance(db.book, 'artisan');
    const problem = !Number.isInteger(amount) || amount < 1 ? 'Entrez un montant entier, à partir de 1 €.' : amount > free ? `Vous avez ${euro(free)} disponibles, pas plus.` : '';
    if (problem) { $('#payout-error').textContent = problem; $('#payout-error').hidden = false; return; }
    const move = Argent.withdraw(db.book, { amount, date: today() });
    commit();
    modal(`<div class="center-dlg"><h2 id="dlg-title">Virement effectué</h2>${flow(move)}<p>${free - amount ? `Il reste ${euro(free - amount)} sur votre solde Jalon.` : 'Votre solde Jalon est à zéro.'}</p>
      <div class="form"><button class="btn btn-dark" data-do="close">Terminer</button><button class="btn btn-grey" data-do="receipt" data-ref="${move.ref}">Voir le reçu</button></div></div>`);
  },
  method(data, form) {
    pending = { id: +form.dataset.id, method: data.get('method'), code: newCode() };
    modal(`<h2 id="dlg-title">Confirmez que c’est vous</h2><p>Dans la vraie vie, votre banque vous enverrait ce code.</p>
      <button type="button" class="sms" data-do="fill-code"><i>${icon('chat')}</i><span><b>Code de test : ${pending.code}</b><small>Touchez pour le remplir</small></span></button>
      <form class="form" data-form="code"><label>Code à 6 chiffres<input name="code" required inputmode="numeric" maxlength="6" autocomplete="off"></label>
      <p class="error" id="code-error" role="alert" hidden>Ce n’est pas le bon code.</p><button class="btn btn-lime">Confirmer</button></form>`);
  },
  code(data) {
    if (data.get('code').trim() !== pending.code) { $('#code-error').hidden = false; return; }
    const { id, method } = pending, p = find(id);
    modal('<div class="center-dlg"><h2 id="dlg-title">Paiement en cours</h2><div class="spinner"></div><p>Vérification du solde fictif…</p></div>');
    setTimeout(() => {
      if (find(id) !== p || p.status !== 'accepte') return;
      let move;
      try { move = Argent.reserve(db.book, { project: id, split: p.stages.map(s => s.amount), date: today(), method }); }
      catch {
        const missing = total(p) - Argent.balance(db.book, 'client');
        modal(`<div class="center-dlg"><div class="done refused">×</div><h2 id="dlg-title">Paiement refusé</h2><p>Il manque ${euro(missing)} sur votre banque fictive. Aucune somme n’a bougé.</p>
          <div class="form"><button class="btn btn-dark" data-do="refuse" data-id="${id}">Demander un devis modifié</button><button class="btn btn-grey" data-do="close">Fermer</button></div></div>`);
        return;
      }
      p.status = 'actif'; p.stages[0].state = 'doing';
      log(p, 'lock', 'Fonds réservés', move.amount); notify('artisan', 'Les fonds sont réservés, vous pouvez commencer', p);
      commit();
      modal(`<div class="center-dlg"><h2 id="dlg-title">Votre argent est à l’abri</h2>${flow(move)}<p>${esc(p.artisan)} est prévenu et peut commencer. Rien ne lui est versé sans votre validation.</p>
        <div class="form"><button class="btn btn-dark" data-do="close">Voir le chantier</button><button class="btn btn-grey" data-do="receipt" data-ref="${move.ref}">Voir le reçu</button></div></div>`);
    }, 1300);
  },
  auth(data) {
    const r = data.get('role');
    db.user = { role: r, name: (data.get('name') || '').trim() || (r === 'artisan' ? 'Alex' : CLIENT) };
    save(); location.hash = 'accueil';
  },
  demande(data) {
    const p = { id: db.next++, title: data.get('title').trim(), artisan: data.get('artisan').trim(), client: db.user.name, status: 'demande', need: data.get('need').trim(), stages: [], log: [], messages: [] };
    log(p, 'doc', 'Demande de devis envoyée'); db.projects.push(p); notify('artisan', 'Nouvelle demande de devis', p);
    save(); location.hash = 'chantier/' + p.id; toast('Demande envoyée');
  },
  devis(data, form) {
    const names = data.getAll('step'), amounts = data.getAll('amount');
    let p = find(form.dataset.id);
    if (!p) { p = { id: db.next++, title: data.get('title').trim(), artisan: ARTISAN, client: data.get('client').trim(), need: '', log: [], messages: [] }; db.projects.push(p); }
    p.stages = names.map((n, i) => stage(n.trim(), Math.round(+amounts[i])));
    p.status = 'devis';
    log(p, 'doc', 'Devis envoyé'); notify('particulier', 'Nouveau devis reçu', p);
    save(); location.hash = 'chantier/' + p.id; toast('Devis envoyé');
  },
  refuse(data, form) {
    const p = find(form.dataset.id);
    p.status = 'demande'; p.need = data.get('text').trim();
    p.messages.push({ from: role(), text: p.need });
    log(p, 'doc', 'Modification du devis demandée'); notify('artisan', 'Le client demande une modification', p);
    dlg.close(); commit('Demande envoyée');
  },
  submit(data, form) {
    const p = find(form.dataset.id), i = p.stages.findIndex(s => !closed(s));
    Object.assign(p.stages[i], { state: 'submitted', note: data.get('note').trim(), photos: Photos.take() });
    log(p, 'bell', `Étape ${i + 1} soumise à validation`); notify('particulier', 'Une étape attend votre validation', p);
    dlg.close(); commit('Envoyé au client');
  },
  message(data, form) {
    const p = find(form.dataset.id), text = data.get('text').trim();
    if (!text) return;
    p.messages.push({ from: role(), text });
    commit(); toEnd(); $('.send input').focus();
  }
};

function sumLines() { $('#total').textContent = euro($$('[name="amount"]').reduce((t, i) => t + Math.max(0, Math.round(+i.value || 0)), 0)); }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-do]');
  if (el) ACTIONS[el.dataset.do](el, find(el.dataset.id));
});
document.addEventListener('submit', e => {
  e.preventDefault();
  FORMS[e.target.dataset.form](new FormData(e.target), e.target);
});
document.addEventListener('input', e => {
  if (e.target.name === 'amount') sumLines();
  if (e.target.name === 'code') $('#code-error').hidden = true;
  if (e.target.name === 'share') Litige.preview(e.target);
  if (e.target.name === 'payout') $('#payout-error').hidden = true;
});
document.addEventListener('change', e => { if (e.target.matches('[data-photos]')) Photos.add(e.target); });
const welcome = () => { if (db.user && !db.toured && $('.shell')) Visite.offer(); };
addEventListener('hashchange', () => { steps++; dlg.close(); render(); welcome(); });
render();
welcome();
