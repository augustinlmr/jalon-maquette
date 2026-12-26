'use strict';
/* Démo cliquable. Aucune donnée n'est envoyée : tout reste dans le navigateur. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const euro = n => n.toLocaleString('fr-FR').replace(/\s/g, '\u202f') + '\u00a0€';
const icon = id => `<svg class="ic"><use href="#i-${id}"/></svg>`;
const KEY = 'jalon-demo-1';
const LABELS = { paid: 'Versée', doing: 'En cours', submitted: 'À valider', disputed: 'Contestée', todo: 'À venir' };
const STATUS = { demande: ['todo', 'Devis demandé'], devis: ['doing', 'Devis à accepter'], accepte: ['doing', 'Paiement attendu'], actif: ['doing', 'En cours'], fini: ['paid', 'Terminé'] };
const ARTISAN = 'Entreprise Martin', CLIENT = 'Camille';

const stage = (name, amount, state = 'todo') => ({ name, amount, state, note: '', photos: 0, reason: '' });
const seed = () => ({
  user: null, next: 3,
  projects: [
    { id: 1, title: 'Rénovation appartement Nantes', artisan: ARTISAN, client: CLIENT, status: 'actif', need: '',
      stages: [stage('Préparation et démolition', 2000, 'paid'), stage('Plomberie et électricité', 2500, 'paid'),
        { ...stage('Installation et rénovation', 3000, 'submitted'), note: 'Cloisons et sol terminés, les meubles sont posés.', photos: 3 }, stage('Finitions et livraison', 2500)],
      log: [['check', 'Étape 2 validée', '9 décembre', 2500], ['check', 'Étape 1 validée', '18 novembre', 2000], ['lock', 'Fonds réservés', '5 novembre', 10000], ['doc', 'Devis accepté', '3 novembre', 0]],
      messages: [{ from: 'artisan', text: 'Bonjour, l’étape 3 est prête. Vous pouvez passer quand vous voulez.' }] },
    { id: 2, title: 'Salle de bain à Rezé', artisan: ARTISAN, client: CLIENT, status: 'devis', need: 'Remplacer la baignoire par une douche.',
      stages: [stage('Dépose et préparation', 900), stage('Plomberie et étanchéité', 1900), stage('Carrelage et finitions', 2000)],
      log: [['doc', 'Devis reçu', '22 décembre', 0]], messages: [] }
  ],
  notifs: [
    { for: 'particulier', text: 'Une étape attend votre validation', project: 1, read: false },
    { for: 'particulier', text: 'Nouveau devis reçu pour la salle de bain', project: 2, read: false }
  ]
});

let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* stockage indisponible : la démo continue en mémoire */ } };

const role = () => db.user.role;
const other = () => role() === 'artisan' ? 'particulier' : 'artisan';
const find = id => db.projects.find(p => p.id === +id);
const total = p => p.stages.reduce((t, s) => t + s.amount, 0);
const paid = p => p.stages.reduce((t, s) => t + (s.state === 'paid' ? s.amount : 0), 0);
const held = p => p.status === 'actif' || p.status === 'fini' ? total(p) - paid(p) : 0;
const who = p => role() === 'artisan' ? p.client : p.artisan;

const track = p => p.stages.length ? `<div class="track" role="img" aria-label="${p.stages.filter(s => s.state === 'paid').length} étapes versées sur ${p.stages.length}">${p.stages.map(s => `<i style="--w:${s.amount}" data-s="${s.state}"></i>`).join('')}</div>` : '';
const chip = (state, text) => `<span class="chip chip-${state}">${text}</span>`;
const row = (ic, title, sub, right = '', state = '', href = '') => {
  const tag = href ? 'a' : 'div';
  return `<li data-s="${state}"><${tag} class="row"${href ? ` href="${href}"` : ''}><span class="dot">${icon(ic)}</span><span class="txt"><b>${title}</b><small>${sub}</small></span><strong>${right}</strong></${tag}></li>`;
};
const list = (items, empty) => `<div class="card-a">${items.length ? `<ul class="list">${items.join('')}</ul>` : `<p class="empty">${empty}</p>`}</div>`;
const projectCard = p => `<a class="project" href="#chantier/${p.id}">
  <div class="project-top"><span><b>${esc(p.title)}</b><small>${esc(who(p))}${p.stages.length ? ' · ' + euro(total(p)) : ''}</small></span>${chip(...STATUS[p.status])}</div>${track(p)}</a>`;

