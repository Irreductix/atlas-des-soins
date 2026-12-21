// Ce que partagent la carte, la feuille de la commune et le module : lecture des données, choix d'une commune.
(function () {
  'use strict';
  const O = window.AtlasOutils; const { echapper } = O;
  const REPRISE = 700; // millisecondes avant de redemander un fichier après une coupure
  const demander = (chemin) => fetch(chemin).catch(() => new Promise((suite) => { setTimeout(suite, REPRISE); }).then(() => fetch(chemin)));
  const lire = async (chemin) => { const r = await demander(chemin); if (!r.ok) throw new Error(chemin + ' : ' + r.status); return r.json(); };

  /**
   * Branche un champ sur une liste de propositions. source(saisie) rend des { html, choisir } ou null s'il n'y a rien à montrer.
   */
  function proposer(champ, liste, source, rien) {
    let propositions = []; let rang = -1; let attente = null;
    const fermerListe = () => { liste.hidden = true; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); };
    const marquer = () => {
      [...liste.children].forEach((li, i) => { if (propositions[i]) li.setAttribute('aria-selected', String(i === rang)); });
      if (propositions[rang]) { champ.setAttribute('aria-activedescendant', liste.children[rang].id); liste.children[rang].scrollIntoView({ block: 'nearest' }); }
    };
    const choisir = (i) => { const p = propositions[i]; fermerListe(); propositions = []; if (p) p.choisir(); };
    async function chercher() {
      const saisie = champ.value; let trouvees = null;
      if (O.simple(saisie).trim()) { try { trouvees = await source(saisie); } catch (erreur) { trouvees = null; } }
      if (champ.value !== saisie || document.activeElement !== champ) return;
      propositions = trouvees || []; rang = propositions.length ? 0 : -1;
      if (!trouvees) { fermerListe(); return; }
      liste.innerHTML = propositions.length ? propositions.map((p, i) => '<li role="option" id="' + liste.id + '-' + i + '">' + p.html + '</li>').join('') : '<li class="rien">' + rien + '</li>';
      liste.hidden = false; champ.setAttribute('aria-expanded', 'true'); marquer();
    }
    champ.addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(chercher, 120); });
    champ.addEventListener('focus', chercher);
    champ.addEventListener('keydown', async (e) => {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && propositions.length) { e.preventDefault(); rang = (rang + (e.key === 'ArrowDown' ? 1 : -1) + propositions.length) % propositions.length; marquer(); }
      else if (e.key === 'Enter') { e.preventDefault(); clearTimeout(attente); if (liste.hidden || !propositions.length) await chercher(); if (propositions.length) choisir(rang); }
      else if (e.key === 'Escape' && !liste.hidden) { fermerListe(); e.stopPropagation(); }
    });
    champ.addEventListener('blur', () => setTimeout(fermerListe, 150));
    liste.addEventListener('mousedown', (e) => { const li = e.target.closest('li[role=option]'); if (li) { e.preventDefault(); choisir([...liste.children].indexOf(li)); } });
  }

  const morceaux = new Map();
  /** Un fichier d'index découpé par premières lettres ; vide s'il n'existe pas. */
  function morceau(dossier, cle) {
    const chemin = 'donnees/' + dossier + '/' + cle + '.json';
    if (!morceaux.has(chemin)) morceaux.set(chemin, demander(chemin).then((r) => (r.ok ? r.json() : r.status === 404 ? [] : Promise.reject(new Error(chemin)))).catch((erreur) => { morceaux.delete(chemin); throw erreur; }));
    return morceaux.get(chemin);
  }

  async function communesPour(saisie, maximum) {
    const cle = O.morceaux(saisie)[0];
    return cle ? O.chercherCommunes(await morceau('communes', cle), saisie, maximum) : [];
  }
  const lieuDe = (c, code) => ({ nom: c[0], codes: c[1].split(' '), code: code || c[1].split(' ')[0], latitude: c[2], longitude: c[3], departement: c[4] });
  const texteCommune = (c, suite) => '<span class="texte"><b>' + echapper(c[0]) + '</b><small>' + echapper(c[1].split(' ').length > 3 ? c[4] : c[1].split(' ').join(', ')) + (suite || '') + '</small></span>';

  /** La commune d'une adresse partagée, par son code postal et son nom ; null si elle n'existe pas. */
  async function retrouver(code, nom) {
    if (!/^\d{5}$/.test(code || '')) return null;
    const trouvees = O.chercherCommunes(await morceau('communes', code.slice(0, 2)).catch(() => []), code, 200);
    const c = trouvees.find((x) => !nom || x[0] === nom) || (trouvees.length === 1 ? trouvees[0] : null); // une commune peut avoir changé de nom
    return c ? lieuDe(c, code) : null;
  }

  const SECTEURS = ['', 'secteur 1, sans dépassement', 'secteur 2, dépassements possibles', 'secteur 2, dépassements encadrés (OPTAM)', 'non conventionné, presque pas remboursé'];

  const cabinetsLus = new Map(); // « métier/département » -> promesse
  /** Les cabinets d'un métier dans un département, sous la forme que rend charger. */
  function chargerCabinets(besoin, sansDepassement) {
    return async (code) => {
      if (besoin.absents.includes(code)) return { etablissements: [] };
      const cle = besoin.cle + '/' + code;
      if (!cabinetsLus.has(cle)) cabinetsLus.set(cle, lire('donnees/cabinets/' + cle + '.json').then((l) => O.cabinets(l, besoin.cle, code)).catch((erreur) => { cabinetsLus.delete(cle); throw erreur; }));
      const lieux = await cabinetsLus.get(cle);
      return { etablissements: sansDepassement ? O.sansDepassement(lieux) : lieux };
    };
  }

  const lus = new Map(); // département -> promesse
  /** Les établissements d'un département, sans leurs repères sur la carte. */
  function chargerDepartement(code) {
    if (!lus.has(code)) lus.set(code, lire('donnees/departements/' + code + '.json').then((brut) => { const c = Object.fromEntries(brut.colonnes.map((nom, i) => [nom, i])); return { etablissements: brut.lignes.map((l) => O.depuisLigne(c, l, code)) }; }).catch((erreur) => { lus.delete(code); throw erreur; }));
    return lus.get(code);
  }

  const composees = new Map(); // rubrique et commune -> promesse
  /** Une rubrique de la feuille d'une commune, gardée le temps de la visite. */
  function composerRubrique(rubrique, lieu, france) {
    const besoin = france.besoins.find((b) => b.cle === rubrique.cle); const cle = [rubrique.cle, lieu.code, lieu.nom].join('/');
    if (!besoin) return Promise.resolve({ rubrique, chezSoi: [], ailleurs: [] });
    if (!composees.has(cle)) composees.set(cle, (async () => {
      const ecartees = rubrique.cle === 'maternite' && france.maternites ? (await lire('donnees/maternites.json')).silencieuses : [];
      return window.AtlasComposer.composer({ rubrique, lieu, departements: france.departements, charger: besoin.cabinet ? chargerCabinets(besoin) : chargerDepartement, ecartees });
    })().catch((erreur) => { composees.delete(cle); throw erreur; }));
    return composees.get(cle);
  }

  window.AtlasCommun = { lire, proposer, morceau, communesPour, lieuDe, texteCommune, retrouver, SECTEURS, chargerCabinets, composerRubrique };
})();
