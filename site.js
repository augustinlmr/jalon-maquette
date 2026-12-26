'use strict';
/* Partagé par toutes les pages vitrine : en-tête, pied de page et petites interactions. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const here = location.pathname.split('/').pop() || 'index.html';
  const links = [['fonctionnement', 'Fonctionnement'], ['particuliers', 'Particuliers'], ['artisans', 'Artisans'], ['securite', 'Sécurité'], ['faq', 'FAQ']]
    .map(([f, l]) => `<a href="${f}.html"${here === f + '.html' || here === f ? ' aria-current="page"' : ''}>${l}</a>`).join('');

  $('main').insertAdjacentHTML('beforebegin', `<header class="top"><div class="wrap top-in">
    <a class="logo" href="index.html"><i><svg class="ic"><use href="#i-check"/></svg></i>Jalon</a>
    <nav class="nav" id="nav" aria-label="Navigation principale">${links}<a class="nav-login" href="app.html#connexion">Se connecter</a></nav>
    <div class="top-actions"><a class="top-login" href="app.html#connexion">Se connecter</a><a class="btn btn-lime btn-sm" href="app.html#inscription">Essayer l’appli</a>
    <button class="burger" aria-expanded="false" aria-controls="nav" aria-label="Ouvrir le menu"><span></span><span></span></button></div></div></header>`);
  $('main').insertAdjacentHTML('afterend', `<footer class="foot">
  <div class="wrap foot-in">
    <div><span class="logo"><i><svg class="ic"><use href="#i-check"/></svg></i>Jalon</span><p>Le paiement des travaux, étape par étape. Projet en cours de développement.</p></div>
    <nav aria-label="Le service"><b>Le service</b><a href="fonctionnement.html">Fonctionnement</a><a href="particuliers.html">Espace particulier</a><a href="artisans.html">Espace artisan</a><a href="securite.html">Sécurité</a><a href="contact.html">Contact</a></nav>
    <nav aria-label="Informations"><b>Informations</b><a href="mentions-legales.html">Mentions légales</a><a href="confidentialite.html">Confidentialité</a><a href="conditions.html">Conditions générales</a></nav>
  </div>
</footer>`);

  const burger = $('.burger'), nav = $('#nav');
  const toggle = open => {
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  };
  burger.addEventListener('click', () => toggle(!nav.classList.contains('open')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });

  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(el => seen.observe(el));

  /* Téléphone de l'accueil */
  const sheet = $('[data-action="hero"]');
  if (sheet) {
    let done = false;
    const draw = () => {
      $('[data-held]').textContent = done ? '2 500 €' : '5 500 €';
      $('[data-paid]').textContent = done ? '7 500 €' : '4 500 €';
      $('[data-track]').innerHTML = [[2000, 'paid'], [2500, 'paid'], [3000, done ? 'paid' : 'submitted'], [2500, done ? 'doing' : 'todo']]
        .map(([w, s]) => `<i style="--w:${w}" data-s="${s}"></i>`).join('');
      sheet.innerHTML = done
        ? `<span class="chip chip-paid">Étape 3 validée</span><h4>3 000 € débloqués</h4><p>Le versement à Entreprise Martin est demandé.</p><div class="btns"><a class="btn btn-dark" href="app.html#inscription">Continuer dans l’appli</a><button class="btn btn-grey" data-hero>Revoir</button></div>`
        : `<span class="chip">Étape 3 · À valider</span><h4>Tout est conforme ?</h4><p><b>Installation et rénovation</b></p><p>Vérifiez sur place. Valider déclenche le versement.</p><div class="btns"><button class="btn btn-lime" data-hero>Valider et verser 3 000 €</button><a class="btn btn-grey" href="app.html#inscription">Contester</a></div>`;
      $('#push').classList.toggle('show', done);
      $('#push-title').textContent = '3 000 € débloqués';
      $('#push-text').textContent = 'Versement à Entreprise Martin demandé';
      if (done) setTimeout(() => $('#push').classList.remove('show'), 4000);
    };
    sheet.addEventListener('click', e => { if (e.target.closest('[data-hero]')) { done = !done; draw(); } });
    draw();
  }

  /* Les quatre écrans du fonctionnement */
  const screen = $('#screen');
  if (screen) {
    const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;
    const icon = id => `<svg class="ic"><use href="#i-${id}"/></svg>`;
    const SCREENS = [
      `<h4>Votre devis</h4><div class="box">${row('Préparation et démolition', '2 000 €')}${row('Plomberie et électricité', '2 500 €')}${row('Installation et rénovation', '3 000 €')}${row('Finitions et livraison', '2 500 €')}${row('Total', '10 000 €')}</div><div class="cta-fake">Devis accepté par les deux</div>`,
      `<div class="orb">${icon('lock')}</div><div class="big">10 000 €</div><p>Réservés chez le prestataire de paiement. L’artisan voit que les fonds sont là.</p><div class="cta-fake">Paiement confirmé</div>`,
      `<h4>Étape 3 en cours</h4><div class="box">${row('Cloisons et isolation', 'Fait')}${row('Sol cuisine et séjour', 'Fait')}${row('Pose des meubles', 'En cours')}${row('Montant de l’étape', '3 000 €')}</div><div class="cta-fake">Envoyer à validation</div>`,
      `<div class="orb">${icon('check')}</div><div class="big">3 000 €</div><p>Étape 3 validée. Le versement à l’artisan est demandé.</p><div class="cta-fake">Voir l’historique</div>`
    ];
    const tabs = $$('[role="tab"]');
    const select = i => {
      tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; });
      screen.setAttribute('aria-labelledby', 't' + i);
      screen.innerHTML = `<div class="in">${SCREENS[i]}</div>`;
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(i));
      t.addEventListener('keydown', e => {
        const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); const n = (i + d + 4) % 4; select(n); tabs[n].focus(); }
      });
    });
    select(0);
  }

  /* Contact */
  const form = $('#contact');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const name = new FormData(form).get('prenom').trim();
      form.innerHTML = '<h3></h3><p>Votre message est prêt. Comme c’est une maquette, il n’est pas parti.</p><a class="btn btn-dark" href="app.html#inscription">Essayer l’appli</a>';
      $('h3', form).textContent = `Merci ${name}.`;
    });
    $('[data-focus="contact"]')?.addEventListener('click', () => { form.scrollIntoView(); $('input[name="prenom"]')?.focus({ preventScroll: true }); });
  }
})();