/* ---------- Écrans ---------- */
const VIEWS = {
  accueil() {
    const sum = db.projects.reduce((t, p) => t + held(p), 0);
    const todo = db.notifs.filter(n => n.for === role() && !n.read);
    return ['Bonjour ' + db.user.name, `<div class="card-a dark"><small>${role() === 'artisan' ? 'Réservé pour vos chantiers' : 'Votre argent encore protégé'}</small><span class="amount">${euro(sum)}</span>
      <a class="btn btn-lime" href="#nouveau">${icon('plus')}&nbsp;${role() === 'artisan' ? 'Nouveau devis' : 'Demander un devis'}</a></div>
      ${todo.length ? `<h2>À faire</h2>${list(todo.map(n => row('bell', esc(n.text), esc(find(n.project)?.title || ''), '›', 'submitted', '#chantier/' + n.project)), '')}` : ''}
      <h2>Vos chantiers</h2>${[...db.projects].reverse().map(projectCard).join('')}`];
  },

  chantier(id) {
    const p = find(id);
    if (!p) return ['Introuvable', '<p class="empty">Ce chantier n’existe plus.</p><a class="btn btn-dark" href="#accueil">Retour</a>'];
    db.notifs.forEach(n => { if (n.project === p.id && n.for === role()) n.read = true; });
    const i = p.stages.findIndex(s => s.state !== 'paid');
    return [p.title, `<div class="cols"><div>
      <div class="card-a dark"><small>Encore protégé · ${esc(who(p))}</small><span class="amount">${euro(held(p))}</span>${track(p)}
        <small style="margin-top:10px">${euro(paid(p))} versés${p.stages.length ? ' sur ' + euro(total(p)) : ''}</small></div>
      <h2>Étapes</h2>${list(p.stages.map((s, n) => row(s.state === 'paid' ? 'check' : 'flag', `${n + 1}. ${esc(s.name)}`, LABELS[s.state], euro(s.amount), s.state)), 'Le devis n’est pas encore rédigé.')}
      <h2>Historique</h2>${list(p.log.map(([ic, t, date, a]) => row(ic, esc(t), date, a ? euro(a) : '')), 'Rien pour le moment.')}
    </div><aside class="first-mobile">${next(p, i)}<div class="card-a"><a class="btn btn-grey" style="width:100%" href="#message/${p.id}">${icon('chat')}&nbsp;Écrire à ${esc(who(p))}</a></div></aside></div>`, true];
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

  paiements() {
    const moves = db.projects.flatMap(p => p.log.filter(l => l[3]).map(([ic, t, date, a]) => row(ic, esc(t), `${esc(p.title)} · ${date}`, euro(a), ic === 'check' ? 'paid' : '', '#chantier/' + p.id)));
    const sum = fn => euro(db.projects.reduce((t, p) => t + fn(p), 0));
    return [role() === 'artisan' ? 'Encaissements' : 'Paiements', `<div class="cols"><div class="card-a dark"><small>Encore réservé</small><span class="amount">${sum(held)}</span></div>
      <div class="card-a"><small class="muted">Déjà versé</small><div style="font-size:2rem;font-weight:800">${sum(paid)}</div></div></div><h2>Mouvements</h2>${list(moves, 'Aucun mouvement.')}`];
  },

  messages() {
    return ['Messages', list(db.projects.map(p => row('chat', esc(who(p)), esc(p.messages.at(-1)?.text || 'Démarrer la conversation · ' + p.title), '›', '', '#message/' + p.id)), 'Aucune conversation.')];
  },

  message(id) {
    const p = find(id);
    if (!p) return VIEWS.messages();
    return [who(p), `<p class="muted">${esc(p.title)}</p><div class="thread">${p.messages.map(m => `<p class="msg ${m.from === role() ? 'msg-r' : 'msg-l'}">${esc(m.text)}</p>`).join('') || '<p class="empty">Écrivez le premier message.</p>'}</div>
      <form class="send" data-form="message" data-id="${p.id}"><input name="text" required maxlength="300" autocomplete="off" placeholder="Votre message" aria-label="Votre message"><button class="btn btn-dark">Envoyer</button></form>`, true];
  },

  notifications() {
    const mine = db.notifs.filter(n => n.for === role());
    const html = list(mine.slice().reverse().map(n => row('bell', esc(n.text), esc(find(n.project)?.title || ''), '›', n.read ? '' : 'submitted', '#chantier/' + n.project)), 'Aucune notification.');
    mine.forEach(n => n.read = true);
    return ['Notifications', html, true];
  },

  profil() {
    return ['Profil', `<div class="card-a"><h3>${esc(db.user.name)}</h3><p class="muted">Compte ${role()} de démonstration</p></div>
      <h2>Réglages</h2><div class="card-a"><div class="btns" style="flex-direction:column">
      <button class="btn btn-grey" data-do="reset">Réinitialiser la démo</button>
      <a class="btn btn-grey" href="index.html">Retour au site</a>
      <button class="btn btn-dark" data-do="logout">Se déconnecter</button></div></div>
      <p class="note">Projet en cours de développement. Aucune somme réelle n’est en jeu et rien n’est envoyé.</p>`];
  }
};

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
  if (p.status === 'fini') return card('paid', 'Terminé', 'Chantier terminé', `${euro(total(p))} versés à l’artisan.`);

  const proof = (s.note ? `<p class="quote">${esc(s.note)}</p>` : '') + (s.photos ? `<div class="thumbs">${`<span title="Photo d’exemple">${icon('camera')}</span>`.repeat(s.photos)}</div>` : '');
  const label = `Étape ${i + 1} · ${LABELS[s.state]}`, a = euro(s.amount);
  if (s.state === 'doing') return pro
    ? card('doing', label, esc(s.name), `${a} réservés pour cette étape.`, btn('submit', 'Terminer l’étape', 'btn-lime'))
    : card('doing', label, esc(s.name), `${a} restent réservés. L’artisan vous préviendra.`);
  if (s.state === 'submitted') return pro
    ? card('submitted', label, 'En attente du client', `${a} seront versés après validation.`, '', proof)
    : card('submitted', label, 'Tout est conforme ?', 'Vérifiez sur place avant de répondre.', btn('approve', `Valider et verser ${a}`, 'btn-lime') + btn('dispute', 'Contester', 'btn-grey'), proof);
  return card('disputed', label, 'Contestation ouverte', `${a} restent réservés. La suite dépend de la procédure au contrat : un remboursement n’est pas automatique.`,
    btn('resume', 'Convenir d’une reprise'), `<p class="quote">${esc(s.reason)}</p>`);
}

