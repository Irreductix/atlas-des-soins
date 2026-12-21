// La feuille de santé d'une commune : ce qu'elle contient, dans quel ordre, et son écriture. Sert à la feuille à imprimer et au module.
(function (global) {
  'use strict';
  const O = global.AtlasOutils; const F = global.AtlasFiche; const { echapper } = O;

  // max : adresses montrées au plus ; min : en dessous, on complète avec les plus proches hors de la commune, jusqu'à PORTEE.
  const RUBRIQUES = [
    { cle: 'generaliste', nom: 'Médecins généralistes', max: 10, min: 3, base: 1, double: 1 }, { cle: 'garde', nom: 'Maison médicale de garde', max: 1, min: 1, base: 1 },
    { cle: 'sante', nom: 'Centres et maisons de santé', max: 3, min: 1, base: 1 }, { cle: 'pharmacie', nom: 'Pharmacies', max: 6, min: 2, base: 1 },
    { cle: 'infirmier', nom: 'Infirmiers et infirmières', max: 6, min: 2, base: 1 }, { cle: 'dentiste', nom: 'Dentistes', max: 6, min: 2, base: 1 },
    { cle: 'kine', nom: 'Kinésithérapeutes', max: 5, min: 2, base: 1 }, { cle: 'sage-femme', nom: 'Sages-femmes', max: 3, min: 1, base: 1 },
    { cle: 'labo', nom: 'Laboratoires d\'analyses', max: 2, min: 1, base: 1 }, { cle: 'urgences', nom: 'Urgences', max: 2, min: 2, base: 1 }, { cle: 'maternite', nom: 'Maternités', max: 2, min: 2, base: 1 },
    { cle: 'pediatre', nom: 'Pédiatres', max: 3, min: 2 }, { cle: 'gynecologue', nom: 'Gynécologues', max: 3, min: 2 }, { cle: 'ophtalmologue', nom: 'Ophtalmologues', max: 3, min: 2 },
    { cle: 'orthophoniste', nom: 'Orthophonistes', max: 4, min: 2 }, { cle: 'podologue', nom: 'Pédicures-podologues', max: 4, min: 2 }, { cle: 'cmp', nom: 'Centres médico-psychologiques', max: 3, min: 1 },
    { cle: 'aide-domicile', nom: 'Aide à domicile', max: 4, min: 1 }, { cle: 'soins-domicile', nom: 'Soins infirmiers à domicile', max: 2, min: 1 }, { cle: 'ehpad', nom: 'EHPAD', max: 5, min: 2 }, { cle: 'ambulance', nom: 'Ambulances', max: 3, min: 1 },
  ];
  const BASE = RUBRIQUES.filter((r) => r.base).map((r) => r.cle);
  const RESERVE = 4; // adresses de plus, pour remplacer celles que l'on retire
  const PORTEE = 60; // km
  const NOMS = 4; // personnes nommées à une même adresse

  // ---- Adresse de la feuille : code postal, nom, rubriques si elles diffèrent de celles de base ----

  function lireAdresse(ancre) {
    const [code, nom, choix] = ancre.replace(/^#/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch (e) { return ''; } });
    const cles = (choix || '').split(',').filter((c) => RUBRIQUES.some((r) => r.cle === c));
    return /^\d{5}$/.test(code) ? { code, nom: nom || '', cles: cles.length ? cles : BASE.slice() } : null;
  }

  function ecrireAdresse(lieu, cles) {
    const rangees = RUBRIQUES.filter((r) => cles.includes(r.cle)).map((r) => r.cle);
    return '#' + lieu.code + '/' + encodeURIComponent(lieu.nom).replace(/'/g, '%27') + (rangees.join() === BASE.join() ? '' : '/' + rangees.join(','));
  }

  // ---- Choix des lignes ----

  const cleCommune = (nom) => O.mots(nom).map((m) => (m === 'st' ? 'saint' : m === 'ste' ? 'sainte' : m)).filter((m) => !/^(cedex|\d+|arrondissement|\d+er?)$/.test(m)).join(' ');
  /** Une adresse est-elle dans la commune ? Une commune nouvelle garde souvent, dans les annuaires, son ancien nom. */
  function dansLaCommune(e, lieu) {
    if (e.officielle) return e.officielle === lieu.nom;
    const a = cleCommune(e.commune); const b = cleCommune(lieu.nom); const memeCode = lieu.codes.includes(e.codePostal);
    if (/Arrondissement$/.test(lieu.nom)) return a === b && memeCode;
    return a === b || (memeCode && (a.startsWith(b + ' ') || b.startsWith(a + ' ')));
  }

  /** Le quartier ou l'ancienne commune, si la commune ne le dit pas déjà : « Vire » n'apprend rien à Vire Normandie. */
  const quartierDe = (e) => (e.officielle && !cleCommune(e.officielle).startsWith(cleCommune(e.commune)) ? O.commune(e.commune) : '');

  /** Une ligne par établissement ; pour un cabinet, une par numéro de téléphone. */
  function lignesDe(e, km, ici) {
    const commun = { adresse: e.adresse, commune: O.commune(e.commune), quartier: quartierDe(e), km: e.approche ? null : km, ici };
    if (!e.personnes) return [Object.assign({ cle: e.finess, noms: [O.titre(e.nom)], telephone: e.telephone }, commun)];
    const parNumero = new Map(); for (const p of e.personnes) { if (!parNumero.has(p.telephone)) parNumero.set(p.telephone, new Set()); parNumero.get(p.telephone).add(p.nom); }
    return [...parNumero].map(([telephone, noms]) => Object.assign({ cle: [...noms][0] + '|' + telephone + '|' + e.adresse, noms: [...noms], telephone }, commun));
  }

  /**
   * Les lignes d'une rubrique : la commune d'abord, celles que l'on peut appeler en tête, puis les plus proches ailleurs.
   * @param {object} o rubrique, lieu, departements, charger(code) ; ecartees : numéros FINESS à ne pas proposer
   */
  async function composer({ rubrique, lieu, departements, charger, ecartees = [] }) {
    const garder = (e) => !ecartees.includes(e.finess); const sansNumero = (l) => (/^\d{10}$/.test(l.telephone) ? 0 : 1); const rang = (l) => (l.km === null ? 99 : l.km);
    const chezSoi = (await charger(lieu.departement)).etablissements.filter((e) => e.besoins.includes(rubrique.cle) && garder(e) && dansLaCommune(e, lieu))
      .flatMap((e) => lignesDe(e, e.latitude === null ? null : O.km(lieu.latitude, lieu.longitude, e.latitude, e.longitude), true))
      .sort((a, b) => sansNumero(a) - sansNumero(b) || rang(a) - rang(b));
    let ailleurs = [];
    if (chezSoi.length < rubrique.min + RESERVE) {
      const proches = await O.autour({ departements, charger, point: lieu, besoin: rubrique.cle, nombre: rubrique.min + RESERVE, garder: (e) => garder(e) && !dansLaCommune(e, lieu) });
      ailleurs = proches.filter((x) => x.km <= PORTEE).flatMap(({ e, km }) => lignesDe(e, km, false)).filter((l) => !sansNumero(l));
    }
    return { rubrique, chezSoi, ailleurs };
  }

  /** Ce que montre une rubrique, une fois retirées les lignes dont on ne veut pas. max : le nombre d'adresses, s'il faut en montrer moins. */
  function montrer({ rubrique, chezSoi, ailleurs }, otees, max = rubrique.max) {
    const ici = chezSoi.filter((l) => !otees.has(l.cle)); const loin = ailleurs.filter((l) => !otees.has(l.cle));
    const montrees = ici.slice(0, max);
    return { rubrique, total: ici.length, lignes: montrees.concat(loin.slice(0, Math.max(0, rubrique.min - montrees.length))) };
  }

  /** Autant d'adresses que la page en contient : le minimum partout, puis une de plus à chaque rubrique, tour à tour, et deux aux médecins. tient(nombres) dit si la page suffit. */
  function repartir(liste, otees, tient) {
    const plafonds = liste.map((r) => Math.min(r.rubrique.max, Math.max(r.rubrique.min, r.chezSoi.filter((l) => !otees.has(l.cle)).length)));
    if (tient(plafonds)) return plafonds;
    const n = plafonds.map((p, i) => Math.min(p, liste[i].rubrique.min)); if (!tient(n)) return n;
    const pleines = new Set();
    const tour = liste.flatMap((r, i) => (r.rubrique.double ? [i, i] : [i]));
    while (pleines.size < n.length) for (const i of tour) { if (pleines.has(i)) continue; if (n[i] >= plafonds[i]) { pleines.add(i); continue; } n[i]++; if (!tient(n)) { n[i]--; pleines.add(i); } }
    return n;
  }

  // ---- Écriture ----

  /** « à Nantes », « au Mans », « aux Ulis ». */
  const a = (nom) => { const n = nom.replace(/ Arrondissement$/, ''); return /^Le /.test(n) ? 'au ' + n.slice(3) : /^Les /.test(n) ? 'aux ' + n.slice(4) : 'à ' + n; };

  // [numéro, écriture, à quoi il sert, seulement dans l'Hexagone et en Corse]
  const NUMEROS = [['15', '15', 'Urgences médicales'], ['18', '18', 'Pompiers'], ['112', '112', 'Urgences en Europe'], ['114', '114', 'Urgences par SMS'],
    ['3114', '3114', 'Idées suicidaires'], ['3919', '3919', 'Violences faites aux femmes'], ['119', '119', 'Enfant en danger'], ['3237', '32 37', 'Pharmacie de garde (payant)', 1]];
  function numeros(lieu) {
    return '<ul class="numeros">' + NUMEROS.filter((n) => !n[3] || !/^97/.test(lieu.departement)).map(([n, ecrit, quoi]) => '<li><a href="' + (n === '114' ? 'sms:' : 'tel:') + n + '">' + ecrit + '</a> <span>' + quoi + '</span></li>').join('') + '</ul>';
  }

  const INSECABLE = '\u00a0';
  function ligne(l, modifiable) {
    const reste = l.noms.length - NOMS; const noms = (reste > 1 ? l.noms.slice(0, NOMS) : l.noms).join(', ') + (reste > 1 ? ' et ' + reste + ' autres' : '');
    const ou = ([l.adresse, l.ici ? l.quartier : l.commune].filter(Boolean).join(', ') + (l.ici || l.km === null ? '' : ' (' + O.distance(l.km).replace(/ (?=km)/, INSECABLE) + ')')).replace(/^\d+(?: ?(?:bis|ter|[a-z]))? (?=\S)/i, (numero) => numero.replace(/ /g, INSECABLE));
    return '<li><div><b>' + echapper(noms) + '</b> <span>' + echapper(ou) + '</span>' + '</div><p>'
      + (/^\d{10}$/.test(l.telephone) ? '<a href="tel:' + l.telephone + '">' + O.telephone(l.telephone) + '</a>' : '')
      + (modifiable ? '<button type="button" class="oter" data-oter="' + echapper(l.cle) + '" aria-label="Retirer ' + echapper(noms) + '">Retirer</button>' : '') + '</p></li>';
  }

  /** Combien il y en a dans la commune, quand la feuille ne les montre pas tous ou n'en montre aucun. */
  function compte({ total, lignes }) {
    const ici = lignes.filter((l) => l.ici).length;
    return !total ? 'les plus proches' : ici < total ? ici + (ici > 1 ? ' adresses' : ' adresse') + ' sur ' + O.nombre(total) : '';
  }

  /** @param {object} o modifiable : chaque ligne porte un bouton pour la retirer ; suite(cle) : adresse de la liste entière */
  function rubriques(liste, { modifiable, suite } = {}) {
    return '<div class="rubriques">' + liste.filter((r) => r.lignes.length).map((r) => '<div class="rub"><h2>' + r.rubrique.nom + (compte(r) ? ' <small>' + compte(r) + '</small>' : '') + '</h2><ul>' + r.lignes.map((l) => ligne(l, modifiable)).join('') + '</ul>'
      + (suite ? '<p><a href="' + echapper(suite(r.rubrique.cle)) + '" target="_blank" rel="noopener">Tout voir sur la carte</a></p>' : '') + '</div>').join('') + '</div>';
  }

  let dernier = null; // le dernier code dessiné : la feuille se réécrit à chaque lettre du mot
  function code(adresse) {
    if (!dernier || dernier.adresse !== adresse) dernier = { adresse, svg: global.AtlasQr.svg(adresse, 'Code à scanner pour ouvrir cette liste') };
    return dernier.svg;
  }

  const MARQUE = '<svg class="marque-atlas" viewBox="0 0 96 96" aria-hidden="true" focusable="false"><path fill="var(--e)" fill-rule="evenodd" d="M18 6H78V44L48 74L18 44ZM42.6 18L53.4 18L53.4 27.6L63 27.6L63 38.4L53.4 38.4L53.4 48L42.6 48L42.6 38.4L33 38.4L33 27.6L42.6 27.6Z"/><path fill="var(--signal)" d="M12 48L48 84L84 48V62L48 96L12 62Z"/></svg>';
  const GRAND = 3.1; const PETIT = 1.8; const LARGEUR = 62; // tailles du nom de la commune, en em, et place qu'il a sur une ligne
  const HAUT = 5; const LARGE = 10; const MARGE = .5; const PLACE = 47.2; const ATLAS = 5.2; // en em : le cadre du logo de la mairie, la place à partager avec le nom, et celle de la marque de l'atlas
  /** La tête de la feuille. sobre : sur fond blanc, pour épargner l'encre ; logo : celui de la mairie, qui prend alors la place de la marque de l'atlas. */
  function tete(lieu, jour, sobre, logo) {
    const l = logo ? Math.min(LARGE, HAUT * logo.ratio) : 0; const h = logo ? l / logo.ratio : 0; const large = LARGEUR * (PLACE - (logo ? l + 2 * MARGE : ATLAS)) / (PLACE - ATLAS);
    const [, article, nom] = /^(\S+) (.*)$/.exec(a(lieu.nom)); const taille = Math.max(PETIT, Math.min(GRAND, large / (nom.length + 2))).toFixed(2);
    return '<div class="titre' + (sobre ? '' : ' nuit') + (logo ? ' avec-mairie' : '') + '">' + MARQUE + (logo ? '<span class="mairie' + (logo.clair ? ' sur-noir' : '') + '"><img src="' + echapper(logo.src) + '" alt="Logo de la mairie" style="width:' + l.toFixed(2) + 'em;height:' + h.toFixed(2) + 'em"></span>' : '') + '<div><h1>Se soigner <span class="nom" style="font-size:' + taille + 'em"><i>' + article + '</i> ' + echapper(nom) + '</span></h1><p>Adresses et numéros utiles, ' + O.date(jour) + '</p></div>'
      + '<img src="irreductix-logo-' + (sobre ? 'clair' : 'sombre') + '-transparent.svg" alt="Irréductix" width="253" height="65"></div>';
  }

  /** La feuille entière. mot : texte libre de celui qui l'imprime ; adresse : ce que lit le code QR ; logo : voir logo.js. */
  function feuille({ lieu, liste, mot, jour, france, adresse, modifiable, sobre, logo }) {
    return tete(lieu, jour, sobre, logo) + numeros(lieu)
      + (mot ? '<p class="mot-libre">' + echapper(mot) + '</p>' : '') + rubriques(liste, { modifiable })
      + '<div class="bas"><p>Liste automatique, sans choix ni recommandation, d\'après le répertoire FINESS (' + O.date(france.instantane) + ') et l\'annuaire santé de l\'Assurance maladie. Une erreur est possible : appelez avant de vous déplacer. Distances à vol d\'oiseau. <b>atlas-des-soins.irreductix.fr</b></p>'
      + (adresse ? '<div class="code">' + code(adresse) + '<span><b>Scannez</b> pour ouvrir la liste à jour sur votre téléphone</span></div>' : '') + '</div>';
  }

  const module = (lieu, cles) => F.SITE + 'module.html' + ecrireAdresse(lieu, cles);

  global.AtlasComposer = { RUBRIQUES, BASE, lireAdresse, ecrireAdresse, dansLaCommune, composer, montrer, repartir, a, numeros, rubriques, feuille, module };
})(typeof window !== 'undefined' ? window : globalThis);
