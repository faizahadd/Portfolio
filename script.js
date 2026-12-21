/* 1. Mur chiffré : la loupe suit la souris et montre le texte en clair. */
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let openWall = () => {};
{
    const canvas = document.getElementById('wall');
    const hero = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const layer = document.createElement('canvas'); // le texte chiffré, dessiné une seule fois
    const base = layer.getContext('2d');
    const CW = 13, CH = 22;
    const TEXT = 'mental poker : jouer sans arbitre + reponse a incident : collecter, analyser, comprendre + ' +
        'ebios rm : mesurer le risque + proxmox : des machines pour tous + phishing : apprendre a se mefier + ' +
        'sanofi : proteger et mettre a jour + ctf : chercher encore + rsa, elgamal, preuves sans rien reveler + ';
    const HIDDEN = atob('Rkh7Ymllbl92dV9zb3VzX2xhX2xvdXBlfQ==');
    const HEX = '0123456789abcdef';
    const anyHex = () => HEX[Math.random() * 16 | 0];

    let W, H, cols, rows, plain, cipher, scale;
    let x = 0, y = 0, tx = 0, ty = 0, boost = 0, lastMove = -1e9, visible = true, running = false;

    function paintCell(c, r) {
        base.fillStyle = '#060b1a';
        base.fillRect(c * CW, r * CH, CW, CH);
        base.fillStyle = (c * 7 + r * 13) % 11 ? '#1f4168' : '#2f6f96';
        base.fillText(cipher[r][c], c * CW + 2, r * CH + 16);
    }

    function resize() {
        W = hero.clientWidth; H = hero.clientHeight;
        scale = Math.min(devicePixelRatio || 1, 2);
        for (const k of [canvas, layer]) { k.width = W * scale; k.height = H * scale; }
        cols = Math.ceil(W / CW); rows = Math.ceil(H / CH);
        plain = Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (_, c) => TEXT[(r * 47 + c) % TEXT.length]));
        const line = Math.max(2, Math.floor(rows * .2));
        const start = Math.max(0, cols - HIDDEN.length - (cols > 60 ? 9 : 1));
        [...HIDDEN].forEach((ch, i) => { if (start + i < cols) plain[line][start + i] = ch; });
        cipher = plain.map(row => row.map(anyHex));
        base.setTransform(scale, 0, 0, scale, 0, 0);
        base.font = '400 16px "IBM Plex Mono", monospace';
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) paintCell(c, r);
        if (lastMove < 0) { x = tx = W * .7; y = ty = H * .3; }
        draw(performance.now());
    }

    function draw(now) {
        const R = Math.min(170, W * .3) + boost;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(layer, 0, 0);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.fillStyle = '#0a2140';
        ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
        ctx.font = '600 16px "IBM Plex Mono", monospace';
        const r0 = Math.max(0, Math.floor((y - R) / CH)), r1 = Math.min(rows - 1, Math.ceil((y + R) / CH));
        const c0 = Math.max(0, Math.floor((x - R) / CW)), c1 = Math.min(cols - 1, Math.ceil((x + R) / CW));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
            const d = Math.hypot(c * CW + 6 - x, r * CH + 11 - y);
            if (d > R - 6) continue;
            const edge = d > R - 30; // au bord, le déchiffrement est encore en cours
            ctx.fillStyle = edge ? '#2a9fc0' : '#8ff3ff';
            ctx.fillText(edge ? (calmMotion ? cipher[r][c] : anyHex()) : plain[r][c], c * CW + 2, r * CH + 16);
        }
        ctx.strokeStyle = '#35e6ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
    }

    function loop(now) {
        if (!visible) { running = false; return; }
        if (now - lastMove > 3500) { // sans souris, la loupe se promène seule
            tx = W * (.5 + .36 * Math.sin(now / 4300));
            ty = H * (.27 + .13 * Math.sin(now / 2900));
        }
        x += (tx - x) * .12; y += (ty - y) * .12;
        for (let i = 0; i < 14; i++) {
            const c = Math.random() * cols | 0, r = Math.random() * rows | 0;
            cipher[r][c] = anyHex(); paintCell(c, r);
        }
        draw(now);
        requestAnimationFrame(loop);
    }

    const move = e => {
        const box = canvas.getBoundingClientRect();
        tx = e.clientX - box.left; ty = e.clientY - box.top; lastMove = performance.now();
        if (calmMotion) { x = tx; y = ty; draw(lastMove); }
    };
    hero.addEventListener('pointermove', move);
    hero.addEventListener('pointerdown', move);
    new ResizeObserver(resize).observe(hero);
    document.fonts.ready.then(resize);
    if (!calmMotion) new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !running) { running = true; requestAnimationFrame(loop); }
    }).observe(hero);

    // Récompense du CTF : tout le mur se déchiffre
    openWall = () => {
        const max = Math.hypot(W, H), t0 = performance.now();
        document.getElementById('accueil').scrollIntoView();
        if (calmMotion) { boost = max; draw(t0); return; }
        const grow = now => {
            const t = (now - t0 - 700) / 1000;
            boost = max * Math.max(0, Math.min(1, t / 1.6, (8 - t) / 1.2));
            if (t < 8) requestAnimationFrame(grow); else boost = 0;
        };
        requestAnimationFrame(grow);
    };
}