/* ---------- Connexion ---------- */
function auth(mode, preset) {
  const signup = mode === 'inscription';
  const radio = v => `<label><input type="radio" name="role" value="${v}" ${(preset || 'particulier') === v ? 'checked' : ''}>${v === 'artisan' ? 'Artisan' : 'Particulier'}</label>`;
  return `<div class="auth"><div class="auth-card"><a class="logo" href="index.html"><i>${icon('check')}</i>Jalon</a>
    <h1>${signup ? 'Créer un compte' : 'Content de vous revoir'}</h1><p>Démo du projet : aucun mot de passe, rien n’est envoyé.</p>
    <form class="form" data-form="auth">${signup ? '<label>Prénom<input name="name" required maxlength="24" autocomplete="off" placeholder="Votre prénom"></label>' : ''}
    <fieldset><legend>Vous êtes</legend>${radio('particulier')}${radio('artisan')}</fieldset>
    <button class="btn btn-dark">${signup ? 'Créer mon compte démo' : 'Entrer dans la démo'}</button></form>
    <a class="auth-back" href="#${signup ? 'connexion' : 'inscription'}">${signup ? 'J’ai déjà un compte' : 'Créer un compte'}</a></div></div>`;
}

/* ---------- Routage ---------- */
let shown = '';
function render() {
  const hash = location.hash.slice(1) || 'accueil';
  const [name, id] = hash.split('/');
  const [base, preset] = name.split('-');
  const root = $('#root');
  if (base === 'connexion' || base === 'inscription' || !db.user) {
    root.innerHTML = auth(base === 'connexion' ? 'connexion' : 'inscription', preset);
    shown = hash;
    return;
  }
  const screen = VIEWS[name] ? name : 'accueil';
  const [title, html, back] = VIEWS[screen](id);
  const active = { chantier: 'accueil', nouveau: 'accueil', message: 'messages' }[screen] || screen;
  const unread = db.notifs.filter(n => n.for === role() && !n.read).length;
  const badge = unread ? `<span class="count">${unread}</span>` : '';
  const tab = (to, ic, label) => `<a href="#${to}"${active === to ? ' aria-current="page"' : ''}>${icon(ic)}${label}${to === 'accueil' ? badge : ''}</a>`;
  root.innerHTML = `<div class="shell">
    <nav class="side-nav" aria-label="Navigation de l’application"><a class="logo" href="index.html"><i>${icon('check')}</i>Jalon</a>
      <div class="tabs">${tab('accueil', 'home', 'Chantiers')}${tab('paiements', 'wallet', role() === 'artisan' ? 'Revenus' : 'Paiements')}${tab('messages', 'chat', 'Messages')}${tab('profil', 'user', 'Profil')}</div>
      <div class="side-foot"><span>Démo · données fictives</span><a href="index.html">Retour au site</a></div></nav>
    <main><div class="bar-top">${back ? `<button class="icon-btn" data-do="back" aria-label="Retour">${icon('back')}</button>` : ''}<h1>${esc(title)}</h1>
      <div class="role" role="group" aria-label="Voir en tant que">${['particulier', 'artisan'].map(r => `<button data-do="role" data-role="${r}" aria-pressed="${role() === r}">${r === 'artisan' ? 'Artisan' : 'Particulier'}</button>`).join('')}</div>
      <a class="icon-btn" href="#notifications" aria-label="Notifications, ${unread} non lues" style="position:relative">${icon('bell')}${unread ? `<span class="count" style="position:absolute;top:-4px;right:-4px">${unread}</span>` : ''}</a></div>
      <div class="view">${html}</div></main></div>`;
  if (shown !== hash) { scrollTo(0, 0); if (screen === 'message') scrollTo(0, document.body.scrollHeight); }
  shown = hash;
  save();
}

