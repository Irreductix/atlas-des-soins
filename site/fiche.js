// Écriture de la fiche d'un établissement et de la comparaison. Sert à la carte, et à la construction des pages.
(function (global) {
  'use strict';
  const O = global.AtlasOutils;
  const { echapper, titre } = O;
  const SITE = 'https://atlas-des-soins.irreductix.fr/';

  const GLOSSAIRE = {
    ej: ['Entité juridique', 'L\'organisme responsable de l\'établissement : un hôpital, une association, une société. Il peut en gérer plusieurs.'],
    ght: ['GHT', 'Groupement hospitalier de territoire : des hôpitaux publics voisins qui organisent leurs soins ensemble, autour d\'un établissement support.'],
    autorisation: ['Autorisation', 'L\'accord donné par l\'agence régionale de santé pour exercer une activité de soins, pendant une durée limitée.'],
    ambulatoire: ['Ambulatoire', 'On entre et on ressort le même jour, sans passer la nuit sur place.'],
    smr: ['Soins médicaux et de réadaptation', 'La rééducation et la convalescence après une opération, un accident ou une maladie. On disait « soins de suite ».'],
    sld: ['Soins de longue durée', 'L\'hébergement de personnes, souvent âgées, qui ont besoin d\'une surveillance médicale constante.'],
    had: ['Hospitalisation à domicile', 'Des soins d\'hôpital donnés chez soi, sur prescription d\'un médecin.'],
    crit: ['Soins critiques', 'La réanimation, les soins intensifs et la surveillance rapprochée.'],
    maternite: ['Types de maternité', 'Type 1 : grossesses sans risque particulier. Type 2 : un service de néonatologie soigne les nouveau-nés fragiles. Type 3 : il y a aussi une réanimation néonatale. Un type plus élevé ne veut pas dire une meilleure maternité.'],
    certification: ['Certification', 'L\'évaluation obligatoire de chaque hôpital et clinique par la Haute Autorité de santé, tous les quatre ans.'],
    esatis: ['e-Satis', 'Le questionnaire national envoyé aux patients par courriel après leur séjour.'],
    ehpad: ['EHPAD', 'Établissement d\'hébergement pour personnes âgées dépendantes : une maison de retraite médicalisée.'],
    gir: ['GIR', 'Le degré de perte d\'autonomie, de 1 (la plus forte) à 6 (personne autonome). Il détermine le tarif dépendance.'],
    classe: ['Classe de qualité', 'Le résultat de l\'évaluation faite tous les cinq ans par un organisme indépendant, selon la méthode de la Haute Autorité de santé. A est la meilleure classe, D la moins bonne.'],
    imperatif: ['Critère impératif', 'Une exigence qui touche aux droits ou à la sécurité des personnes : elle doit être pleinement respectée, et un plan d\'action est demandé sinon.'],
    aide: ['Aide sociale à l\'hébergement', 'L\'aide du département aux personnes âgées dont les revenus ne suffisent pas à payer l\'hébergement. Elle ne vaut que pour certaines places.'],
  };

  const ALERTES = {
    urgence: '<b>Urgence vitale : appelez le 15 ou le 112.</b> Par SMS, le 114 répond aux personnes sourdes ou qui ne peuvent pas parler.',
    suicide: '<b>Idées suicidaires, pour vous ou un proche : appelez le 3114</b>, jour et nuit, gratuitement.',
    ivg: '<b>0 800 08 11 11</b> : le numéro national sur l\'IVG, la contraception et la sexualité, anonyme et gratuit.',
  };

  const majuscule = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const numeroLisible = (e) => /^\d{10}$/.test(e.telephone || '');

  function bloc(nom, valeur, o) {
    o = o || {};
    const e = O.ecart(valeur, o.france);
    return '<div class="note' + (o.petite ? ' petite' : '') + '"><div class="haut"><span class="quoi">' + echapper(nom) + (o.precision ? '<small>' + o.precision + '</small>' : '') + '</span><span class="chiffre">' + O.note(valeur) + '<small>/ 100</small></span></div>'
      + '<div class="barre"><i style="width:' + Math.max(0, Math.min(100, valeur)) + '%"></i>' + (o.france != null ? '<u style="left:' + Math.max(0, Math.min(100, o.france)) + '%" title="Moyenne nationale"></u>' : '') + '</div>'
      + (e ? '<div class="bas"><span class="ecart ' + e.sens + '">' + e.texte + '</span><span>France ' + O.note(o.france) + (o.region != null ? ' · région ' + O.note(o.region) : '') + '</span></div>' : '') + '</div>';
  }

  function autorisations(groupes, aujourdhui) {
    return groupes.map((g) => '<details class="groupe"><summary>' + echapper(g.activite) + ' <small>' + g.lignes.length + (g.lignes.length > 1 ? ' autorisations' : ' autorisation') + '</small></summary><table><thead><tr><th>Ce qui est autorisé</th><th class="periode">Période</th></tr></thead><tbody>'
      + g.lignes.map((l) => { const p = O.periode(l.debut, l.fin, aujourdhui); return '<tr><td>' + echapper(l.objet || 'Toute l\'activité') + (l.appareils ? ' (' + l.appareils + (l.appareils > 1 ? ' appareils)' : ' appareil)') : '')
        + (l.formes.length ? '<br><span class="prise">en ' + l.formes.map(O.forme).map(echapper).join(' et en ') + '</span>' : '') + (l.attente ? '<br><span class="prise">autorisée mais pas encore mise en œuvre</span>' : '')
        + '</td><td class="periode">' + p.texte + (p.depassee ? '<br><span class="depasse">échéance passée dans le répertoire</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></details>').join('');
  }

  function tarifs(p, mot) {
    const ligne = (nom, jour) => (jour == null ? '' : '<tr><td>' + nom + '</td><td class="nb">' + O.euros(jour) + '</td><td class="nb">' + O.nombre(jour * 365 / 12) + ' €</td></tr>');
    const dependance = [['GIR 1 et 2', p.gir12], ['GIR 3 et 4', p.gir34], ['GIR 5 et 6', p.gir56]].filter((x) => x[1]);
    if (p.aideSeule || p.aideDouble) mot('aide');
    if (dependance.length) mot('gir');
    return '<section><h2>Prix de l\'hébergement</h2><p class="chapeau">Déclarés par l\'établissement' + (p.date ? ' le ' + O.date(p.date) : '') + ', par personne, avant toute aide. Vérifiez-les auprès de lui avant de décider.</p>'
      + '<table><thead><tr><th>Place</th><th class="nb">Par jour</th><th class="nb">Par mois, environ</th></tr></thead><tbody>' + ligne('Chambre seule', p.seule) + ligne('Chambre double', p.double)
      + ligne('Chambre seule, avec l\'aide sociale', p.aideSeule) + ligne('Chambre double, avec l\'aide sociale', p.aideDouble) + ligne('Séjour temporaire, chambre seule', p.tempSeule) + '</tbody></table>'
      + (dependance.length ? '<p class="sous-titre">Tarif dépendance, en plus</p><dl>' + dependance.map((x) => '<dt>' + x[0] + '</dt><dd class="chiffres">' + O.euros(x[1]) + ' par jour</dd>').join('') + '</dl>'
        + '<p class="legende-jauge">L\'allocation personnalisée d\'autonomie (APA) peut en prendre une partie en charge, selon la perte d\'autonomie et les revenus.</p>' : '') + '</section>';
  }

  /** L'évaluation d'un établissement social ou médico-social. */
  function evaluation(v, mot) {
    mot('classe'); mot('imperatif');
    const [tenus, total] = v.imperatifs;
    return '<section><h2>Évaluation de la qualité</h2><p class="chapeau">Faite sur place par un organisme indépendant, selon la méthode de la Haute Autorité de santé.' + (v.commune ? ' Cette évaluation porte sur plusieurs structures à la fois.' : '') + '</p>'
      + '<div class="verdict"><span class="sceau">Classe ' + v.classe + '</span><small>sur une échelle de A à D' + (v.date ? ', évaluation du ' + O.date(v.date) : '') + '</small></div>'
      + bloc('Note d\'ensemble', v.note, { france: v.france, precision: v.france != null ? 'comparée aux établissements de même catégorie' : '' })
      + '<dl class="chapitres">' + v.chapitres.map((c) => '<dt>' + echapper(c[0]) + '</dt><dd class="chiffres">' + c[1].toFixed(1).replace('.', ',') + ' sur 4</dd>').join('') + (total ? '<dt>Critères impératifs</dt><dd class="chiffres">' + tenus + ' sur ' + total + ' au niveau attendu</dd>' : '') + '</dl></section>';
  }

  /** Ce qu'Acceslibre dit de l'accès : des couples [quoi, texte]. */
  function acces(lignes) {
    return '<section><h2>Venir avec un handicap</h2><p class="chapeau">Décrit par les contributeurs d\'Acceslibre, la base publique de l\'accessibilité. Appelez pour vérifier ce qui compte pour vous.</p><dl>' + lignes.map((l) => '<dt>' + echapper(l[0]) + '</dt><dd>' + echapper(majuscule(l[1])) + '</dd>').join('') + '</dl></section>';
  }

  function qualite(q, mot) {
    let h = '';
    if (q.activite) {
      const a = q.activite; const m = a.maternite;
      if (m && m.type) mot('maternite');
      h += '<section><h2>Activité' + (a.annee ? ' en ' + a.annee : '') + '</h2><p class="chapeau">Lits, places et séjours déclarés par l\'établissement dans la statistique annuelle des établissements de santé.</p>'
        + '<table><thead><tr><th></th><th class="nb">Lits</th><th class="nb">Places de jour</th><th class="nb">Séjours complets</th><th class="nb">Séjours de moins d\'un jour</th></tr></thead><tbody>'
        + a.lignes.map((l) => '<tr><td>' + (l[0] === 'Ensemble' ? '<b>Ensemble</b>' : l[0]) + '</td>' + l.slice(1).map((x) => '<td class="nb">' + O.nombre(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table>'
        + (m ? '<p class="sous-titre">Maternité</p><dl>' + (m.type ? '<dt>Niveau</dt><dd>Type ' + echapper(m.type) + '</dd>' : '') + '<dt>Accouchements</dt><dd class="chiffres">' + O.nombre(m.accouchements) + (m.cesariennes ? ', dont ' + O.nombre(m.cesariennes) + ' par césarienne (' + Math.round(100 * m.cesariennes / m.accouchements) + ' %)' : '') + '</dd>' + (m.ivg ? '<dt>IVG</dt><dd class="chiffres">' + O.nombre(m.ivg) + '</dd>' : '') + '</dl>' : '') + '</section>';
    }
    if (q.certification) {
      const c = q.certification;
      mot('certification');
      h += '<section><h2>Certification</h2><p class="chapeau">Tous les quatre ans, la Haute Autorité de santé évalue chaque établissement sur place et rend une décision.' + (c.referentiel ? ' Celle-ci suit la version ' + echapper(c.referentiel) + ' de ses exigences.' : '') + '</p><div class="verdict"><span class="sceau">' + echapper(c.decision) + '</span>' + (c.date ? '<small>Décision du ' + O.date(c.date) + '</small>' : '') + '</div>'
        + c.chapitres.map((x) => bloc(x[0], x[1], { petite: true })).join('') + '</section>';
    }
    if (q.satisfaction) {
      mot('esatis');
      h += '<section><h2>Satisfaction des patients</h2><p class="chapeau">Notes données par les patients eux-mêmes après leur séjour, dans l\'enquête nationale e-Satis.</p>'
        + q.satisfaction.map((s) => bloc(s.nom, s.note, { france: s.france, region: s.region, precision: (s.reponses ? O.nombre(s.reponses) + ' réponses' : '') + (s.recommandent != null ? ' · ' + O.note(s.recommandent) + ' % recommandent certainement l\'établissement' : '') + (s.annee ? ' · ' + s.annee : '') })
          + (s.detail.length ? '<details class="groupe"><summary>Le détail <small>' + s.detail.length + ' notes</small></summary>' + s.detail.map((d) => bloc(d[0], d[1], { petite: true })).join('') + '</details>' : '')).join('')
        + '<p class="legende-jauge">Le trait noir sur la barre marque la moyenne nationale des établissements de même catégorie.</p></section>';
    }
    if (q.indicateurs) {
      h += '<section><h2>Indicateurs de qualité des soins</h2><p class="chapeau">Mesurés par la Haute Autorité de santé dans les dossiers des patients. Plus le résultat est élevé, mieux la pratique est appliquée.</p>'
        + q.indicateurs.map((i) => bloc(i.nom, i.resultat, { france: i.france, region: i.region, precision: echapper(i.champ) + (i.annee ? ' · mesure de ' + i.annee : '') })).join('') + '</section>';
    }
    return h;
  }

  /** Les cinq établissements de soins les plus proches, parmi ceux du même département. */
  function voisins(e, etablissements) {
    if (e.latitude === null) return [];
    return etablissements.filter((x) => x !== e && x.latitude !== null && x.soins.length).map((x) => ({ x, km: O.km(e.latitude, e.longitude, x.latitude, x.longitude) })).sort((a, b) => a.km - b.km).slice(0, 5);
  }

  const adresse = (e) => echapper(titre(e.adresse)) + (e.adresse ? ', ' : '') + echapper(e.codePostal) + ' ' + echapper(titre(e.commune));

  /** Le numéro de téléphone, à toucher pour appeler quand il est lisible. */
  function appeler(e, texte) {
    const numero = O.telephone(e.telephone);
    if (!numeroLisible(e)) return echapper(numero);
    return '<a href="tel:' + e.telephone + '"' + (texte ? ' aria-label="Appeler ' + echapper(titre(e.nom)) + ' au ' + numero + '"' : '') + '>' + (texte || numero) + '</a>';
  }

  function chemin(e, precise) {
    if (e.latitude === null) return '';
    return '<a target="_blank" rel="noopener" data-lieu="' + e.latitude + ',' + e.longitude + '" href="' + echapper(O.itineraire(e.latitude, e.longitude, '')) + '"' + (precise ? ' aria-label="Itinéraire vers ' + echapper(titre(e.nom)) + '"' : '') + '>Itinéraire</a>';
  }

  /** L'adresse publique d'un établissement : sa page s'il en a une, sinon la carte ouverte sur sa fiche. */
  const lienPublic = (e) => SITE + (e.page ? 'etablissement/' + e.finess + '.html' : '#' + e.departement + '/' + e.finess);

  /**
   * Le contenu de la fiche.
   * @param {object} o e, detail, france, voisins, aujourdhui ; lien(reference, texte) écrit un renvoi vers un autre établissement ;
   *   racine est le chemin vers la racine du site ; gestes ajoute des boutons à ceux de la fiche
   */
  function ecrire(o) {
    const { e, detail, france, lien } = o;
    const racine = o.racine || '';
    const mots = new Set(); const mot = (cle) => { mots.add(cle); };
    const soins = e.soins.map((s) => france.soins[s] || s);
    const phrase = (e.secteur ? 'Établissement ' + e.secteur : 'Établissement') + (e.ej && titre(e.ej) !== titre(e.nom) ? ' de l\'entité ' + titre(e.ej) : '')
      + (e.ght ? ', ' + (e.ghtRole === 'S' ? 'établissement support' : 'membre') + ' du groupement hospitalier de territoire ' + e.ght : '') + '.'
      + (soins.length ? ' Il exerce ' + soins.length + (soins.length > 1 ? ' grandes activités' : ' grande activité') + ' de soins.' : '');
    for (const s of ['smr', 'sld', 'had', 'crit']) if (e.soins.includes(s)) mot(s);
    if (/personnes âgées dépendantes/.test(e.categorie)) mot('ehpad');
    if (e.ght) mot('ght');
    if (e.ej) mot('ej');

    let gauche = '<section><h2>Identité et coordonnées</h2><dl><dt>Adresse</dt><dd>' + adresse(e) + '</dd>'
      + (e.telephone ? '<dt>Téléphone</dt><dd><span class="chiffres">' + appeler(e) + '</span>' + (detail && detail.telephoneAmeli ? '<br>d\'après l\'annuaire de l\'Assurance maladie' : '') + '</dd>' : '') + '<dt>Numéro FINESS</dt><dd class="chiffres">' + O.finess(e.finess) + '</dd>'
      + (detail && detail.siret ? '<dt>SIRET</dt><dd class="chiffres">' + echapper(detail.siret) + '</dd>' : '')
      + (e.ej ? '<dt>Entité juridique</dt><dd>' + echapper(titre(e.ej)) + (detail && detail.ejFiness ? ' <span class="chiffres">(FINESS ' + O.finess(detail.ejFiness) + ')</span>' : '') + (e.ejStatut ? '<br>' + echapper(e.ejStatut) : '') + '</dd>' : '')
      + (detail && detail.ouverture ? '<dt>Ouverture</dt><dd>' + O.date(detail.ouverture) + '</dd>' : '')
      + (e.ght ? '<dt>Groupement</dt><dd>GHT ' + echapper(e.ght) + (e.ghtRole === 'S' ? ', dont il est l\'établissement support' : '') + '</dd>' : '')
      + (e.latitude === null ? '<dt>Position</dt><dd>absente du répertoire</dd>' : detail && detail.positionCalculee ? '<dt>Position</dt><dd>calculée d\'après les coordonnées du répertoire</dd>' : '') + '</dl></section>';
    if (detail && detail.acces) gauche += acces(detail.acces);
    if (soins.length) gauche += '<section><h2>Activités de soins</h2><p class="chapeau">Les grandes activités réellement exercées sur ce site, d\'après ses autorisations en vigueur.</p><p>' + echapper(majuscule(soins.join(', '))) + '.</p></section>';
    if (detail && detail.autorisations) {
      const desSoins = detail.autorisations.filter((g) => g.genre === 'soins'); const autres = detail.autorisations.filter((g) => g.genre !== 'soins');
      const replis = detail.autorisations.length > 3 ? '<p class="replis"><button type="button" data-tout="1">Tout déplier</button> · <button type="button" data-tout="0">Tout replier</button></p>' : '';
      if (desSoins.length) mot('autorisation');
      if (detail.autorisations.some((g) => g.lignes.some((l) => l.formes.some((f) => O.forme(f) === 'ambulatoire')))) mot('ambulatoire');
      if (desSoins.length) gauche += '<section><h2>Autorisations d\'activités de soins</h2><p class="chapeau">Un établissement ne peut exercer une activité de soins que si l\'agence régionale de santé l\'y autorise, pour une durée limitée. Dépliez une activité pour voir ce que chaque autorisation couvre, le mode de prise en charge et sa période.</p>' + replis + autorisations(desSoins, o.aujourdhui) + '</section>';
      if (autres.length) gauche += '<section><h2>' + (desSoins.length ? 'Autres activités autorisées ou déclarées' : 'Activités autorisées ou déclarées') + '</h2>' + (desSoins.length ? '' : replis) + autorisations(autres, o.aujourdhui) + '</section>';
    }
    if (detail && detail.rattaches) gauche += '<section><h2>Structures rattachées</h2><p class="chapeau">Les structures en activité que le répertoire rattache à ce site.</p><ul class="simple">' + detail.rattaches.map((r) => '<li>' + lien(r.departement + '/' + r.finess, echapper(titre(r.nom))) + ' <small>· ' + echapper(titre(r.commune)) + '</small></li>').join('') + '</ul></section>';
    if (o.voisins.length) gauche += '<section><h2>Établissements de soins les plus proches</h2><p class="chapeau">Dans le même département.</p><ul class="simple">' + o.voisins.map(({ x, km }) => '<li>' + lien(x.departement + '/' + x.finess, echapper(titre(x.nom))) + ' <small>· ' + km.toFixed(1).replace('.', ',') + ' km · ' + echapper(x.soins.map((s) => france.soins[s] || s).join(', ')) + '</small></li>').join('') + '</ul></section>';

    const droite = (detail && detail.prix ? tarifs(detail.prix, mot) : '') + (detail && detail.evaluation ? evaluation(detail.evaluation, mot) : '') + (detail && detail.qualite ? qualite(detail.qualite, mot) : '');
    const lexique = Object.keys(GLOSSAIRE).filter((c) => mots.has(c));
    if (lexique.length) gauche += '<section><h2>Les mots de cette fiche</h2><dl class="lexique">' + lexique.map((c) => '<dt>' + GLOSSAIRE[c][0] + '</dt><dd>' + GLOSSAIRE[c][1] + '</dd>').join('') + '</dl></section>';

    const logo = detail && detail.logo;
    return '<div class="entete' + (logo ? ' avec-logo' : '') + '">' + (logo ? '<p class="marque"' + (logo.fond ? ' style="background:' + echapper(logo.fond) + '"' : '') + '><img src="' + racine + 'logos/' + echapper(logo.fichier) + '" alt="Logo : ' + echapper(logo.nom) + '"></p>' : '') + '<p class="genre">' + echapper(e.categorie || france.familles[e.famille].nom) + '</p><h1 id="nom">' + echapper(titre(e.nom)) + '</h1><p class="resume">' + echapper(phrase) + '</p>'
      + '<p class="gestes">' + (numeroLisible(e) ? '<a class="fort" href="tel:' + e.telephone + '">Appeler le ' + O.telephone(e.telephone) + '</a>' : '') + chemin(e)
      + '<button type="button" data-partager="' + echapper(lienPublic(e)) + '" data-titre="' + echapper(titre(e.nom)) + '">Partager</button>' + (o.gestes || '') + '<button type="button" class="imprimer" data-imprimer="1">Imprimer</button></p></div>'
      + '<div class="corps' + (droite ? '' : ' seule') + '"><div class="col">' + gauche + '</div>' + (droite ? '<div class="col">' + droite + '</div>' : '') + '</div>'
      + '<div class="pied">Sources : répertoire FINESS, Agence du numérique en santé, instantané du ' + O.date(france.instantane) + (detail && detail.maj ? ' (fiche mise à jour par la source le ' + O.date(detail.maj) + ')' : '') + '.'
      + (detail && detail.prix ? ' Prix : Caisse nationale de solidarité pour l\'autonomie.' : '') + (detail && detail.evaluation ? ' Évaluation : Haute Autorité de santé.' : '') + (detail && detail.acces ? ' Accès : Acceslibre.' : '') + (detail && detail.qualite ? ' Activité, certification, satisfaction et indicateurs : base sur la qualité et la sécurité des soins, Haute Autorité de santé.' : '')
      + (logo ? ' Logo : ' + (logo.licence ? echapper(logo.auteur) + ', ' + echapper(logo.licence) + ', <a href="' + echapper(logo.source) + '">Wikimedia Commons</a>.' : 'propriété de l\'établissement, relevé sur son <a href="' + echapper(logo.source) + '">site officiel</a>.') : '') + ' Les intitulés sont ceux des sources. <a href="' + (racine || './') + '#a-propos">En savoir plus</a></div>';
  }

  // ---- Comparaison ----

  const avecFrance = (note, france, precision) => '<b>' + O.note(note) + '</b> / 100' + (france != null ? '<small>France ' + O.note(france) + '</small>' : '') + (precision ? '<small>' + precision + '</small>' : '');

  /** Les lignes où au moins un établissement a une valeur : [intitulé, valeur de chacun]. */
  function lignesComparees(liste, france) {
    const q = (x) => (x.detail && x.detail.qualite) || {}; const v = (x) => (x.detail && x.detail.evaluation) || {}; const entree = (x, quoi) => echapper(majuscule(((x.detail && x.detail.acces) || []).filter((l) => l[0] === quoi).map((l) => l[1]).join(''))); const p = (x) => (x.detail && x.detail.prix) || {}; const m = (x) => (q(x).activite && q(x).activite.maternite) || {};
    const ensemble = (x, rang) => { const l = q(x).activite && q(x).activite.lignes.find((y) => y[0] === 'Ensemble'); return l ? O.nombre(l[rang]) : ''; };
    const lignes = [
      ['Type', (x) => echapper(x.e.categorie)], ['Adresse', (x) => adresse(x.e)], ['Téléphone', (x) => (x.e.telephone ? appeler(x.e) : '')], ['Secteur', (x) => echapper(majuscule(x.e.secteur || ''))],
      ['Activités de soins', (x) => echapper(majuscule(x.e.soins.map((s) => france.soins[s] || s).join(', ')))],
      ['Chambre seule, par jour', (x) => O.euros(p(x).seule)], ['Chambre double, par jour', (x) => O.euros(p(x).double)], ['Chambre seule avec l\'aide sociale, par jour', (x) => O.euros(p(x).aideSeule)], ['Tarif dépendance GIR 5 et 6, par jour', (x) => O.euros(p(x).gir56)],
      ['Évaluation de la qualité', (x) => (v(x).classe ? '<b>Classe ' + v(x).classe + '</b><small>' + [O.note(v(x).note) + ' / 100', O.date(v(x).date)].filter(Boolean).join(', ') + '</small>' : '')], ['Critères impératifs tenus', (x) => (v(x).imperatifs && v(x).imperatifs[1] ? v(x).imperatifs.join(' sur ') : '')],
      ['Entrée', (x) => entree(x, 'Entrée')], ['Stationnement adapté', (x) => entree(x, 'Stationnement adapté')], ['Toilettes adaptées', (x) => entree(x, 'Toilettes adaptées')],
      ['Lits', (x) => ensemble(x, 1)], ['Places de jour', (x) => ensemble(x, 2)], ['Séjours complets par an', (x) => ensemble(x, 3)], ['Séjours de moins d\'un jour par an', (x) => ensemble(x, 4)],
      ['Type de maternité', (x) => (m(x).type ? 'Type ' + echapper(m(x).type) : '')], ['Accouchements par an', (x) => O.nombre(m(x).accouchements)], ['Part de césariennes', (x) => (m(x).cesariennes ? Math.round(100 * m(x).cesariennes / m(x).accouchements) + ' %' : '')],
      ['Certification', (x) => { const c = q(x).certification; return c ? '<b>' + echapper(c.decision) + '</b><small>' + [O.date(c.date), c.referentiel && 'version ' + echapper(c.referentiel)].filter(Boolean).join(', ') + '</small>' : ''; }],
    ];
    const noms = (champ, cle) => [...new Set(liste.flatMap((x) => (q(x)[champ] || []).map(cle)))];
    for (const nom of noms('satisfaction', (s) => s.nom)) lignes.push(['Satisfaction : ' + nom.toLowerCase(), (x) => { const s = (q(x).satisfaction || []).find((y) => y.nom === nom); return s ? avecFrance(s.note, s.france, s.reponses ? O.nombre(s.reponses) + ' réponses' : '') : ''; }]);
    const cleIndicateur = (i) => i.nom + ' (' + i.champ + ')';
    for (const nom of noms('indicateurs', cleIndicateur)) lignes.push([nom, (x) => { const i = (q(x).indicateurs || []).find((y) => cleIndicateur(y) === nom); return i ? avecFrance(i.resultat, i.france) : ''; }]);
    return lignes.map(([nom, valeur]) => [nom, liste.map(valeur)]).filter(([, valeurs]) => valeurs.some(Boolean));
  }

  function comparer(liste, france) {
    const reference = (x) => x.e.departement + '/' + x.e.finess;
    return '<div class="entete"><p class="genre">Comparaison</p><h1 id="nom">' + liste.length + ' établissements côte à côte</h1><p class="resume">Ce n\'est pas un classement : un établissement qui soigne des cas plus graves n\'a pas les mêmes résultats qu\'un autre. Votre médecin peut vous aider à choisir.</p>'
      + '<p class="gestes"><button type="button" data-partager="' + echapper(SITE + '#comparer/' + liste.map((x) => x.e.departement + '-' + x.e.finess).join('/')) + '" data-titre="Comparaison">Partager</button><button type="button" class="imprimer" data-imprimer="1">Imprimer</button></p></div>'
      + '<div class="corps comparaison"><table style="--n:' + liste.length + '"><thead><tr><td></td>' + liste.map((x) => '<th scope="col"><button type="button" class="nom" data-voir="' + reference(x) + '">' + echapper(titre(x.e.nom)) + '</button><button type="button" class="retirer" data-retirer="' + reference(x) + '" aria-label="Retirer ' + echapper(titre(x.e.nom)) + '">Retirer</button></th>').join('') + '</tr></thead><tbody>'
      + lignesComparees(liste, france).map(([nom, valeurs]) => '<tr><th scope="row">' + echapper(nom) + '</th>' + valeurs.map((v) => '<td>' + (v || '<span class="absent">non publié</span>') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'
      + '<div class="pied">Sources : répertoire FINESS, Haute Autorité de santé, Caisse nationale de solidarité pour l\'autonomie, Acceslibre. « Non publié » veut dire que la source ne donne rien, ou que la rubrique ne concerne pas cet établissement. <a href="./#a-propos">En savoir plus</a></div>';
  }

  /** Adapte les liens d'itinéraire à l'appareil : application de cartes du téléphone, ou OpenStreetMap. */
  function adapter(zone) {
    for (const a of zone.querySelectorAll('a[data-lieu]')) { const lieu = a.dataset.lieu.split(','); a.href = O.itineraire(lieu[0], lieu[1], navigator.userAgent); }
  }

  /** Les gestes communs à la carte et aux pages : tout déplier, partager, imprimer. */
  function brancher(zone) {
    zone.addEventListener('click', async (evenement) => {
      const b = evenement.target.closest('button');
      if (!b) return;
      if (b.dataset.tout) for (const d of b.closest('section').querySelectorAll('details.groupe')) d.open = b.dataset.tout === '1';
      else if (b.dataset.imprimer) global.print();
      else if (b.dataset.partager) {
        if (navigator.share && global.matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: b.dataset.titre, url: b.dataset.partager }); } catch (erreur) { /* partage annulé */ } return; }
        try { await navigator.clipboard.writeText(b.dataset.partager); b.textContent = 'Lien copié'; setTimeout(() => { b.textContent = 'Partager'; }, 2500); } catch (erreur) { global.prompt('Le lien à copier :', b.dataset.partager); }
      }
    });
  }

  global.AtlasFiche = { majuscule, ecrire, comparer, lignesComparees, voisins, appeler, chemin, lienPublic, adapter, brancher, adresse, ALERTES, GLOSSAIRE, SITE };
})(typeof window !== 'undefined' ? window : globalThis);