/* 2. Titres qui se déchiffrent quand on arrive dessus. */
if (!calmMotion) {
    const GLYPHS = '0123456789ABCDEF#$%&';
    const seen = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        seen.unobserve(target);
        const text = target.textContent, t0 = performance.now(), time = 350 + text.length * 55;
        if (target.tagName === 'H2') target.setAttribute('aria-label', text);
        const step = now => {
            const done = (now - t0) / time * text.length;
            target.textContent = [...text].map((ch, i) => i < done || ch === ' ' ? ch : GLYPHS[Math.random() * GLYPHS.length | 0]).join('');
            if (done < text.length) requestAnimationFrame(step); else target.textContent = text;
        };
        requestAnimationFrame(step);
    }), { threshold: .4 });
    document.querySelectorAll('[data-decode]').forEach(el => seen.observe(el));
}

/* 3. Terminal et mini CTF. Les flags ne sont pas en clair ici : on compare des empreintes SHA-256. */
{
    const HASHES = ['8b07b76ed7b805366dc1ac481f305824b2635eea15d4244c9a46f606f2d8aa97', '5c817020b20387cf117ccf6669dd0e567b3f378018e7fa00b410f4d32a2a3695', '170eb2056140596039bc8193b68168a48f8f01fcced81e40821afea2230f967f'];
    const out = document.getElementById('out');
    const input = document.getElementById('cmd');
    const score = document.getElementById('score');
    const past = [];
    let cursor = 0, found = [];
    try { found = JSON.parse(localStorage.getItem('fh-flags')) || []; } catch { /* stockage indisponible */ }

    const FILES = {
        'sanofi.txt': 'Alternante chez Sanofi, d\'octobre 2026 à septembre 2027.\nSécurité des systèmes d\'information et gestion de l\'obsolescence.\nConformité cybersécurité, correctifs, fin de vie du matériel et des logiciels, veille.',
        'formation.txt': '2025-2027  Master Sécurité des Systèmes Informatiques, Rouen\n2022-2025  Licence Informatique, Rouen\n2021-2022  Licence Mathématiques et Informatique, USTHB, Alger',
        'poker.txt': 'Mental Poker, octobre 2025 à juin 2026. Cheffe de projet, équipe de 8.\nJouer aux cartes à distance sans arbitre, avec le protocole de Barnett-Smart.\nLa démo est juste en dessous, dans les projets.',
        '.secret': 'Un vieux général romain aurait adoré, surtout avec 13 :\nSU{prfne_n_snvg_fba_grzcf}'
    };
    const go = id => { document.getElementById(id).scrollIntoView(); return 'Direction la section ' + id + '.'; };
    const COMMANDS = {
        aide: () => 'whoami            qui je suis\nls                lister les fichiers\ncat <fichier>     lire un fichier\nnmap faiza        scanner la cible\nprojets, parcours, competences, contact\n                  aller à la section\nflag FH{...}      valider un flag\nindice            un coup de pouce pour le CTF\nclear             vider l\'écran',
        whoami: () => 'Faiza Haddadi\nÉtudiante en M2 Sécurité des Systèmes Informatiques, alternante chez Sanofi.\nLangues : français, anglais, arabe, kabyle.\nHors écran : CTF, taekwondo, lecture.',
        ls: args => Object.keys(FILES).filter(f => f[0] !== '.' || args.some(a => /^-\w*a/.test(a))).join('\n'),
        cat: args => !args[0] ? 'Quel fichier ? Essayez : cat sanofi.txt'
            : Object.hasOwn(FILES, args[0]) ? FILES[args[0]] : ['Fichier introuvable : ' + args[0] + '. Tapez ls pour voir la liste.', 'bad'],
        nmap: args => /^faiza$/i.test(args.at(-1) || '') ? 'Scan de faiza (Rouen, France)\n\nPORT      ÉTAT      SERVICE\n22/tcp    ouvert    administration systèmes et réseaux\n443/tcp   ouvert    cryptographie\n1337/tcp  ouvert    ctf\n8080/tcp  ouvert    pentest web\n27001/tcp ouvert    iso 27001, ebios rm\n9999/tcp  filtré    taekwondo (approche déconseillée)\n\n1 hôte actif, réponse rapide par mail.' : 'Une seule cible autorisée ici : nmap faiza',
        projets: () => go('projets'), parcours: () => go('parcours'), competences: () => go('competences'), contact: () => go('contact'),
        sudo: () => ['visiteur n\'est pas dans le fichier sudoers. Principe du moindre privilège.', 'bad'],
        indice: () => ['1. Les développeurs laissent parfois des commentaires dans leur code.', '2. ls ne montre pas tout. Il existe une option pour ça.', '3. Le mur en haut de page se lit à la loupe. Cherchez en haut à droite.']
            .filter((_, i) => !found.includes(i)).join('\n') || 'Vous avez déjà tout trouvé.',
        flag: async args => {
            if (!args[0]) return 'Utilisation : flag FH{...}';
            const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(args[0]));
            const i = HASHES.indexOf(Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(''));
            if (i < 0) return ['Ce n\'est pas un flag valide. Vérifiez la casse et les accolades.', 'bad'];
            if (found.includes(i)) return 'Celui-ci est déjà validé.';
            found.push(i);
            try { localStorage.setItem('fh-flags', JSON.stringify(found)); } catch { /* tant pis */ }
            showScore();
            if (found.length < 3) return ['Flag validé. ' + found.length + ' sur 3.', 'good'];
            setTimeout(openWall, 1600);
            return ['Flag validé. 3 sur 3, bravo ! Regardez le mur...', 'good'];
        }
    };
    COMMANDS.help = COMMANDS.aide;

    const showScore = () => { score.textContent = found.length + '/3'; };
    const print = (text, kind = '') => {
        const line = document.createElement('div');
        line.className = kind;
        line.textContent = text;
        out.append(line);
        out.scrollTop = out.scrollHeight;
    };
    async function run(raw) {
        const text = raw.trim();
        if (!text) return;
        past.push(text); cursor = past.length;
        const [name, ...args] = text.split(/\s+/);
        if (name === 'clear') { out.textContent = ''; return; }
        print('visiteur@faiza:~$ ' + text, 'in');
        const key = name.toLowerCase();
        const result = Object.hasOwn(COMMANDS, key) ? await COMMANDS[key](args) : ['Commande inconnue : ' + name + '. Tapez aide.', 'bad'];
        print(...[].concat(result));
    }

    document.getElementById('prompt').addEventListener('submit', e => { e.preventDefault(); run(input.value); input.value = ''; });
    input.addEventListener('keydown', e => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            cursor = Math.max(0, Math.min(past.length, cursor + (e.key === 'ArrowUp' ? -1 : 1)));
            input.value = past[cursor] || '';
        } else if (e.key === 'Tab' && !e.shiftKey && input.value) { // complétion
            const parts = input.value.split(' '), last = parts.pop();
            const hits = (parts.length ? Object.keys(FILES).filter(f => f[0] !== '.' || last[0] === '.') : [...Object.keys(COMMANDS), 'clear']).filter(k => k.startsWith(last));
            if (last && hits.length === 1 && hits[0] !== last) { e.preventDefault(); input.value = [...parts, hits[0]].join(' '); }
        }
    });
    document.getElementById('quick').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') run(e.target.textContent); });
    document.getElementById('term').addEventListener('click', () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
    showScore();
    run('whoami');
}