/* ---------- Actions ---------- */
let toastTimer;
function toast(text) {
  clearTimeout(toastTimer);
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2800);
}
const log = (p, ic, text, amount = 0) => p.log.unshift([ic, text, 'Aujourd’hui', amount]);
const notify = (to, text, p) => db.notifs.push({ for: to, text, project: p.id, read: false });
function commit(message) { save(); render(); if (message) toast(message); }

const dlg = $('#dlg');
function modal(html) { dlg.innerHTML = `<button class="close" data-do="close" aria-label="Fermer">×</button>${html}`; if (!dlg.open) dlg.showModal(); }
const current = p => p.stages.find(s => s.state !== 'paid');

const ACTIONS = {
  back() { history.length > 1 ? history.back() : location.hash = 'accueil'; },
  close() { dlg.close(); },
  role(el) { db.user.role = el.dataset.role; commit(`Vous voyez maintenant le côté ${el.dataset.role}`); },
  logout() { db.user = null; save(); location.hash = 'connexion'; },
  reset() { const user = db.user; db = seed(); db.user = user; save(); location.hash = 'accueil'; render(); toast('Démo réinitialisée'); },
  'add-line'() { const l = $('#lines'); if (l.children.length >= 8) return toast('8 étapes au maximum'); l.append(l.lastElementChild.cloneNode(true)); $$('input', l.lastElementChild).forEach(i => i.value = ''); $('input', l.lastElementChild).focus(); },
  'remove-line'(el) { if ($('#lines').children.length > 1) { el.closest('.line').remove(); sumLines(); } else toast('Il faut au moins une étape'); },
  accept(el, p) { p.status = 'accepte'; log(p, 'doc', 'Devis accepté'); notify('artisan', 'Votre devis a été accepté', p); commit('Devis accepté'); },
  refuse(el, p) {
    modal(`<h2 id="dlg-title">Demander une modification</h2><form class="form" data-form="refuse" data-id="${p.id}"><label>Ce qu’il faut changer<textarea name="text" rows="3" required maxlength="300"></textarea></label><button class="btn btn-dark">Envoyer à l’artisan</button></form>`);
  },
  pay(el, p) {
    modal(`<h2 id="dlg-title">Réserver les fonds</h2><p>${esc(p.title)}</p><div class="total"><span>Montant</span><span>${euro(total(p))}</span></div>
      <p class="quote">Paiement simulé. Dans le service prévu, cette étape se ferait chez un prestataire de paiement autorisé. Aucune coordonnée bancaire n’est demandée ici.</p>
      <div class="form"><button class="btn btn-lime" data-do="confirm-pay" data-id="${p.id}">Simuler le paiement</button></div>`);
  },
  'confirm-pay'(el, p) {
    modal('<div class="center-dlg"><h2 id="dlg-title">Paiement en cours</h2><div class="spinner"></div></div>');
    setTimeout(() => {
      if (p.status !== 'accepte') return;
      p.status = 'actif'; p.stages[0].state = 'doing';
      log(p, 'lock', 'Fonds réservés', total(p)); notify('artisan', 'Les fonds sont réservés, vous pouvez commencer', p);
      commit();
      modal(`<div class="center-dlg"><div class="done">${icon('lock')}</div><h2 id="dlg-title">${euro(total(p))} réservés</h2><p>L’artisan est prévenu et peut commencer.</p><div class="form"><button class="btn btn-dark" data-do="close">Voir le chantier</button></div></div>`);
    }, 1300);
  },
  submit(el, p) {
    modal(`<h2 id="dlg-title">Terminer l’étape</h2><p>${esc(current(p).name)}</p><form class="form" data-form="submit" data-id="${p.id}">
      <label>Ce qui a été fait<textarea name="note" rows="3" required maxlength="300"></textarea></label>
      <button type="button" class="btn btn-grey" data-do="photo">${icon('camera')}&nbsp;Ajouter une photo d’exemple</button><div class="thumbs" id="thumbs"></div>
      <button class="btn btn-dark">Envoyer au client</button></form>`);
  },
  photo() { const t = $('#thumbs'); if (t.children.length >= 4) return toast('4 photos au maximum'); t.insertAdjacentHTML('beforeend', `<span>${icon('camera')}</span>`); },
  approve(el, p) {
    const s = current(p);
    modal(`<h2 id="dlg-title">Valider cette étape ?</h2><p><b>${esc(s.name)}</b><br>${euro(s.amount)} seront versés à ${esc(p.artisan)}.</p>
      <div class="form"><button class="btn btn-lime" data-do="confirm-approve" data-id="${p.id}">Oui, valider et verser</button><button class="btn btn-grey" data-do="close">Pas encore</button></div>`);
  },
  'confirm-approve'(el, p) {
    const i = p.stages.findIndex(s => s.state !== 'paid'), s = p.stages[i];
    if (s?.state !== 'submitted') return dlg.close();
    s.state = 'paid';
    if (p.stages[i + 1]) p.stages[i + 1].state = 'doing'; else p.status = 'fini';
    log(p, 'check', `Étape ${i + 1} validée`, s.amount); notify('artisan', `${euro(s.amount)} débloqués pour l’étape ${i + 1}`, p);
    commit();
    modal(`<div class="center-dlg"><div class="done">${icon('check')}</div><h2 id="dlg-title">${euro(s.amount)} débloqués</h2><p>Le versement à ${esc(p.artisan)} est demandé.</p><div class="form"><button class="btn btn-dark" data-do="close">Continuer</button></div></div>`);
  },
  dispute(el, p) {
    modal(`<h2 id="dlg-title">Contester l’étape</h2><p>La somme reste réservée pendant l’examen.</p><form class="form" data-form="dispute" data-id="${p.id}"><label>Ce qui ne va pas<textarea name="reason" rows="3" required maxlength="300"></textarea></label><button class="btn btn-dark">Ouvrir la contestation</button></form>`);
  },
  resume(el, p) {
    const i = p.stages.findIndex(s => s.state !== 'paid');
    p.stages[i].state = 'doing';
    log(p, 'flag', `Étape ${i + 1} : reprise des travaux`); notify(other(), 'Une reprise des travaux est convenue', p); commit('Reprise enregistrée');
  }
};

