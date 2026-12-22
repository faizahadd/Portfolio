const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${name}"/></svg>`;

/* 0. Petits morceaux de dessin répétitifs */
{
  const rays = Array.from({ length: 36 }, (_, i) => `<path d="M250 40V20" transform="rotate(${i * 10} 250 172) translate(0 14)"/>`).join('');
  $('rayons').innerHTML = $('rayons2').innerHTML = rays;
  const heat = ['#1d3fd8', '#6f8bff', '#ffe08a', '#ffc928', '#ff8a3c', '#e2301f', '#8f130a'];
  let cells = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
    cells += `<rect x="${138 + c * 57}" y="${274 + r * 73}" width="51" height="66" rx="5" fill="${heat[c + 3 - r]}"/>`;
  $('matrice').innerHTML = cells;
  $('locks').innerHTML = [200, 360, 520].map(y =>
    `<g><path d="M214 ${y}v-26a36 36 0 0 1 72 0v26" fill="none" stroke="#fff" stroke-width="14"/><rect x="198" y="${y - 4}" width="104" height="80" rx="12" fill="#ffc928" stroke="#16131c" stroke-width="6"/><circle cx="250" cy="${y + 28}" r="11"/><path d="M244 ${y + 30}h12l5 26h-22z"/></g>`).join('');
}

/* 1. La grande carte : on la fait tourner à la main, et le fond tourne avec elle. */
{
  const stage = $('stage'), tilt = $('tilt'), sides = $('sides');
  const REST = -8;
  let a = REST, v = 0, goal = REST, drag = null, busy = false, last = 0;

  const show = () => {
    stage.style.setProperty('--a', a + 'deg');
    const turned = ((a % 360) + 360) % 360;
    sides.dataset.side = turned > 90 && turned < 270 ? 'attaque' : 'defense';
  };
  const wake = () => { if (!busy) { busy = true; last = performance.now(); requestAnimationFrame(step); } };
  function step(now) {
    const dt = Math.min(.032, (now - last) / 1000); last = now;
    if (!drag) { // ressort amorti vers la position de repos
      v += ((goal - a) * 60 - v * 9) * dt;
      a += v * dt;
      if (Math.abs(goal - a) < .05 && Math.abs(v) < .5) { a = goal; v = 0; show(); busy = false; return; }
    }
    show();
    requestAnimationFrame(step);
  }
  const angleAt = e => {
    const b = tilt.getBoundingClientRect();
    return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI;
  };
  const settle = to => { goal = to; if (calm) { a = goal; show(); } else wake(); };
  const nearest = x => REST + Math.round((x - REST) / 180) * 180;

  tilt.addEventListener('pointerdown', e => { drag = { at: angleAt(e), t: performance.now() }; v = 0; tilt.setPointerCapture(e.pointerId); wake(); });
  tilt.addEventListener('pointermove', e => {
    if (!drag) return;
    const at = angleAt(e), now = performance.now();
    const d = ((at - drag.at + 540) % 360) - 180;
    a += d; v = v * .6 + d / Math.max(.008, (now - drag.t) / 1000) * .4;
    drag = { at, t: now };
  });
  const drop = () => { if (!drag) return; drag = null; v = Math.max(-1400, Math.min(1400, v)); settle(nearest(a + v * .22)); };
  tilt.addEventListener('pointerup', drop);
  tilt.addEventListener('pointercancel', drop);
  $('turn').addEventListener('click', () => settle(goal + 180));

  if (!calm) {
    $('accueil').addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      tilt.style.setProperty('--ry', x * 16 + 'deg');
      tilt.style.setProperty('--rx', -y * 12 + 'deg');
      tilt.style.setProperty('--s', 50 - x * 130 + '%');
    });
    a = REST - 200; // la carte est distribuée à l'arrivée
    wake();
  }
  show();
}

/* 2. Les projets s'empilent. Une carte plus haute que l'écran défile d'abord jusqu'en bas. */
{
  const cards = [...document.querySelectorAll('.deal')];
  const fit = () => cards.forEach(c => c.style.setProperty('--top', Math.min(56, innerHeight - c.offsetHeight) + 'px'));
  const sizes = new ResizeObserver(fit);
  cards.forEach(c => sizes.observe(c));
  addEventListener('resize', fit);
  fit();
}

