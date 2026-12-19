// L'atlas des soins : recherche près de chez soi, carte de France des établissements, fiche détaillée, comparaison.
// Les données sont des fichiers statiques : france.json d'abord, puis un fichier par département regardé.
(function () {
  'use strict';
  const O = window.AtlasOutils; const F = window.AtlasFiche;
  const { echapper, titre } = O;
  const $ = (id) => document.getElementById(id);
  // Une teinte franche par famille, choisies pour se distinguer entre elles sur le fond sombre : or, ivoire, violet, bleu, turquoise, vert, orange, rose, puis deux gris pour le reste.
  const COULEURS = ['#f2ae12', '#f5f0e1', '#a98bff', '#4da3ff', '#3fd0d4', '#35c46a', '#ff9455', '#f06fb0', '#9aa0ab', '#63666e'];
  const RAYONS = [8.5, 6.5, 5, 4.5, 4, 3.5, 4, 4, 3.5, 3.5];
  const ZOOM_POINTS = 9; // en dessous, une bulle par département
  const AUJOURDHUI = new Date().toISOString().slice(0, 10);

  let france = null; let recherche = null;
  const departements = new Map(); // code -> { etat, etablissements, couche }
  const actives = new Set(); // familles affichées
  let choisi = null;
  let pres = null; // la recherche « près de chez moi » affichée : { besoin, lieu, trouves, montres, tri, rayon, fini }

  const lire = async (chemin) => { const r = await fetch(chemin); if (!r.ok) throw new Error(chemin + ' : ' + r.status); return r.json(); };

  const carte = L.map('carte', { zoomControl: false, preferCanvas: true, minZoom: 3 }).setView([46.6, 2.4], 6);
  L.control.zoom({ position: 'bottomright' }).addTo(carte);
  // Le Plan IGN porte ses noms de lieux dans l'image. De loin, on affiche les images du niveau de zoom précédent,
  // agrandies : seules les villes importantes y sont nommées. De près, les images normales, avec tous les noms.
  const PLAN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
  const SOURCES = 'Fond de carte : Plan IGN, <a href="https://geoservices.ign.fr/">IGN</a> · Données : FINESS (ANS), HAS';
  L.tileLayer(PLAN, { minZoom: 3, maxZoom: 12, tileSize: 512, zoomOffset: -1, className: 'fond', attribution: SOURCES }).addTo(carte);
  L.tileLayer(PLAN, { minZoom: 13, maxZoom: 18, className: 'fond', attribution: SOURCES }).addTo(carte);
  const coucheBulles = L.layerGroup().addTo(carte);
  const couchePoints = L.layerGroup().addTo(carte);
  const coucheTrouves = L.layerGroup().addTo(carte);
  const petitEcran = window.matchMedia('(max-width: 720px)');

  // ---- Départements : bulles de loin, points de près ----

  function bulles() {
    coucheBulles.clearLayers();
    const zoom = carte.getZoom(); const plaques = [];
    for (const d of france.departements) {
      if (!d.centre) continue;
      const n = d.familles.reduce((s, x, i) => s + (actives.has(i) ? x : 0), 0);
      if (!n) continue;
      const texte = n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + 'k' : String(n);
      const h = Math.round(16 + 3.5 * Math.log10(n + 1));
      plaques.push({ ou: d.centre, texte, l: Math.max(h, Math.round(texte.length * 7.4 + 11)), h, bulle: echapper(d.nom) + ' : ' + O.nombre(n) + ' établissements', clic: () => voirDepartement(d) });
    }
    poserPlaques(plaques, coucheBulles, zoom);
  }

  /** Pose des plaques sur la carte. Celles qui se recouvriraient s'écartent, et un fil ramène à leur place. */
  function poserPlaques(plaques, couche, zoom) {
    for (const p of plaques) Object.assign(p, carte.project(p.ou, zoom));
    // De très loin, la France est trop petite pour les écarter toutes sans la déformer.
    (zoom >= 5 ? O.ecarter(plaques, 3) : plaques).forEach((place, i) => {
      const p = plaques[i]; const ou = carte.unproject([place.x, place.y], zoom);
      if (Math.abs(place.x - p.x) > p.l / 2 + 2 || Math.abs(place.y - p.y) > p.h / 2 + 2) {
        L.polyline([p.ou, ou], { color: '#f5f0e1', weight: 1.2, opacity: 0.75, interactive: false }).addTo(couche);
        L.circleMarker(p.ou, { radius: 2.5, stroke: false, fillColor: '#f5f0e1', fillOpacity: 1, interactive: false }).addTo(couche);
      }
      p.marque = L.marker(ou, { icon: L.divIcon({ className: '', iconSize: [p.l, p.h], html: '<div class="bulle' + (p.classe ? ' ' + p.classe : '') + '" style="width:' + p.l + 'px;height:' + p.h + 'px">' + p.texte + '</div>' }), keyboard: false, riseOnHover: true, zIndexOffset: p.rang ? -10 * p.rang : 0 });
      p.marque.bindTooltip(p.bulle, { direction: 'top' }).on('click', p.clic).addTo(couche);
    });
  }

  function voirDepartement(d) {
    // Le zoom se calcule avant de bouger : pendant l'animation, la carte annonce encore l'ancien zoom et l'ancien centre.
    const emprise = L.latLngBounds([d.boite[0], d.boite[1]], [d.boite[2], d.boite[3]]);
    const zoom = Math.max(ZOOM_POINTS, Math.min(13, carte.getBoundsZoom(emprise, false, [20, 20])));
    carte.setView(emprise.getCenter(), zoom);
  }

  async function charger(code) {
    let d = departements.get(code);
    if (d) return d.pret;
    d = { etablissements: [], couche: L.layerGroup() };
    departements.set(code, d);
    d.pret = lire('donnees/departements/' + code + '.json').then((brut) => {
      const c = Object.fromEntries(brut.colonnes.map((nom, i) => [nom, i]));
      d.etablissements = brut.lignes.map((l) => O.depuisLigne(c, l, code));
      // Les familles les plus courantes d'abord : les hôpitaux restent dessinés au-dessus.
      for (const e of d.etablissements.slice().reverse()) {
        if (e.latitude === null) continue;
        e.point = L.circleMarker([e.latitude, e.longitude], { radius: RAYONS[e.famille], color: '#0c0d0f', weight: 1.3, fillColor: COULEURS[e.famille], fillOpacity: 1 });
        e.point.bindTooltip(echapper(titre(e.nom)), { direction: 'top', offset: [0, -RAYONS[e.famille]] });
        e.point.on('click', () => ouvrir(e));
      }
      return d;
    }).catch((erreur) => { departements.delete(code); throw erreur; });
    return d.pret;
  }

  function dessiner(d) {
    d.couche.clearLayers();
    for (const e of d.etablissements) if (e.point && actives.has(e.famille)) e.point.addTo(d.couche);
  }

  async function rafraichir() {
    if (!france) return;
    if (pres) { carte.removeLayer(coucheBulles); couchePoints.clearLayers(); return; }
    const loin = carte.getZoom() < ZOOM_POINTS;
    if (loin) { if (!carte.hasLayer(coucheBulles)) carte.addLayer(coucheBulles); couchePoints.clearLayers(); etat(); return; }
    carte.removeLayer(coucheBulles);
    const b = carte.getBounds().pad(0.15);
    const visibles = O.departementsVisibles(france.departements, [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]);
    const codes = new Set(visibles.map((d) => d.code));
    for (const [code, d] of departements) if (!codes.has(code) && couchePoints.hasLayer(d.couche)) couchePoints.removeLayer(d.couche);
    await Promise.all(visibles.map(async (v) => {
      try { const d = await charger(v.code); if (!pres && carte.getZoom() >= ZOOM_POINTS && !couchePoints.hasLayer(d.couche)) { dessiner(d); couchePoints.addLayer(d.couche); } } catch (e) { /* un département illisible ne bloque pas les autres */ }
    }));
    etat(visibles);
  }

  function etat(visibles) {
    const resume = $('resume');
    if (!visibles) { resume.textContent = O.nombre(france.etablissements) + ' établissements en activité. Zoomez ou cliquez sur un département pour les voir.'; return; }
    const n = visibles.reduce((s, d) => s + d.familles.reduce((t, x, i) => t + (actives.has(i) ? x : 0), 0), 0);
    resume.textContent = visibles.length === 1 ? visibles[0].nom + ' : ' + O.nombre(n) + ' établissements affichés.' : visibles.length + ' départements à l\'écran, ' + O.nombre(n) + ' établissements affichés.';
  }

  // ---- Fiche ----

  const lien = (reference, texte) => '<button type="button" data-voir="' + reference + '">' + texte + '</button>';
  const reference = (e) => e.departement + '/' + e.finess;
  const repere = (e, actif) => { if (e.point) { e.point.setStyle(actif ? { color: '#f5f0e1', weight: 3, radius: RAYONS[e.famille] + 3 } : { color: '#0c0d0f', weight: 1.3, radius: RAYONS[e.famille] }); if (actif && couchePoints.hasLayer(departements.get(e.departement).couche)) e.point.bringToFront(); } };

  async function detailDe(e) {
    if (!e.detail) return null;
    try { return await lire('donnees/fiches/' + reference(e) + '.json'); } catch (erreur) { return null; }
  }

  let avant = null; // ce qui avait le focus avant l'ouverture
  function montrer(contenu, classe, titrePage, adresse) {
    const fiche = $('fiche'); const voile = $('voile');
    if (!voile.classList.contains('ouvert')) avant = document.activeElement;
    fiche.className = 'fiche' + (classe ? ' ' + classe : '');
    fiche.innerHTML = '<button class="fermer" type="button">Fermer</button>' + contenu;
    F.adapter(fiche);
    voile.classList.add('ouvert'); voile.scrollTop = 0;
    for (const x of document.querySelectorAll('header, #carte, #legende, #panier')) x.inert = true;
    fiche.querySelector('.fermer').focus();
    history.replaceState(null, '', adresse);
    document.title = titrePage + ' · L\'atlas des soins';
  }

  async function ouvrir(e) {
    if (choisi) repere(choisi, false);
    choisi = e; repere(e, true);
    const detail = await detailDe(e);
    if (choisi !== e) return;
    const d = departements.get(e.departement);
    montrer(F.ecrire({ e, detail, france, voisins: F.voisins(e, d ? d.etablissements : []), aujourdhui: AUJOURDHUI, lien, gestes: boutonComparer(e) }), '', titre(e.nom), '#' + reference(e));
  }

  function fermer() {
    $('voile').classList.remove('ouvert');
    for (const x of document.querySelectorAll('header, #carte, #legende, #panier')) x.inert = false;
    if (choisi) repere(choisi, false);
    choisi = null; history.replaceState(null, '', adressePres() || location.pathname + location.search);
    document.title = 'L\'atlas des soins';
    if (avant && avant.isConnected) avant.focus();
  }

  /** Ouvre l'établissement « département/finess » : charge son département, centre la carte, affiche la fiche. */
  async function voir(reference, centrer) {
    const [code, numero] = reference.split('/');
    if (!france.departements.some((d) => d.code === code)) return;
    const d = await charger(code);
    const e = d.etablissements.find((x) => x.finess === numero);
    if (!e) return;
    if (!pres && !actives.has(e.famille)) { actives.add(e.famille); const coche = document.querySelector('#familles input[data-famille="' + e.famille + '"]'); if (coche) coche.checked = true; bulles(); }
    if (centrer && !pres && e.latitude !== null) carte.setView([e.latitude, e.longitude], Math.max(carte.getZoom(), 14), { animate: false });
    await rafraichir();
    ouvrir(e);
  }

  function propos() {
    montrer('<div class="entete"><p class="genre">À propos</p><h1 id="nom">L\'atlas des soins</h1><p class="resume">Trouver un établissement de santé, social ou médico-social près de chez soi, et savoir ce qu\'il fait. Un outil libre du collectif Irréductix.</p></div><div class="corps">'
      + '<section><h2>D\'où viennent les données</h2><ul><li><b>Les établissements, leurs autorisations et leur position</b> : répertoire FINESS, publié par l\'Agence du numérique en santé sous Licence Ouverte 2.0, converti par <a href="https://github.com/Irreductix/referentiels-sante">referentiels-sante</a>. Instantané du ' + O.date(france.instantane) + '.</li>'
      + '<li><b>L\'activité, la certification, la satisfaction des patients et les indicateurs de qualité</b> : base sur la qualité et la sécurité des soins de la Haute Autorité de santé, sous Licence Ouverte 2.0.</li>'
      + '<li><b>Les prix des EHPAD</b> : déclarés chaque année par les établissements à la Caisse nationale de solidarité pour l\'autonomie, qui les publie tels quels. Les montants manifestement faux (un centime, par exemple) sont écartés.</li><li><b>Les communes</b> : Géoplateforme et Insee, par <a href="https://geo.api.gouv.fr/">geo.api.gouv.fr</a>, sous Licence Ouverte 2.0.</li><li><b>Le fond de carte</b> : Plan IGN, Institut national de l\'information géographique et forestière.</li>'
      + '<li><b>Les logos</b> : sites officiels des établissements, et Wikimedia Commons quand une version libre y existe ; la fiche indique la source. Ils restent la propriété de leurs établissements et ne servent ici qu\'à les reconnaître ; l\'atlas n\'est ni édité ni approuvé par eux. Pour en corriger ou en faire retirer un, écrivez à <a href="mailto:contact@irreductix.fr">contact@irreductix.fr</a>.</li></ul></section>'
      + '<section><h2>Ce qu\'il faut savoir</h2><ul><li>L\'atlas ne connaît ni les horaires, ni les gardes, ni les délais de rendez-vous. Appelez avant de vous déplacer.</li>'
      + '<li>Les médecins, dentistes, infirmiers et sages-femmes installés en cabinet ne sont pas dans le répertoire FINESS : l\'<a href="https://annuairesante.ameli.fr/">annuaire de l\'Assurance maladie</a> les donne.</li>'
      + '<li>Les distances sont comptées à vol d\'oiseau, depuis le centre de la commune choisie ou depuis votre position.</li><li>L\'atlas recopie les sources sans les corriger. Une erreur vue ici vient presque toujours du répertoire : c\'est à l\'établissement ou à son agence régionale de santé de la faire rectifier.</li>'
      + '<li>Une note ne résume pas un établissement. Les indicateurs se lisent avec leur moyenne nationale, et un petit nombre de réponses rend une note de satisfaction fragile.</li>'
      + '<li>Quand le répertoire ne donne pas la latitude et la longitude d\'une adresse mais seulement ses coordonnées planes, la position est calculée ; la fiche le dit.</li>'
      + '<li>' + O.nombre(france.sansPosition) + ' établissements n\'ont aucune position dans le répertoire : ils se trouvent par la recherche de leur département, pas sur la carte.</li>'
      + '<li>La Polynésie française et la Nouvelle-Calédonie ne figurent pas dans le répertoire FINESS.</li></ul></section>'
      + '<section><h2>Vie privée</h2><p>La page ne dépose aucun cookie et n\'envoie rien : les données sont des fichiers que votre navigateur télécharge, et la recherche se fait sur votre appareil. « Autour de moi » demande votre position au navigateur ; elle ne quitte pas l\'appareil et n\'est pas gardée. Les images du fond de carte sont demandées à l\'IGN. Le bouton « Itinéraire » ouvre votre application de cartes, ou OpenStreetMap sur ordinateur : elle reçoit l\'adresse de l\'établissement, pas la vôtre.</p></section>'
      + '<section><h2>Participer</h2><p>Le code est libre (licence MIT) : <a href="https://github.com/Irreductix/atlas-des-soins">github.com/Irreductix/atlas-des-soins</a>. Une donnée mal présentée, une rubrique qui manque : écrivez à <a href="mailto:contact@irreductix.fr">contact@irreductix.fr</a> ou ouvrez un ticket.</p></section>'
      + '</div><div class="pied">Données mises à jour le ' + O.date(france.genere) + '. <a href="departements.html">Les établissements par département</a></div>', 'propos', 'À propos', '#a-propos');
  }

  $('fiche').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('fermer')) fermer();
    else if (b.dataset.voir) voir(b.dataset.voir, true);
    else if (b.dataset.comparer) { basculer(choisi); b.outerHTML = boutonComparer(choisi); const suite = $('fiche').querySelector('[data-comparer]'); if (suite) suite.focus(); }
    else if (b.dataset.comparaison) montrerComparaison();
    else if (b.dataset.retirer) { compares.delete(b.dataset.retirer); panier(); if (compares.size > 1) montrerComparaison(); else fermer(); }
  });
  F.brancher($('fiche'));
  $('voile').addEventListener('click', (e) => { if (e.target.id === 'voile') fermer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('voile').classList.contains('ouvert')) fermer(); });
  window.addEventListener('hashchange', route);
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h === 'a-propos') propos();
    else if (/^comparer\//.test(h)) ouvrirComparaison(h.split('/').slice(1, 1 + MAXIMUM));
    else if (/^autour\//.test(h)) reprendre(h.split('/').slice(1));
    else if (/^[0-9AB]{2,3}\/\d{9}$/.test(h)) voir(h, true);
  }

  // ---- Champs à propositions ----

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
    if (!morceaux.has(chemin)) morceaux.set(chemin, fetch(chemin).then((r) => (r.ok ? r.json() : r.status === 404 ? [] : Promise.reject(new Error(chemin)))).catch((erreur) => { morceaux.delete(chemin); throw erreur; }));
    return morceaux.get(chemin);
  }

  async function communesPour(saisie, maximum) {
    if (!france.communes) return [];
    const cle = O.morceaux(saisie)[0];
    return cle ? O.chercherCommunes(await morceau('communes', cle), saisie, maximum) : [];
  }
  const lieuDe = (c, code) => ({ nom: c[0], code: code || c[1].split(' ')[0], latitude: c[2], longitude: c[3], departement: c[4] });
  const texteCommune = (c, suite) => '<span class="texte"><b>' + echapper(c[0]) + '</b><small>' + echapper(c[1].split(' ').length > 3 ? c[4] : c[1].split(' ').join(', ')) + (suite || '') + '</small></span>';

  // ---- Recherche par nom ----

  const champ = $('recherche');
  const preparer = (nom, commune, extra) => ({ cle: O.simple(nom + ' ' + commune + ' ' + (extra || '')), cleNom: O.simple(nom + ' ' + commune) });
  const ligneDe = (l, rang) => Object.assign({ reference: l[3] + '/' + l[0], nom: l[1], commune: l[2], famille: l[4], rang: rang + l[4], sousTitre: france.familles[l[4]].nom }, preparer(l[1], l[2], l[0]));
  async function indexNational() {
    if (!recherche) recherche = lire('donnees/recherche.json').then((lignes) => lignes.map((l) => ligneDe(l, 0))).catch((erreur) => { recherche = null; throw erreur; });
    return recherche;
  }
  /** Les autres établissements, dans le plus petit des morceaux d'index où la saisie les range. */
  async function indexDesAutres(saisie) {
    const cle = O.morceaux(saisie).filter((m) => !/^\d/.test(m)).sort((a, b) => (france.index[a] || 0) - (france.index[b] || 0))[0];
    if (!cle || O.simple(saisie).trim().length < 3 || !france.index[cle]) return [];
    const lignes = await morceau('index', cle);
    if (lignes.length && !lignes.pretes) { lignes.pretes = lignes.map((l) => ligneDe(l, 20)); }
    return lignes.pretes || [];
  }
  /** Un code postal ou un numéro FINESS dit son département : on le charge, ses établissements portent ces numéros. */
  async function chargerSelonNumero(saisie) {
    const numero = /(?:^|\s)(\d{5}|\d[\dAB]\d{7})(?:\s|$)/i.exec(saisie); if (!numero) return;
    const n = numero[1].toUpperCase();
    const codes = /^97/.test(n) ? [n.length === 5 ? n.slice(0, 3) : '97' + n[3]] : /^20/.test(n) ? ['2A', '2B'] : [n.slice(0, 2)];
    await Promise.all(codes.filter((code) => france.departements.some((d) => d.code === code)).map(charger));
  }
  proposer(champ, $('resultats'), async (saisie) => {
    const [national, autres, communes] = await Promise.all([indexNational(), indexDesAutres(saisie), communesPour(saisie, 2), chargerSelonNumero(saisie)]);
    const connus = new Set([...national, ...autres].map((f) => f.reference)); const locaux = [];
    for (const d of departements.values()) for (const e of d.etablissements) {
      if (connus.has(reference(e))) continue;
      if (!e.recherche) e.recherche = Object.assign({ reference: reference(e), nom: e.nom, commune: e.commune, famille: e.famille, rang: 20 + e.famille, sousTitre: e.categorie || france.familles[e.famille].nom }, preparer(e.nom, e.commune, e.finess + ' ' + e.ej + ' ' + e.codePostal));
      locaux.push(e.recherche);
    }
    return communes.map((c) => ({ html: '<span class="signe lieu"></span>' + texteCommune(c, ' · chercher autour de cette commune'), choisir: () => { champ.value = ''; champ.blur(); onglet('trouver', true); choisirLieu(lieuDe(c)); } }))
      .concat(O.chercher(national.concat(autres, locaux), saisie, 8).map((f) => ({ html: '<span class="signe" style="background:' + COULEURS[f.famille] + '"></span><span class="texte"><b>' + echapper(titre(f.nom)) + '</b><small>' + echapper(O.commune(f.commune)) + ' · ' + echapper(f.sousTitre) + '</small></span>', choisir: () => { champ.value = ''; champ.blur(); if (pres) onglet('carte'); voir(f.reference, true); } })));
  }, 'Rien à ce nom. Essayez avec la commune, ou cherchez par besoin dans « Près de chez moi ».');

  // ---- Près de chez moi ----

  const PAS = 10; const RAYON_PRIX = 30;
  let lieu = null; let demande = 0; let plaquesTrouvees = [];
  const besoinDe = (cle) => france.besoins.find((b) => b.cle === cle);

  /** Passe d'un onglet à l'autre. Sur téléphone, le panneau s'ouvre et se referme en touchant ses onglets. */
  function onglet(nom, ouvert) {
    const change = $('onglet-' + nom).getAttribute('aria-selected') !== 'true';
    for (const x of ['trouver', 'carte']) { const actif = x === nom; $('onglet-' + x).setAttribute('aria-selected', String(actif)); $('onglet-' + x).tabIndex = actif ? 0 : -1; $('vue-' + x).hidden = !actif; }
    $('legende').classList.toggle('repliee', !(ouvert || change || $('legende').classList.contains('repliee')));
    if (!change) return;
    if (nom === 'carte') { pres = null; coucheTrouves.clearLayers(); history.replaceState(null, '', location.pathname + location.search); if (carte.getZoom() < ZOOM_POINTS) bulles(); rafraichir(); } else chercherAutour();
  }

  function preparerTrouver() {
    const groupes = new Map(); for (const b of france.besoins) { if (!groupes.has(b.groupe)) groupes.set(b.groupe, []); groupes.get(b.groupe).push(b); }
    $('besoin').insertAdjacentHTML('beforeend', [...groupes].map(([g, l]) => '<optgroup label="' + echapper(g) + '">' + l.map((b) => '<option value="' + b.cle + '">' + echapper(b.nom) + '</option>').join('') + '</optgroup>').join(''));
    $('besoin').addEventListener('change', () => chercherAutour());
    for (const x of ['trouver', 'carte']) $('onglet-' + x).addEventListener('click', () => onglet(x));
    $('onglets').addEventListener('keydown', (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const autre = $('onglet-trouver').tabIndex === 0 ? 'carte' : 'trouver'; onglet(autre, true); $('onglet-' + autre).focus(); });
    if (!france.communes) $('lieu').closest('.champ').hidden = true;
    proposer($('lieu'), $('lieux'), async (saisie) => (lieu && saisie === lieu.nom ? null : (await communesPour(saisie, 8)).map((c) => ({ html: texteCommune(c), choisir: () => choisirLieu(lieuDe(c, /^\d{5}$/.test(saisie.trim()) ? saisie.trim() : '')) }))), 'Aucune commune de ce nom.');
    $('lieu').addEventListener('input', () => { if (lieu && $('lieu').value !== lieu.nom) lieu = null; });
    $('ici').addEventListener('click', localiser);
    $('tri').addEventListener('change', () => chercherAutour());
    $('plus').addEventListener('click', async () => { const premier = pres.montres; await chercherAutour(pres.montres + PAS); const suite = $('trouves').children[premier]; if (suite) suite.querySelector('button').focus(); });
    $('trouves').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const e1 = pres.trouves[Number(b.closest('li').dataset.rang)].e;
      if (b.dataset.voir) ouvrir(e1); else if (b.dataset.comparer) basculer(e1);
    });
    for (const [type, actif] of [['mouseover', true], ['mouseout', false], ['focusin', true], ['focusout', false]]) $('trouves').addEventListener(type, (e) => { const li = e.target.closest('li'); const p = li && plaquesTrouvees[Number(li.dataset.rang)]; const el = p && p.marque.getElement(); if (el) { el.firstChild.classList.toggle('vif', actif); p.marque.setZIndexOffset(actif ? 1000 : -10 * p.rang); } });
  }

  function choisirLieu(l) { lieu = l; $('lieu').value = l.nom; return chercherAutour(); }

  function localiser() {
    const dire = (texte) => { $('bilan').textContent = texte; };
    if (!navigator.geolocation) { dire('Ce navigateur ne donne pas la position. Écrivez votre commune.'); return; }
    dire('Recherche de votre position…');
    navigator.geolocation.getCurrentPosition((p) => choisirLieu({ nom: 'Ma position', ici: true, latitude: p.coords.latitude, longitude: p.coords.longitude }),
      (erreur) => dire(erreur.code === 1 ? 'La position est refusée par votre navigateur. Écrivez votre commune.' : 'Position introuvable. Écrivez votre commune.'), { timeout: 12000, maximumAge: 300000 });
  }

  /** L'adresse de la recherche affichée, à partager. La position de l'utilisateur n'y figure jamais. */
  const adressePres = () => (pres && !pres.lieu.ici ? '#autour/' + pres.besoin.cle + '/' + pres.lieu.code + '/' + encodeURIComponent(pres.lieu.nom) : '');

  async function reprendre([cle, code, nom]) {
    if (!besoinDe(cle) || !/^\d{5}$/.test(code || '')) return;
    const c = O.chercherCommunes(await morceau('communes', code.slice(0, 2)).catch(() => []), code, 200).find((x) => !nom || x[0] === nom);
    if (!c) return;
    $('besoin').value = cle; onglet('trouver', true); choisirLieu(lieuDe(c, code));
  }

  async function chercherAutour(montres) {
    const cle = $('besoin').value; const besoin = cle && besoinDe(cle); const point = lieu; const tour = ++demande;
    $('consigne').innerHTML = besoin ? (besoin.alerte ? '<p class="alerte">' + F.ALERTES[besoin.alerte] + '</p>' : '') + (besoin.note ? '<p>' + echapper(besoin.note) + '</p>' : '') : '';
    $('choix-tri').hidden = cle !== 'ehpad' || !lieu || !france.prix;
    if (!besoin || !lieu) {
      pres = null; coucheTrouves.clearLayers(); $('trouves').innerHTML = ''; $('plus').hidden = true;
      $('bilan').textContent = besoin ? 'Écrivez votre commune, ou touchez « Autour de moi ».' : lieu ? 'Choisissez ce que vous cherchez.' : '';
      if (carte.getZoom() < ZOOM_POINTS) bulles(); rafraichir(); return;
    }
    const parPrix = cle === 'ehpad' && $('tri').value === 'prix'; const nombre = montres || PAS;
    if (!montres) $('bilan').textContent = 'Recherche…';
    let r;
    try { r = await O.autour({ departements: france.departements, charger, point, besoin: cle, nombre: nombre + 1, rayon: parPrix ? RAYON_PRIX : 0 }); } catch (erreur) { if (tour === demande) $('bilan').textContent = 'Les données n\'ont pas pu être chargées. Vérifiez votre connexion, puis recommencez.'; return; }
    if (tour !== demande) return;
    if (parPrix) r = r.filter((x) => x.e.prix).sort((a, b) => a.e.prix - b.e.prix || a.km - b.km);
    pres = { besoin, lieu: point, trouves: r.slice(0, nombre), montres: Math.min(nombre, r.length), parPrix };
    const ou = point.ici ? 'votre position' : point.nom;
    $('bilan').textContent = !r.length ? 'Rien de ce type à moins de ' + (parPrix ? RAYON_PRIX : O.PORTEE) + ' km ' + (/^[aeiouyhéèêàâîïôœ]/i.test(ou) ? 'd\'' : 'de ') + ou + ' dans le répertoire.'
      : parPrix ? (r.length === 1 ? 'Un seul EHPAD dont le prix est connu' : r.length + ' EHPAD dont le prix est connu') + ' à moins de ' + RAYON_PRIX + ' km, les moins chers d\'abord.' : 'Les plus proches, à vol d\'oiseau.';
    $('trouves').innerHTML = pres.trouves.map((x, i) => resultat(x, i)).join(''); F.adapter($('trouves'));
    $('plus').hidden = r.length <= nombre;
    if (!montres) { $('vue-trouver').scrollTop = petitEcran.matches ? $('consigne').offsetTop - $('vue-trouver').offsetTop : 0; cadrer(); }
    poserTrouves(); rafraichir();
    if (!$('voile').classList.contains('ouvert')) history.replaceState(null, '', adressePres() || location.pathname + location.search);
  }

  function resultat({ e, km }, i) {
    return '<li data-rang="' + i + '"><span class="rang">' + (i + 1) + '</span><div><button type="button" class="nom" data-voir="' + reference(e) + '">' + echapper(titre(e.nom)) + '</button>'
      + '<p class="ou">' + echapper(O.commune(e.commune)) + ' <b>' + O.distance(km) + '</b></p>' + (e.prix && pres.besoin.cle === 'ehpad' ? '<p class="ou">' + O.euros(e.prix) + ' par jour' + (e.prixAide ? ', avec l\'aide sociale' : '') + '</p>' : '')
      + '<p class="liens">' + (/^\d{10}$/.test(e.telephone) ? F.appeler(e, 'Appeler') : '') + F.chemin(e, true) + boutonComparer(e) + '</p></div></li>';
  }

  function poserTrouves() {
    coucheTrouves.clearLayers(); if (!pres) return;
    L.circleMarker([pres.lieu.latitude, pres.lieu.longitude], { radius: 8, color: '#f5f0e1', weight: 3, fillColor: '#2b7a50', fillOpacity: 1 }).bindTooltip(echapper(pres.lieu.nom), { direction: 'top', offset: [0, -8] }).addTo(coucheTrouves);
    plaquesTrouvees = pres.trouves.map(({ e }, i) => ({ ou: [e.latitude, e.longitude], texte: String(i + 1), l: i < 9 ? 26 : 32, h: 26, rang: i + 1, classe: 'trouve', bulle: echapper(titre(e.nom)), clic: () => ouvrir(e) }));
    poserPlaques(plaquesTrouvees, coucheTrouves, carte.getZoom());
  }

  function cadrer() {
    const points = pres.trouves.map(({ e }) => [e.latitude, e.longitude]).concat([[pres.lieu.latitude, pres.lieu.longitude]]);
    const panneau = $('legende').getBoundingClientRect(); const c = $('carte').getBoundingClientRect();
    carte.fitBounds(points, { maxZoom: 15, animate: false, paddingTopLeft: petitEcran.matches ? [30, 40] : [panneau.right - c.left + 30, 50], paddingBottomRight: petitEcran.matches ? [30, Math.max(30, c.bottom - panneau.top + 10)] : [70, 70] });
  }

  // ---- Comparaison ----

  const MAXIMUM = 3;
  const compares = new Map(); // « département/finess » -> établissement

  function boutonComparer(e) {
    const dedans = compares.has(reference(e));
    return '<button type="button" data-comparer="' + reference(e) + '" aria-pressed="' + dedans + '"' + (!dedans && compares.size >= MAXIMUM ? ' disabled title="Trois établissements au plus"' : '') + '>' + (dedans ? 'Ne plus comparer' : 'Comparer') + '</button>'
      + (dedans && compares.size > 1 && choisi ? '<button type="button" data-comparaison="1">Voir les ' + compares.size + ' côte à côte</button>' : '');
  }

  function basculer(e) {
    const cle = reference(e); if (compares.has(cle)) compares.delete(cle); else if (compares.size < MAXIMUM) compares.set(cle, e);
    panier();
  }

  function panier() {
    const p = $('panier'); p.hidden = !compares.size;
    p.innerHTML = '<p><b>À comparer</b> <i>: ' + compares.size + '</i>' + [...compares].map(([cle, e]) => '<span>' + echapper(titre(e.nom)) + ' <button type="button" data-retirer="' + cle + '" aria-label="Retirer ' + echapper(titre(e.nom)) + '">Retirer</button></span>').join('') + '</p>'
      + (compares.size > 1 ? '<button type="button" class="fort" data-comparaison="1">Voir côte à côte</button>' : '<p class="suite">Ajoutez-en un deuxième.</p>');
    for (const b of document.querySelectorAll('#trouves [data-comparer]')) { const e = pres && pres.trouves.find((x) => reference(x.e) === b.dataset.comparer); if (e) { const actif = document.activeElement === b; const parent = b.parentNode; const suivant = b.nextSibling; b.remove(); parent.insertBefore(Object.assign(document.createElement('template'), { innerHTML: boutonComparer(e.e) }).content.firstChild, suivant); if (actif) parent.querySelector('[data-comparer]').focus(); } }
  }
  $('panier').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.retirer) { compares.delete(b.dataset.retirer); panier(); } else montrerComparaison(); });

  async function montrerComparaison() {
    if (choisi) { repere(choisi, false); choisi = null; }
    const liste = await Promise.all([...compares.values()].map(async (e) => ({ e, detail: await detailDe(e) })));
    montrer(F.comparer(liste, france), '', 'Comparaison', '#comparer/' + liste.map((x) => x.e.departement + '-' + x.e.finess).join('/'));
  }

  async function ouvrirComparaison(references) {
    compares.clear();
    for (const r of references) {
      const [code, finess] = r.split('-'); if (!france.departements.some((d) => d.code === code)) continue;
      const e = (await charger(code)).etablissements.find((x) => x.finess === finess); if (e) compares.set(reference(e), e);
    }
    panier(); if (compares.size > 1) montrerComparaison();
  }

  // ---- Démarrage ----

  lire('donnees/france.json').then((f) => {
    france = f;
    // Au départ, les lieux de soins ; le social et le médico-social s'ajoutent d'une coche.
    france.familles.forEach((x, i) => { if (!['age', 'handicap', 'social'].includes(x.cle)) actives.add(i); });
    const totaux = france.departements.reduce((s, d) => d.familles.map((n, i) => n + (s[i] || 0)), []);
    $('familles').innerHTML = france.familles.map((x, i) => '<label><input type="checkbox"' + (actives.has(i) ? ' checked' : '') + ' data-famille="' + i + '"><span class="signe" style="background:' + COULEURS[i] + '"></span>' + echapper(x.nom) + '<span class="n">' + O.nombre(totaux[i]) + '</span></label>').join('');
    for (const c of document.querySelectorAll('#familles input')) c.addEventListener('change', () => {
      const i = Number(c.dataset.famille); if (c.checked) actives.add(i); else actives.delete(i);
      bulles(); for (const d of departements.values()) if (couchePoints.hasLayer(d.couche)) dessiner(d); rafraichir();
    });
    preparerTrouver();
    $('territoires').innerHTML = '<button type="button" data-territoire="">Hexagone</button>' + france.departements.filter((d) => d.territoire && d.boite && d.n > 5).map((d) => '<button type="button" data-territoire="' + d.code + '">' + echapper(d.nom) + '</button>').join('');
    $('territoires').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (!b.dataset.territoire) carte.setView([46.6, 2.4], 6); else voirDepartement(france.departements.find((d) => d.code === b.dataset.territoire)); });
    bulles(); carte.on('zoomend', () => { if (pres) poserTrouves(); else if (carte.getZoom() < ZOOM_POINTS) bulles(); }); carte.on('moveend', rafraichir); rafraichir(); route();
  }).catch(() => { $('resume').textContent = 'Les données de l\'atlas n\'ont pas pu être chargées.'; });
})();
