'use strict';
/* Contestation d'une étape.
   opened    : le client a contesté, l'artisan doit répondre
   mediation : ils ne sont pas d'accord, le médiateur prépare un partage
   proposal  : le partage est proposé, chacun vote ; l'argent ne bouge que si les deux acceptent
   Chargé avant appli.js, dont il utilise les fonctions d'affichage au moment de l'appel. */
const Litige = (() => {
  const NAMES = { particulier: 'Le client', artisan: 'L’artisan', mediateur: 'Le médiateur' };
  const STEPS = ['Contestation', 'Réponse', 'Médiateur', 'Accord'];
  const PROGRESS = { opened: 1, mediation: 2, proposal: 3 };

  const start = (reason, photos = []) => ({ step: 'opened', thread: [{ from: 'particulier', text: reason, photos }], proposal: null, votes: {} });
  const of = s => s.dispute || (s.dispute = start(s.reason || 'Étape contestée.'));
  const disputed = p => { const s = current(p); return s && s.state === 'disputed' ? s : null; };
  const inMediation = p => { const s = disputed(p); return !!s && of(s).step !== 'opened'; };
  const open = () => db.projects.filter(inMediation);

  /* ---------- Affichage ---------- */
  const bar = (artisan, client) => `<div class="deal"><div class="split-bar" aria-hidden="true"><i style="flex:${artisan}"></i><i style="flex:${client}"></i></div>
    <div class="split-sums"><span><b>${euro(artisan)}</b><small>à l’artisan</small></span><span><b>${euro(client)}</b><small>rendus au client</small></span></div></div>`;
  const steps = d => `<ol class="case-steps">${STEPS.map((n, i) => `<li class="${i < PROGRESS[d.step] ? 'past' : i === PROGRESS[d.step] ? 'now' : ''}"${i === PROGRESS[d.step] ? ' aria-current="step"' : ''}>${n}</li>`).join('')}</ol>`;
  const thread = d => `<div class="case">${d.thread.map(m => `<div class="msg ${m.from === role() ? 'msg-r' : 'msg-l'}"><small>${m.from === role() ? 'Vous' : NAMES[m.from]}</small>${esc(m.text)}${Photos.thumbs(m.photos)}</div>`).join('')}</div>`;

  /* Carte affichée au client et à l'artisan sur le chantier */
  function card(p, i, s, draw, btn) {
    const d = of(s), pro = role() === 'artisan', a = euro(s.amount);
    const show = (title, text, buttons, extra = '') => draw('disputed', `Étape ${i + 1} · Contestée`, title, text, buttons, extra) + `<div class="card-a"><h3>La contestation</h3>${steps(d)}${thread(d)}</div>`;
    if (d.step === 'opened') return pro
      ? show('Le client conteste', `${a} restent bloqués tant que vous n’êtes pas d’accord.`, btn('resume', 'Je corrige', 'btn-lime') + btn('disagree', 'Je ne suis pas d’accord', 'btn-grey'))
      : show('Contestation envoyée', `${a} restent bloqués. ${esc(p.artisan)} doit vous répondre.`, btn('retract', 'Retirer ma contestation', 'btn-grey'));
    if (d.step === 'mediation') return show('Un médiateur examine', `Il lit vos deux versions et propose un partage. ${a} restent bloqués.`,
      pro ? btn('resume', 'Finalement, je corrige', 'btn-grey') : btn('retract', 'Retirer ma contestation', 'btn-grey'), '<p class="hint">Démo : touchez « Médiateur » en haut pour jouer son rôle.</p>');
    const sums = bar(d.proposal.artisan, d.proposal.client);
    if (d.votes[role()]) return show('Vous avez accepté', `L’argent bougera quand ${pro ? 'le client' : 'l’artisan'} aura accepté aussi.`, '', sums);
    return show('Un partage est proposé', 'L’argent ne bouge que si vous acceptez tous les deux.', btn('accept-deal', 'Accepter ce partage', 'btn-lime') + btn('refuse-deal', 'Refuser', 'btn-grey'), sums);
  }

  /* ---------- Écrans du médiateur ---------- */
  const VIEWS_MEDIATOR = {
    accueil() {
      const cases = open();
      return ['Dossiers', `<div class="card-a dark"><small>Somme bloquée dans vos dossiers</small><span class="amount">${euro(cases.reduce((t, p) => t + current(p).amount, 0))}</span>
        <small>Vous proposez un partage. Vous ne touchez jamais l’argent.</small></div>
        <h2>À examiner</h2>${list(cases.map(p => row('scale', esc(p.title), `${esc(p.client)} et ${esc(p.artisan)} · ${of(current(p)).step === 'proposal' ? 'en attente des réponses' : 'partage à proposer'}`, euro(current(p).amount), 'disputed', '#chantier/' + p.id)), 'Aucun dossier ouvert.')}
        <p class="note">Rôle de démo. Qui sera médiateur, et selon quelles règles, reste à définir.</p>`];
    },
    chantier(id) {
      const p = find(id);
      if (p) seen(p);
      if (!p || !inMediation(p)) return ['Dossier clos', '<p class="empty">Ce dossier n’a plus besoin de vous.</p><a class="btn btn-dark" href="#accueil">Voir les dossiers</a>', true];
      const s = current(p), d = of(s), i = p.stages.indexOf(s);
      const form = `<form class="form" data-form="propose" data-id="${p.id}" data-amount="${s.amount}">
        <label>Part de l’artisan<input type="range" name="share" min="0" max="100" step="5" value="50" aria-describedby="split-live"></label>
        <div id="split-live">${bar(...share(s.amount, 50))}</div>
        <label>Expliquez votre proposition<textarea name="why" rows="3" required maxlength="300"></textarea></label>
        <button class="btn btn-lime">Proposer ce partage</button></form>`;
      const vote = r => `<li>${NAMES[r]}<b>${d.votes[r] ? 'A accepté' : 'Pas encore répondu'}</b></li>`;
      const waiting = `<p class="muted">L’argent bougera seulement si les deux acceptent.</p>${d.proposal ? bar(d.proposal.artisan, d.proposal.client) : ''}<ul class="votes">${vote('particulier')}${vote('artisan')}</ul>`;
      return [p.title, `<div class="cols"><div><div class="card-a"><h3>Les deux versions</h3>${steps(d)}${thread(d)}</div>
        <div class="card-a"><h3>L’étape contestée</h3>${lines([['Étape', `${i + 1}. ${esc(s.name)}`], ['Montant bloqué', euro(s.amount)], ['Client', esc(p.client)], ['Artisan', esc(p.artisan)]])}${proof(s)}</div></div>
        <aside><div class="card-a next">${chip('disputed', d.step === 'proposal' ? 'Partage proposé' : 'À vous')}<h4>${d.step === 'proposal' ? 'En attente des réponses' : 'Proposez un partage'}</h4>${d.step === 'proposal' ? waiting : form}</div></aside></div>`, true];
    }
  };
  const share = (amount, percent) => { const artisan = Math.round(amount * percent / 100); return [artisan, amount - artisan]; };
  const preview = input => { $('#split-live').innerHTML = bar(...share(+input.form.dataset.amount, +input.value)); };

  /* ---------- Actions ---------- */
  const say = (d, text) => d.thread.push({ from: role(), text });
  const ask = (action, p, title, text, label, button) => modal(`<h2 id="dlg-title">${title}</h2><p>${text}</p><form class="form" data-form="${action}" data-id="${p.id}">
    <label>${label}<textarea name="text" rows="3" required maxlength="300"></textarea></label><button class="btn btn-dark">${button}</button></form>`);

  const actions = {
    disagree(el, p) { ask('disagree', p, 'Votre version', 'Le client et un médiateur la liront.', 'Pourquoi l’étape est conforme selon vous', 'Envoyer et demander un médiateur'); },
    resume(el, p) {
      const s = disputed(p); if (!s) return;
      const n = p.stages.indexOf(s) + 1;
      s.state = 'doing'; s.dispute = null;
      log(p, 'flag', `Étape ${n} : l’artisan corrige`); notify('particulier', 'L’artisan va corriger l’étape', p); commit('Le client est prévenu');
    },
    retract(el, p) {
      const s = disputed(p); if (!s) return;
      const n = p.stages.indexOf(s) + 1;
      s.state = 'submitted'; s.dispute = null;
      log(p, 'flag', `Étape ${n} : contestation retirée`); notify('artisan', 'Le client a retiré sa contestation', p); commit('Contestation retirée');
    },
    'accept-deal'(el, p) {
      const s = disputed(p); if (!s) return;
      const { artisan, client } = of(s).proposal;
      modal(`<h2 id="dlg-title">Accepter ce partage ?</h2><p>Si l’autre partie accepte aussi, l’argent part aussitôt et l’étape est close.</p>${bar(artisan, client)}
        <div class="form"><button class="btn btn-lime" data-do="confirm-deal" data-id="${p.id}">Oui, j’accepte</button><button class="btn btn-grey" data-do="close">Pas encore</button></div>`);
    },
    'refuse-deal'(el, p) { ask('refuse-deal', p, 'Refuser ce partage', 'L’argent reste bloqué. Le médiateur fera une autre proposition.', 'Ce qui ne vous convient pas', 'Refuser'); },
    'confirm-deal'(el, p) {
      const s = disputed(p), d = s && of(s);
      if (!d || d.step !== 'proposal' || role() === 'mediateur') { dlg.close(); return; }
      d.votes[role()] = true;
      const i = p.stages.indexOf(s);
      if (!(d.votes.particulier && d.votes.artisan)) {
        log(p, 'check', `Étape ${i + 1} : partage accepté par ${role() === 'artisan' ? 'l’artisan' : 'le client'}`);
        notify(other(), 'L’autre partie accepte le partage, à vous de répondre', p);
        dlg.close(); commit('Votre accord est enregistré');
        return;
      }
      const { artisan, client } = d.proposal;
      Argent.settle(db.book, { project: p.id, stage: i, artisan, client, date: today() });
      s.state = 'settled'; s.deal = { artisan, client, date: today() };
      if (p.stages[i + 1]) p.stages[i + 1].state = 'doing'; else p.status = 'fini';
      log(p, 'scale', `Étape ${i + 1} : partage appliqué`, s.amount);
      if (artisan) notify('artisan', `Vous avez reçu ${euro(artisan)} après le partage`, p, 'argent');
      if (client) notify('particulier', `${euro(client)} vous sont rendus après le partage`, p, 'argent');
      commit();
      modal(`<div class="center-dlg"><div class="done">${icon('check')}</div><h2 id="dlg-title">Accord trouvé</h2><p>Les deux ont accepté, l’argent est parti.</p>${bar(artisan, client)}
        <div class="form"><button class="btn btn-dark" data-do="close">Continuer</button><a class="btn btn-grey" href="#argent">Voir où est l’argent</a></div></div>`);
    },
    deal(el, p) {
      const s = p.stages[+el.dataset.stage];
      const refs = db.book.moves.filter(m => m.project === p.id && m.stage === +el.dataset.stage).map(m => m.ref).join(', ');
      modal(`<h2 id="dlg-title">Partage de l’étape</h2><p>${esc(s.name)}</p>${bar(s.deal.artisan, s.deal.client)}${lines([['Montant de l’étape', euro(s.amount)], ['Accepté par', 'Le client et l’artisan'], ['Date', s.deal.date], ['Références', refs]])}<p class="fake-note">Démo, sans valeur. Argent fictif.</p>`);
    }
  };

  const forms = {
    dispute(data, form) {
      const p = find(form.dataset.id), s = current(p);
      if (!s || s.state !== 'submitted') return dlg.close();
      s.state = 'disputed'; s.dispute = start(data.get('reason').trim(), Photos.take());
      log(p, 'scale', `Étape ${p.stages.indexOf(s) + 1} contestée`); notify('artisan', 'Le client conteste une étape', p);
      dlg.close(); commit('L’argent reste bloqué');
    },
    disagree(data, form) {
      const p = find(form.dataset.id), s = disputed(p); if (!s) return dlg.close();
      const d = of(s);
      say(d, data.get('text').trim()); d.step = 'mediation';
      log(p, 'scale', 'Médiateur demandé'); notify('particulier', 'L’artisan n’est pas d’accord, un médiateur examine', p); notify('mediateur', 'Nouveau dossier à examiner', p);
      dlg.close(); commit('Un médiateur est saisi');
    },
    propose(data, form) {
      const p = find(form.dataset.id), s = disputed(p); if (!s) return;
      const d = of(s), [artisan, client] = share(s.amount, +data.get('share'));
      d.proposal = { artisan, client }; d.votes = {}; d.step = 'proposal';
      say(d, `Je propose ${euro(artisan)} à l’artisan et ${euro(client)} rendus au client. ${data.get('why').trim()}`);
      log(p, 'scale', 'Partage proposé par le médiateur');
      ['particulier', 'artisan'].forEach(r => notify(r, 'Le médiateur propose un partage', p));
      commit('Proposition envoyée aux deux');
    },
    'refuse-deal'(data, form) {
      const p = find(form.dataset.id), s = disputed(p); if (!s) return dlg.close();
      const d = of(s);
      if (d.step !== 'proposal') return dlg.close();
      say(d, `Je refuse ce partage. ${data.get('text').trim()}`);
      d.step = 'mediation'; d.votes = {}; d.proposal = null;
      log(p, 'scale', 'Partage refusé'); notify(other(), 'Le partage est refusé, l’argent reste bloqué', p); notify('mediateur', 'Un partage a été refusé', p);
      dlg.close(); commit('L’argent reste bloqué');
    }
  };

  return { open, card, preview, actions, forms, VIEWS: VIEWS_MEDIATOR };
})();