/* 3. Mental poker : ElGamal à clé partagée, avec preuve de Chaum-Pedersen.
   Chaque joueur i garde un secret x_i et publie h_i = g^x_i. La clé commune est h = h_1 h_2 h_3.
   Une carte m est chiffrée en (c1, c2) = (g^r, m h^r). Pour l'ouvrir, chacun donne d_i = c1^x_i
   et prouve, sans révéler x_i, que c'est bien le même x_i que dans h_i.
   Une fausse clé donne une preuve qui ne se vérifie pas : la triche est vue.
   Version pédagogique : 63 bits, c'est bien trop petit pour être sûr. */
{
  const P = 9223372036854771239n, Q = 4611686018427385619n, G = 4n; // P = 2Q + 1, tous deux premiers
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R', 'A'];
  const FULL = { V: 'valet', D: 'dame', R: 'roi', A: 'as' };
  const SUITS = [['pique'], ['coeur', 1], ['trefle'], ['carreau', 1]];
  const SPOKEN = { pique: 'pique', coeur: 'cœur', trefle: 'trèfle', carreau: 'carreau' };
  const hand = $('hand'), say = $('status'), again = $('deal'), cheat = $('cheat'), table = $('table');
  const keys = [...document.querySelectorAll('[data-player]')];

  const pow = (b, e) => { let r = 1n; for (b %= P; e > 0n; e >>= 1n) { if (e & 1n) r = r * b % P; b = b * b % P; } return r; };
  const rnd = () => crypto.getRandomValues(new BigUint64Array(1))[0] % (Q - 1n) + 1n;
  const hex = c => (c.c1.toString(16).padStart(16, '0') + c.c2.toString(16).padStart(16, '0')).repeat(8);
  const encode = id => BigInt(id + 2) ** 2n; // un carré est toujours dans le bon sous-groupe
  const decode = new Map(Array.from({ length: 52 }, (_, id) => [encode(id), id]));
  let secrets, publics, cards, used, noise;

  // Le joueur connaît x. Le vérificateur ne voit que h, c1, d et trois nombres.
  function proofHolds(x, h, c1, d) {
    const w = rnd(), t1 = pow(G, w), t2 = pow(c1, w); // engagement
    const e = rnd();                                 // défi tiré par les autres joueurs
    const z = (w + e * x) % Q;                       // réponse
    return pow(G, z) === t1 * pow(h, e) % P && pow(c1, z) === t2 * pow(d, e) % P;
  }

  function deal() {
    clearInterval(noise);
    secrets = [rnd(), rnd(), rnd()];
    publics = secrets.map(x => pow(G, x));
    const h = publics.reduce((m, p) => m * p % P, 1n);
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Number(rnd() % BigInt(i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    cards = deck.slice(0, 5).map(id => { const r = rnd(); return { c1: pow(G, r), c2: encode(id) * pow(h, r) % P }; });
    used = 0;
    table.className = 'table'; hand.className = 'hand';
    hand.setAttribute('aria-label', 'Cinq cartes chiffrées');
    hand.innerHTML = cards.map((c, i) => `<li style="--i:${i - 2}"><div class="in"><div class="back" aria-hidden="true"><span>${hex(c)}</span></div><div class="face2"></div></div></li>`).join('');
    keys.forEach(b => { b.disabled = b.hidden = false; });
    cheat.hidden = false; again.hidden = true;
    say.textContent = 'Votre main est chiffrée. Il faut les clés des trois joueurs pour la lire.';
  }

  function refresh() {
    const backs = [...hand.querySelectorAll('.back span')];
    const show = () => backs.forEach((el, i) => { el.textContent = hex(cards[i]); });
    clearInterval(noise);
    if (calm) return show();
    let n = 9;
    noise = setInterval(() => {
      if (n-- > 0) return backs.forEach(el => { el.textContent = hex({ c1: rnd(), c2: rnd() }); });
      clearInterval(noise); show();
    }, 45);
  }

  function nameHand(ids) {
    const r = ids.map(i => i % 13).sort((a, b) => a - b), n = {};
    r.forEach(x => { n[x] = (n[x] || 0) + 1; });
    const same = Object.values(n).sort((a, b) => b - a).join('');
    const flush = ids.every(i => (i / 13 | 0) === (ids[0] / 13 | 0));
    const run = same === '11111' && (r[4] - r[0] === 4 || r.join() === '0,1,2,3,12');
    if (run && flush) return 'Quinte flush, incroyable';
    if (same === '41') return 'Un carré';
    if (same === '32') return 'Un full';
    if (flush) return 'Une couleur';
    if (run) return 'Une suite';
    return { 311: 'Un brelan', 221: 'Deux paires', 2111: 'Une paire' }[same] || 'Pas de combinaison';
  }

  function finish() {
    keys.forEach(b => { b.hidden = true; }); cheat.hidden = true; again.hidden = false;
    again.focus({ preventScroll: true });
  }

  function reveal() {
    const ids = cards.map(c => decode.get(c.c2));
    hand.querySelectorAll('.face2').forEach((el, i) => {
      const rank = RANKS[ids[i] % 13], [suit, red] = SUITS[ids[i] / 13 | 0];
      el.className = red ? 'face2 r' : 'face2';
      el.innerHTML = `<b>${rank}${icon(suit)}</b><b>${rank}${icon(suit)}</b>${icon(suit)}`;
    });
    hand.classList.add('open');
    hand.setAttribute('aria-label', 'Main dévoilée : ' + ids.map(i => `${FULL[RANKS[i % 13]] || RANKS[i % 13]} de ${SPOKEN[SUITS[i / 13 | 0][0]]}`).join(', '));
    say.textContent = nameHand(ids) + '. S\'il avait manqué une seule clé, personne n\'aurait rien vu.';
    finish();
  }

  // Chaque joueur donne sa part ; les autres vérifient la preuve avant de l'accepter.
  function give(player, x) {
    const shares = cards.map(c => pow(c.c1, x));
    if (!cards.every((c, i) => proofHolds(x, publics[player], c.c1, shares[i]))) return false;
    cards.forEach((c, i) => { c.c2 = c.c2 * pow(shares[i], P - 2n) % P; });
    return true;
  }

  keys.forEach(b => b.addEventListener('click', () => {
    if (!give(+b.dataset.player, secrets[b.dataset.player])) return;
    b.disabled = true; used++;
    if (b.dataset.player === '2') cheat.hidden = true;
    if (used === 3) { clearInterval(noise); return reveal(); }
    refresh();
    say.textContent = used === 1 ? 'Une part est retirée, preuve vérifiée. Les cartes restent illisibles.' : 'Deux parts retirées, et toujours rien à lire. Il manque une clé.';
  }));
  cheat.addEventListener('click', () => {
    let fake = rnd(); while (fake === secrets[2]) fake = rnd();
    if (give(2, fake)) return; // en pratique, n'arrive jamais
    table.classList.add('caught');
    say.innerHTML = '<span>Triche repérée. Votre preuve ne correspond pas à votre clé publique, la main reste fermée. <code></code></span>';
    say.querySelector('code').textContent = atob('Rkh7bGFfY29uZmlhbmNlX3NlX3Byb3V2ZX0=');
    finish();
  });
  again.addEventListener('click', () => { deal(); keys[0].focus({ preventScroll: true }); });
  deal();
  // La zone des boutons garde sa hauteur, pour que rien ne bouge pendant la partie.
  const box = $('keys');
  const hold = () => { if (again.hidden) { box.style.minHeight = ''; box.style.minHeight = box.offsetHeight + 'px'; } };
  document.fonts.ready.then(hold);
  addEventListener('resize', hold);
}

/* 4. Parcours : les barres sont placées à partir des dates écrites dans le HTML. */
{
  const month = s => { const [y, m] = s.split('-').map(Number); return y * 12 + m - 1; };
  const start = month('2021-01'), total = month('2028-01') - start;
  const pc = m => (m - start) / total * 100 + '%';
  const now = new Date(), today = now.getFullYear() * 12 + now.getMonth() + now.getDate() / 31;
  const line = today < start + total ? `<u style="--l:${pc(today)}"></u>` : '';
  const list = $('years');
  for (const li of list.children) {
    const from = month(li.dataset.from), to = month(li.dataset.to);
    li.insertAdjacentHTML('beforeend', `<div class="track" aria-hidden="true" style="--y:${100 / 7}%"><i style="--l:${pc(from)};--n:${(to - from) / total * 100}%"></i>${line}</div>`);
  }
  // une image de fond en % se cale mal : on dessine les années en pixels
  const grid = new ResizeObserver(es => es.forEach(e => e.target.style.setProperty('--y', e.contentRect.width / 7 + 'px')));
  list.querySelectorAll('.track').forEach(t => grid.observe(t));
  list.insertAdjacentHTML('afterbegin', `<li class="axis" aria-hidden="true"><div class="today">${line ? 'En pointillés : aujourd\'hui' : ''}</div><div class="track">${[2021, 2022, 2023, 2024, 2025, 2026, 2027].map((y, i) => `<span style="--l:${i / 7 * 100}%">${y}</span>`).join('')}</div></li>`);
}

/* 5. Le joker. Les clés ne sont pas en clair ici : on compare des empreintes SHA-256. */
{
  const HASHES = ['8b07b76ed7b805366dc1ac481f305824b2635eea15d4244c9a46f606f2d8aa97', '2e5e540d08059f810da0b61fda677d5b03903f147a7fb7a295449c33bd55adba', '254cb1c3f1237fa045ea2d5d49ef92af0a1b983f6c51476a0a92d1ad294275c2'];
  const card = $('jcard'), locks = [...$('locks').children], verdict = $('verdict');
  let found = [];
  try { found = (JSON.parse(localStorage.getItem('fh-joker')) || []).filter(i => i in HASHES); } catch { /* stockage indisponible */ }
  const left = () => ['Le joker est à vous. Vous cherchez, vous trouvez : on devrait se parler.', 'Plus qu\'une serrure.', 'Encore deux serrures.', 'Trois serrures fermées.'][3 - found.length];
  const paint = () => { card.dataset.open = found.length; locks.forEach((l, i) => l.classList.toggle('off', found.includes(i))); };
  const rain = () => {
    if (calm) return;
    const suits = [['pique', '#fff'], ['coeur', '#e2301f'], ['trefle', '#ffc928'], ['carreau', '#6f8bff']];
    for (let i = 0; i < 48; i++) {
      const [s, color] = suits[i % 4], el = document.createElement('div');
      el.className = 'rain'; el.innerHTML = icon(s); el.style.cssText = `left:${Math.random() * 96}vw;fill:${color}`;
      document.body.append(el);
      el.animate([{ transform: 'none' }, { transform: `translateY(125vh) rotate(${Math.random() * 720 - 360}deg)` }], { duration: 1800 + Math.random() * 2200, delay: Math.random() * 900, easing: 'ease-in', fill: 'both' }).onfinish = () => el.remove();
    }
  };
  $('unlock').addEventListener('submit', async e => {
    e.preventDefault();
    const text = $('key').value.trim();
    if (!text) { verdict.textContent = 'Collez une clé de la forme FH{...}.'; return; }
    if (!crypto.subtle) { verdict.textContent = 'Le défi a besoin d\'une page en https.'; return; }
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const i = HASHES.indexOf(Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(''));
    if (i < 0) { verdict.textContent = /^SU\{/.test(text) ? 'Bonne piste, mais elle est encore chiffrée.' : 'Cette clé n\'ouvre rien. Vérifiez la casse et les accolades.'; return; }
    if (found.includes(i)) { verdict.textContent = 'Cette serrure est déjà ouverte.'; return; }
    found.push(i); $('key').value = '';
    try { localStorage.setItem('fh-joker', JSON.stringify(found)); } catch { /* tant pis */ }
    paint(); verdict.textContent = left();
    if (found.length === 3) rain();
  });
  paint(); verdict.textContent = left();
}

/* 6. Copier l'adresse */
$('copy').addEventListener('click', async () => {
  const b = $('copy');
  try { await navigator.clipboard.writeText('haddadifaiza03@gmail.com'); b.textContent = 'Adresse copiée'; }
  catch { b.textContent = 'Copie bloquée, sélectionnez l\'adresse'; }
  setTimeout(() => { b.textContent = 'Copier l\'adresse'; }, 2500);
});