/* 4. Démo de mental poker avec un ElGamal à clé partagée.
   Chaque joueur i a un secret x_i. La clé publique commune est h = g^(x_1 + x_2 + x_3).
   Une carte m est chiffrée en (c1, c2) = (g^r, m * h^r).
   Chaque joueur retire sa part en divisant c2 par c1^x_i : la carte n'apparaît
   qu'une fois les trois parts retirées, dans n'importe quel ordre.

   Version pédagogique : le nombre premier est bien trop petit pour être sûr, tout se passe
   dans un seul navigateur, et il n'y a ni mélange à plusieurs ni preuves à divulgation nulle. */
{
    const P = 2n ** 61n - 1n; // nombre premier de Mersenne
    const G = 3n;
    const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
    const SUITS = [
        { name: 'pique', path: 'M12 2C9 7 3 10 3 15a4.500 4.500 0 0 0 8 2.800L9 22h6l-2-4.200A4.500 4.500 0 0 0 21 15c0-5-6-8-9-13z' },
        { name: 'cœur', red: true, path: 'M12 21C8 16 2 13 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 5-6 8-10 13z' },
        { name: 'carreau', red: true, path: 'M12 1.500 20 12l-8 10.500L4 12z' },
        { name: 'trèfle', path: 'M12 2a4.500 4.500 0 0 0-3.900 6.750A4.500 4.500 0 1 0 11 16.200L9 22h6l-2-5.800a4.500 4.500 0 1 0 2.900-7.450A4.500 4.500 0 0 0 12 2z' }
    ];
    const NAMES = { A: 'as', V: 'valet', D: 'dame', R: 'roi' };

    const hand = document.getElementById('hand');
    const statusText = document.getElementById('status');
    const dealButton = document.getElementById('deal');
    const keyButtons = [...document.querySelectorAll('[data-player]')];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let secrets, cards, used, scramble;

    const power = (base, exp) => {
        let result = 1n;
        for (base %= P; exp > 0n; exp >>= 1n) {
            if (exp & 1n) result = result * base % P;
            base = base * base % P;
        }
        return result;
    };
    const randomSecret = () => crypto.getRandomValues(new BigUint64Array(1))[0] % (P - 2n) + 1n;
    const randomHex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b & 15).toString(16)).join('');
    const hex = card => (card.c1.toString(16).padStart(16, '0') + card.c2.toString(16).padStart(16, '0')).repeat(7);

    function drawFive() {
        const deck = Array.from({ length: 52 }, (_, i) => i);
        for (let i = 51; i > 0; i--) {
            const j = Number(randomSecret() % BigInt(i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        return deck.slice(0, 5);
    }

    function deal() {
        clearInterval(scramble);
        secrets = [randomSecret(), randomSecret(), randomSecret()];
        const publicKey = secrets.reduce((h, x) => h * power(G, x) % P, 1n);
        cards = drawFive().map(id => {
            const r = randomSecret();
            // on chiffre id + 2 pour éviter 0 et 1
            return { c1: power(G, r), c2: BigInt(id + 2) * power(publicKey, r) % P };
        });
        used = 0;
        hand.className = 'hand';
        hand.setAttribute('aria-label', 'Cinq cartes chiffrées');
        hand.innerHTML = cards.map((card, i) =>
            `<li style="--i:${i - 2}"><div class="flip"><div class="back" aria-hidden="true"><span>${hex(card)}</span></div><div class="face"></div></div></li>`
        ).join('');
        keyButtons.forEach(b => { b.disabled = false; b.hidden = false; });
        dealButton.hidden = true;
        statusText.textContent = 'Ces cinq cartes sont chiffrées. Il faut les clés des trois joueurs pour les lire.';
    }

    // Quelques images de brouillage, puis la vraie valeur chiffrée
    function refreshBacks() {
        const backs = [...hand.querySelectorAll('.back span')];
        const show = () => backs.forEach((el, i) => { el.textContent = hex(cards[i]); });
        clearInterval(scramble);
        if (calm) return show();
        let frames = 8;
        scramble = setInterval(() => {
            if (frames-- > 0) return backs.forEach(el => { el.textContent = randomHex(224); });
            clearInterval(scramble);
            show();
        }, 45);
    }

    function reveal() {
        const names = [];
        hand.querySelectorAll('.face').forEach((face, i) => {
            const id = Number(cards[i].c2) - 2; // c2 est redevenu la carte en clair
            const rank = RANKS[id % 13];
            const suit = SUITS[Math.floor(id / 13)];
            const icon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${suit.path}"/></svg>`;
            face.className = suit.red ? 'face red' : 'face';
            face.innerHTML = `<b>${rank}${icon}</b><b>${rank}${icon}</b>${icon}`;
            names.push(`${NAMES[rank] || rank} de ${suit.name}`);
        });
        hand.classList.add('open');
        hand.setAttribute('aria-label', 'Main dévoilée : ' + names.join(', '));
        statusText.textContent = 'Les trois parts sont retirées, la main est lisible. Il en aurait manqué une seule, personne n\'aurait rien vu.';
        keyButtons.forEach(b => { b.hidden = true; });
        dealButton.hidden = false;
        dealButton.focus({ preventScroll: true });
    }

    keyButtons.forEach(button => button.addEventListener('click', () => {
        const x = secrets[Number(button.dataset.player)];
        // diviser par c1^x revient à multiplier par c1^(P-1-x)
        cards.forEach(card => { card.c2 = card.c2 * power(card.c1, P - 1n - x) % P; });
        button.disabled = true;
        used++;
        if (used === 3) return reveal();
        refreshBacks();
        statusText.textContent = used === 1
            ? 'Une part du chiffrement est retirée. Les cartes restent illisibles.'
            : 'Deux parts retirées, et toujours rien à lire. Il manque la dernière clé.';
    }));
    dealButton.addEventListener('click', () => {
        deal();
        keyButtons[0].focus({ preventScroll: true });
    });
    deal();

    // Copier l'adresse mail
    const copy = document.getElementById('copy');
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText('haddadifaiza03@gmail.com');
            copy.textContent = 'Adresse copiée';
        } catch {
            copy.textContent = 'Copie bloquée, sélectionnez l\'adresse';
        }
        setTimeout(() => { copy.textContent = 'Copier l\'adresse'; }, 2500);
    });
}
