// Un code QR en SVG, sans dépendance : mode octet, correction moyenne (M), versions 1 à 15, d'après la norme ISO/IEC 18004.
(function (global) {
  'use strict';

  const CORRECTION = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24]; // octets de correction par bloc
  const BLOCS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];
  const DERNIERE = 15;

  const taille = (v) => 17 + 4 * v;
  /** Les centres des motifs d'alignement, sur chaque axe. */
  function alignements(v) {
    if (v === 1) return [];
    const n = Math.floor(v / 7) + 2; const pas = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2; const places = [6];
    for (let i = 0, p = taille(v) - 7; i < n - 1; i++, p -= pas) places.splice(1, 0, p);
    return places;
  }
  /** Les octets, données et correction comprises, que porte une version. */
  function octets(v) {
    let modules = (16 * v + 128) * v + 64;
    if (v >= 2) { const n = Math.floor(v / 7) + 2; modules -= (25 * n - 10) * n - 55; if (v >= 7) modules -= 36; }
    return Math.floor(modules / 8);
  }
  const utiles = (v) => octets(v) - CORRECTION[v] * BLOCS[v];

  // ---- Correction d'erreurs (Reed-Solomon) ----

  function produit(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
    return z;
  }
  function diviseur(degre) {
    const r = new Array(degre).fill(0); r[degre - 1] = 1; let racine = 1;
    for (let i = 0; i < degre; i++) {
      for (let j = 0; j < degre; j++) { r[j] = produit(r[j], racine); if (j + 1 < degre) r[j] ^= r[j + 1]; }
      racine = produit(racine, 2);
    }
    return r;
  }
  function reste(donnees, div) {
    const r = new Array(div.length).fill(0);
    for (const o of donnees) { const f = o ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= produit(c, f); }); }
    return r;
  }

  /** Les octets du message, découpés en blocs, corrigés puis entrelacés. */
  function coder(texte, v) {
    const message = [...new TextEncoder().encode(texte)]; const bits = [];
    const ecrire = (valeur, n) => { for (let i = n - 1; i >= 0; i--) bits.push((valeur >>> i) & 1); };
    ecrire(4, 4); ecrire(message.length, v < 10 ? 8 : 16); message.forEach((o) => ecrire(o, 8));
    const place = utiles(v) * 8; ecrire(0, Math.min(4, place - bits.length)); ecrire(0, (8 - bits.length % 8) % 8);
    for (let bourre = 0xec; bits.length < place; bourre ^= 0xec ^ 0x11) ecrire(bourre, 8);
    const donnees = []; for (let i = 0; i < bits.length; i += 8) donnees.push(parseInt(bits.slice(i, i + 8).join(''), 2));

    const n = BLOCS[v]; const correction = CORRECTION[v]; const total = octets(v); const courts = n - total % n; const long = Math.floor(total / n); const div = diviseur(correction); const blocs = [];
    for (let i = 0, k = 0; i < n; i++) {
      const d = donnees.slice(k, k + long - correction + (i < courts ? 0 : 1)); k += d.length; const c = reste(d, div);
      if (i < courts) d.push(null); blocs.push(d.concat(c));
    }
    const suite = []; for (let i = 0; i < blocs[0].length; i++) for (const b of blocs) if (b[i] !== null) suite.push(b[i]);
    return suite;
  }

  // ---- Dessin ----

  const MASQUES = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

  function reperes(v) {
    const n = taille(v); const noir = Array.from({ length: n }, () => new Array(n).fill(false)); const fixe = Array.from({ length: n }, () => new Array(n).fill(false));
    const poser = (x, y, valeur) => { if (x >= 0 && y >= 0 && x < n && y < n) { noir[y][x] = valeur; fixe[y][x] = true; } };
    for (let i = 0; i < n; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); poser(cx + dx, cy + dy, d !== 2 && d !== 4); }
    const a = alignements(v); const der = a.length - 1;
    a.forEach((cx, i) => a.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === der) || (i === der && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poser(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const bits = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const x = n - 11 + i % 3; const y = Math.floor(i / 3); const b = Boolean((bits >>> i) & 1); poser(x, y, b); poser(y, x, b); }
    }
    return { n, noir, fixe, poser };
  }

  function format(p, masque) {
    let r = masque; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); // le niveau M s'écrit 00
    const bits = ((masque << 10) | r) ^ 0x5412; const b = (i) => Boolean((bits >>> i) & 1); const n = p.n;
    for (let i = 0; i <= 5; i++) p.poser(8, i, b(i));
    p.poser(8, 7, b(6)); p.poser(8, 8, b(7)); p.poser(7, 8, b(8));
    for (let i = 9; i < 15; i++) p.poser(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) p.poser(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) p.poser(8, n - 15 + i, b(i));
    p.poser(8, n - 8, true);
  }

  function remplir(p, suite) {
    let i = 0;
    for (let droite = p.n - 1; droite >= 1; droite -= 2) {
      if (droite === 6) droite = 5;
      for (let k = 0; k < p.n; k++) for (let j = 0; j < 2; j++) {
        const x = droite - j; const y = ((droite + 1) & 2) === 0 ? p.n - 1 - k : k;
        if (!p.fixe[y][x] && i < suite.length * 8) { p.noir[y][x] = Boolean((suite[i >>> 3] >>> (7 - (i & 7))) & 1); i++; }
      }
    }
  }
  const masquer = (p, m) => { for (let y = 0; y < p.n; y++) for (let x = 0; x < p.n; x++) if (!p.fixe[y][x] && MASQUES[m](x, y) === 0) p.noir[y][x] = !p.noir[y][x]; };

  /** La gêne à la lecture, selon la norme : longues suites, carrés unis, faux repères, déséquilibre. */
  function gene(p) {
    let total = 0; let noirs = 0; const n = p.n;
    const lignes = p.noir.concat(p.noir.map((l, i) => p.noir.map((m) => m[i])));
    for (const l of lignes) {
      let suite = 1; for (let i = 1; i <= n; i++) { if (i < n && l[i] === l[i - 1]) suite++; else { if (suite >= 5) total += suite - 2; suite = 1; } }
      const s = l.map((x) => (x ? 1 : 0)).join('');
      for (const motif of ['10111010000', '00001011101']) for (let i = s.indexOf(motif); i >= 0; i = s.indexOf(motif, i + 1)) total += 40;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (p.noir[y][x]) noirs++;
      if (x + 1 < n && y + 1 < n && p.noir[y][x] === p.noir[y][x + 1] && p.noir[y][x] === p.noir[y + 1][x] && p.noir[y][x] === p.noir[y + 1][x + 1]) total += 3;
    }
    return total + 10 * Math.floor(Math.abs(noirs * 20 - n * n * 10) / (n * n));
  }

  /** @returns {boolean[][] | null} les modules noirs, ligne par ligne ; null si le texte est trop long */
  function modules(texte) {
    const longueur = new TextEncoder().encode(texte).length; let v = 1;
    while (v <= DERNIERE && 4 + (v < 10 ? 8 : 16) + 8 * longueur > utiles(v) * 8) v++;
    if (v > DERNIERE) return null;
    const p = reperes(v); format(p, 0); remplir(p, coder(texte, v));
    let choix = 0; let moindre = Infinity;
    for (let m = 0; m < 8; m++) { masquer(p, m); format(p, m); const g = gene(p); if (g < moindre) { moindre = g; choix = m; } masquer(p, m); }
    masquer(p, choix); format(p, choix);
    return p.noir;
  }

  /** Le code en SVG, avec la marge blanche que demande la norme ; vide si le texte est trop long. */
  function svg(texte, titre) {
    const m = modules(texte); if (!m) return '';
    const t = m.length + 8; const trace = m.map((l, y) => l.map((noir, x) => (noir ? 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z' : '')).join('')).join('');
    return '<svg class="qr" viewBox="0 0 ' + t + ' ' + t + '" role="img" aria-label="' + titre + '" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h' + t + 'v' + t + 'H0z"/><path fill="#0c0d0f" d="' + trace + '"/></svg>';
  }

  global.AtlasQr = { modules, svg };
})(typeof window !== 'undefined' ? window : globalThis);
