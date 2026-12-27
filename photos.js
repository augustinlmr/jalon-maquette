'use strict';
/* Photos de chantier : réduites sur l'appareil, gardées dans le navigateur, jamais envoyées.
   Une photo est soit une image en texte (data:...), soit un dessin d'exemple ("ex0" à "ex2"). */
const Photos = (() => {
  const MAX = 4, SIDE = 900;
  const draw = inner => `<svg viewBox="0 0 80 80" role="img" aria-label="Photo d’exemple">${inner}</svg>`;
  const SAMPLES = [
    /* cloison */ draw('<path fill="#dfe6e2" d="M0 0h80v80H0z"/><path fill="#c3cfc9" d="M0 58h80v22H0z"/><path fill="#f6f8f7" d="M12 10h56v48H12z"/><path stroke="#b9c6bf" stroke-width="2" d="M31 10v48M49 10v48"/><path fill="#ffab2e" d="M60 30h12v28H60z"/><path stroke="#b35c00" stroke-width="2" d="M60 37h12M60 45h12"/>'),
    /* sol */ draw('<path fill="#eef2f0" d="M0 0h80v34H0z"/><path fill="#d8a86c" d="M0 34h80v46H0z"/><path stroke="#b98647" stroke-width="2" d="M0 48h80M0 64h80M22 34v14M56 34v14M38 48v16M70 48v16M14 64v16M50 64v16"/><path fill="#c6f24e" d="M30 8h20v18H30z"/><path stroke="#fff" stroke-width="2" d="M40 8v18"/>'),
    /* meubles */ draw('<path fill="#e6ece9" d="M0 0h80v80H0z"/><path fill="#0f7a52" d="M8 12h28v20H8zM44 12h28v20H44z"/><path fill="#143a30" d="M8 48h64v24H8z"/><path fill="#ffcf7a" d="M5 43h70v6H5z"/><path stroke="#c6f24e" stroke-width="2" stroke-linecap="round" d="M30 22h2M48 22h2M24 56h6M50 56h6"/>')
  ];
  let picked = [];

  const all = v => Array.isArray(v) ? v : Array.from({ length: v || 0 }, (_, i) => 'ex' + i % 3);
  const pic = x => /^ex\d$/.test(x) ? SAMPLES[+x[2] % 3] : `<img src="${esc(x)}" alt="Photo du chantier">`;
  const thumbs = v => all(v).length ? `<div class="thumbs">${all(v).map(x => `<button type="button" data-do="photo-open" aria-label="Agrandir la photo">${pic(x)}</button>`).join('')}</div>` : '';

  /* Bloc à placer dans un formulaire ; take() rend ensuite les photos choisies */
  function picker(label) {
    picked = [];
    return `<div class="picker"><label class="btn btn-grey">${icon('camera')}&nbsp;${label}<input type="file" accept="image/*" multiple data-photos></label>
      <button type="button" class="link" data-do="photo-sample">Utiliser une photo d’exemple</button>
      <div class="thumbs" id="thumbs"></div><p class="error" id="photo-error" role="alert" hidden></p></div>`;
  }
  const say = text => { const e = $('#photo-error'); if (e) { e.textContent = text; e.hidden = !text; } };
  function refresh() {
    const box = $('#thumbs');
    if (box) box.innerHTML = picked.map((x, i) => `<button type="button" data-do="photo-remove" data-i="${i}" aria-label="Retirer la photo">${pic(x)}<i aria-hidden="true">×</i></button>`).join('');
  }

  const shrink = file => new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', .65));
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('illisible')); };
    img.src = url;
  });

  async function add(input) {
    const files = [...input.files], send = $('.btn-dark', input.form);
    input.value = '';
    say('');
    if (send) send.disabled = true;
    let problem = '';
    for (const f of files) {
      if (picked.length >= MAX) { problem = `${MAX} photos au maximum.`; break; }
      try { picked.push(await shrink(f)); } catch { problem = 'Une image n’a pas pu être lue.'; }
    }
    if (send) send.disabled = false;
    refresh();
    say(problem);
  }

  const actions = {
    'photo-sample'() { if (picked.length >= MAX) return say(`${MAX} photos au maximum.`); picked.push('ex' + picked.length % 3); refresh(); },
    'photo-remove'(el) { picked.splice(+el.dataset.i, 1); say(''); refresh(); },
    'photo-open'(el) { modal(`<h2 id="dlg-title">Photo du chantier</h2><div class="photo-full">${el.innerHTML}</div>`); }
  };
  const take = () => { const list = picked; picked = []; return list; };
  return { thumbs, picker, add, take, actions };
})();