const FORMS = {
  auth(data) {
    const r = data.get('role');
    db.user = { role: r, name: (data.get('name') || '').trim() || (r === 'artisan' ? 'Alex' : CLIENT) };
    save(); location.hash = 'accueil'; toast('Bienvenue dans la démo');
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
    const p = find(form.dataset.id), i = p.stages.findIndex(s => s.state !== 'paid');
    Object.assign(p.stages[i], { state: 'submitted', note: data.get('note').trim(), photos: $('#thumbs').children.length });
    log(p, 'bell', `Étape ${i + 1} soumise à validation`); notify('particulier', 'Une étape attend votre validation', p);
    dlg.close(); commit('Envoyé au client');
  },
  dispute(data, form) {
    const p = find(form.dataset.id), i = p.stages.findIndex(s => s.state !== 'paid');
    Object.assign(p.stages[i], { state: 'disputed', reason: data.get('reason').trim() });
    log(p, 'scale', `Étape ${i + 1} contestée`); notify('artisan', 'Une étape est contestée', p);
    dlg.close(); commit('Contestation ouverte');
  },
  message(data, form) {
    const p = find(form.dataset.id), text = data.get('text').trim();
    if (!text) return;
    p.messages.push({ from: role(), text });
    commit(); scrollTo(0, document.body.scrollHeight); $('.send input').focus();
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
document.addEventListener('input', e => { if (e.target.name === 'amount') sumLines(); });
addEventListener('hashchange', () => { dlg.close(); render(); });
render();
