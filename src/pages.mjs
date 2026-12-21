// Les pages que les moteurs de recherche peuvent lire : une par établissement de soins, une par département, et leur plan.
// Elles reprennent la fiche de la carte, sans dépendre d'un script pour s'afficher.

import { SERVICES, SUIVIS } from './mouvements.mjs';

import '../site/outils.js';
import '../site/fiche.js';

const O = globalThis.AtlasOutils; const F = globalThis.AtlasFiche;
const { echapper, titre } = O;

const TETE = `<svg class="marque-atlas" viewBox="0 0 96 96" aria-hidden="true" focusable="false"><path fill="var(--e)" fill-rule="evenodd" d="M18 6H78V44L48 74L18 44ZM42.6 18L53.4 18L53.4 27.6L63 27.6L63 38.4L53.4 38.4L53.4 48L42.6 48L42.6 38.4L33 38.4L33 27.6L42.6 27.6Z"/><path fill="var(--signal)" d="M12 48L48 84L84 48V62L48 96L12 62Z"/></svg><span class="mot">L'atlas <b>des soins</b></span>`;

/** L'habillage commun. racine : chemin relatif vers la racine du site ; adresse : chemin de la page depuis cette racine. */
function page({ titrePage, description, adresse, racine, contenu, donnees, flux }) {
  const canonique = F.SITE + adresse;
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(titrePage)}</title>
<meta name="description" content="${echapper(description)}">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<link rel="canonical" href="${canonique}">
<meta property="og:title" content="${echapper(titrePage)}">
<meta property="og:description" content="${echapper(description)}">
<meta property="og:url" content="${canonique}">
<meta property="og:type" content="website">
<meta property="og:image" content="${F.SITE}partage.jpg">
<link rel="icon" href="${racine}favicon.svg">
<link rel="apple-touch-icon" href="${racine}apple-touch-icon.png">
<link rel="manifest" href="${racine}atlas.webmanifest">
<meta name="theme-color" content="#0c0d0f">
<link rel="stylesheet" href="${racine}style.css">
${flux ? `<link rel="alternate" type="application/atom+xml" title="Ce qui ouvre et ferme" href="${racine}flux/${flux}.xml">\n` : ''}${donnees ? `<script type="application/ld+json">${JSON.stringify(donnees).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body class="page">
<header class="nuit">
  <a class="marque" href="${racine || './'}" aria-label="L'atlas des soins, la carte"><span class="logo-atlas">${TETE}</span></a>
  <nav class="liens"><a href="${racine || './'}">La carte</a><a href="${racine}departements.html">Par département</a><a href="${racine}feuille.html">Feuille à imprimer</a><a href="${racine}mouvements.html">Ouvertures et fermetures</a><a href="${racine || './'}#a-propos">À propos</a></nav>
</header>
<main>
${contenu}
</main>
<script src="${racine}outils.js"></script>
<script src="${racine}fiche.js"></script>
<script src="${racine}page.js"></script>
</body>
</html>
`;
}

const commune = (e) => O.commune(e.commune);
const liste = (textes) => (textes.length > 1 ? textes.slice(0, -1).join(', ') + ' et ' + textes.at(-1) : textes[0] ?? '');

/** Description structurée (schema.org) : ce que les moteurs de recherche savent relire. */
function donneesDe(e) {
  return {
    '@context': 'https://schema.org', '@type': e.famille === 0 || e.soins.some((s) => ['med', 'chir', 'obs', 'urg'].includes(s)) ? 'Hospital' : 'MedicalOrganization', name: titre(e.nom), url: F.lienPublic(e),
    identifier: { '@type': 'PropertyValue', propertyID: 'FINESS', value: e.finess },
    address: { '@type': 'PostalAddress', streetAddress: titre(e.adresse), postalCode: e.codePostal, addressLocality: commune(e), addressCountry: 'FR' },
    ...(/^\d{10}$/.test(e.telephone) ? { telephone: e.telephone } : {}), ...(e.latitude === null ? {} : { geo: { '@type': 'GeoCoordinates', latitude: e.latitude, longitude: e.longitude } }),
  };
}

/** @param {object} o e, detail, france, departement (son nom), voisins, avecPage (les numéros FINESS qui ont une page) */
export function pageEtablissement({ e, detail, france, departement, voisins, avecPage }) {
  const soins = e.soins.map((s) => france.soins[s]);
  const lien = (reference, texte) => { const finess = reference.split('/')[1]; return `<a href="${avecPage.has(finess) ? finess + '.html' : '../#' + reference}">${texte}</a>`; };
  const fiche = F.ecrire({ e, detail, france, voisins, aujourdhui: france.genere, lien, racine: '../', gestes: `<a href="../#${e.departement}/${e.finess}">Voir sur la carte</a>` });
  const ou = new RegExp(`(^| )${O.simple(commune(e)).replace(/[^a-z0-9]/g, '.')}( |$)`).test(O.simple(titre(e.nom))) ? '' : ` à ${commune(e)}`;
  return page({
    titrePage: `${titre(e.nom)}${ou} : adresse, téléphone, soins`, adresse: `etablissement/${e.finess}.html`, racine: '../', donnees: donneesDe(e),
    description: `${titre(e.nom)}, ${titre(e.adresse)} ${e.codePostal} ${commune(e)}${e.telephone ? `, téléphone ${O.telephone(e.telephone)}` : ''}.${soins.length ? ` Soins : ${liste(soins)}.` : ''}${detail?.qualite ? ' Activité, certification et avis des patients.' : ''}`,
    contenu: `<p class="fil"><a href="../departements.html">France</a> · <a href="../departement/${e.departement}.html">${echapper(departement)}</a></p>\n<article class="fiche">${fiche}</article>`,
  });
}

const TITRES_BESOINS = [['urgences', 'Les urgences'], ['maternite', 'Les maternités'], ['imagerie', 'Les scanners et IRM']];

/** Les établissements de soins d'un département. */
export function pageDepartement({ code, nom, etablissements, france, mouvements, naissances }) {
  const silencieuses = new Set(naissances?.silencieuses);
  const tries = [...etablissements].sort((a, b) => commune(a).localeCompare(commune(b), 'fr') || a.famille - b.famille || a.nom.localeCompare(b.nom, 'fr'));
  const lien = (e) => `<a href="../etablissement/${e.finess}.html">${echapper(titre(e.nom))}</a>`;
  const sections = TITRES_BESOINS.map(([cle, intitule]) => [cle, intitule, tries.filter((e) => e.besoins.includes(cle))]).filter(([, , l]) => l.length)
    .map(([cle, intitule, l]) => `<section><h2>${intitule}</h2><ul class="simple">${l.map((e) => `<li>${lien(e)} <small>· ${echapper(commune(e))}${e.telephone ? ' · ' + F.appeler(e) : ''}${cle === 'maternite' && silencieuses.has(e.finess) ? `<br>Aucun accouchement déclaré fin ${naissances.derniere} : appelez avant.` : ''}</small></li>`).join('')}</ul></section>`).join('');
  const tous = `<section><h2>Tous les établissements de soins</h2><table class="annuaire"><thead><tr><th>Commune</th><th>Établissement</th><th>Soins</th></tr></thead><tbody>${tries.map((e) => `<tr><td>${echapper(commune(e))}</td><td>${lien(e)}</td><td>${echapper(liste(e.soins.map((s) => france.soins[s]))) || echapper(e.categorie)}</td></tr>`).join('')}</tbody></table></section>`;
  return page({
    titrePage: `${nom} : hôpitaux, cliniques, urgences et maternités`, adresse: `departement/${code}.html`, racine: '../', flux: code,
    description: `Les ${tries.length} établissements de soins du département ${nom} (${code}) : hôpitaux, cliniques, urgences, maternités, avec leurs coordonnées, leurs activités et leur certification.`,
    contenu: `<p class="fil"><a href="../departements.html">France</a></p>\n<article class="fiche"><div class="entete"><h1>${echapper(nom)} : hôpitaux, cliniques, urgences et maternités</h1><p class="resume">${O.nombre(tries.length)} établissements de soins. Les pharmacies, laboratoires, EHPAD et structures sociales se trouvent sur la carte.</p><p class="gestes"><a class="fort" href="../">Chercher près de chez moi</a></p></div>
<div class="corps"><div class="col large">${tous}</div><div class="col">${sections}${mouvementsDuDepartement(mouvements, code)}${naissances?.fermees.length ? `<section id="maternites"><h2>Maternités arrêtées depuis ${naissances.comptes[0][0]}</h2>${listeArrets(naissances.fermees, '../')}<p class="legende-jauge"><a href="../maternites.html">Toute la France, et la méthode</a></p></section>` : ''}</div></div><div class="pied">Source : répertoire FINESS, Agence du numérique en santé, instantané du ${O.date(france.instantane)}. <a href="../#a-propos">En savoir plus</a></div></article>`,
  });
}

const jour = (iso) => O.date(iso).replace(/ \d{4}$/, '');
const PRUDENCE = 'Les dates sont celles du répertoire, qui enregistre parfois un changement plusieurs mois après. Un déménagement, un rachat ou un changement de numéro n\'est pas compté, quand il se reconnaît.';

/** Ce qui a ouvert et fermé en un an dans un département. */
function mouvementsDuDepartement({ depuis, jusqua, liste: tous }, code) {
  const bloc = (sens, intitule) => {
    const l = tous.filter((m) => m.sens === sens); if (!l.length) return '';
    return `<p class="sous-titre">${intitule} : ${l.length}</p><ul class="simple">${l.map((m) => `<li>${echapper(m.e.nom)} <small>· ${echapper(m.e.commune)} · ${jour(m.date)} ${m.date.slice(0, 4)}</small></li>`).join('')}</ul>`;
  };
  return `<section id="mouvements"><h2>Ouvert ou fermé en un an</h2><p class="chapeau">Pharmacies, laboratoires, centres et maisons de santé, EHPAD, du ${O.date(depuis)} au ${O.date(jusqua)}.</p>${bloc('ferme', 'Fermetures') + bloc('ouvre', 'Ouvertures') || '<p>Aucun changement dans le répertoire.</p>'}<p class="legende-jauge">${PRUDENCE} <a href="../mouvements.html">Toute la France</a> · <a href="../flux/${code}.xml">Suivre ce département (flux)</a></p></section>`;
}

/** Les maternités arrêtées, chacune avec où aller maintenant. */
const listeArrets = (fermees, racine) => `<ul class="simple">${fermees.map((m) => `<li><b>${echapper(m.nom)}</b> <small>· ${echapper(m.commune)} · ${m.annee}${m.accouchements ? ` · ${O.nombre(m.accouchements)} accouchements l'année d'avant` : ''}${m.releve ? `<br>La même année, une maternité a ouvert tout près : ${echapper(m.releve.nom)}, à ${echapper(m.releve.commune)}.` : ''}${m.suites.length ? `<br>Aujourd'hui, au plus près : ${m.suites.map((s) => `<a href="${racine}#${s.departement}/${s.finess}">${echapper(s.nom)}</a>, ${O.distance(s.km)}`).join(' ; ')}` : ''}</small></li>`).join('')}</ul>`;

/** Les maternités arrêtées depuis 2013, dans toute la France. */
export function pageMaternites({ naissances: { derniere, comptes, fermees, silencieuses }, departements }) {
  const [premiere, avant] = comptes[0]; const reste = comptes.at(-1)[1]; const sansAucune = fermees.filter((m) => !m.reste && !m.releve).length;
  const parDepartement = departements.map((d) => [d, fermees.filter((m) => m.departement === d.code)]).filter(([, l]) => l.length);
  return page({
    titrePage: `Les maternités fermées depuis ${premiere}, département par département | L'atlas des soins`, adresse: 'maternites.html', racine: '',
    description: `De ${avant} maternités en ${premiere} à ${reste} en ${derniere} : la liste de celles qui se sont arrêtées, et la plus proche aujourd'hui.`,
    contenu: `<article class="fiche"><div class="entete"><h1>Les maternités arrêtées depuis ${premiere}</h1><p class="resume">La France comptait ${avant} maternités fin ${premiere} et ${reste} fin ${derniere}. Pour chacune de celles qui se sont arrêtées, où aller aujourd'hui.</p><p class="gestes"><a class="fort" href="./">Trouver une maternité près de chez moi</a><a href="mouvements.html">Ce qui a ouvert ou fermé en un an</a></p></div>
<div class="corps"><div class="col"><section><h2>Année par année</h2><table><thead><tr><th>Au 31 décembre</th><th class="nb">Maternités</th><th class="nb">Arrêts dans l'année</th></tr></thead><tbody>${comptes.map(([a, n], i) => `<tr><td>${a}</td><td class="nb">${n}</td><td class="nb">${i ? fermees.filter((m) => m.annee === a).length : ''}</td></tr>`).join('')}</tbody></table></section></div>
<div class="col"><section><h2>Comment lire cette liste</h2><ul class="simple"><li>Elle vient de la DREES, qui recense chaque année les maternités ayant au moins un lit et un accouchement. Elle s'arrête au 31 décembre ${derniere} : les arrêts plus récents n'y sont pas encore.</li><li>${fermees.length} maternités en sont sorties pour de bon. Pour ${sansAucune} d'entre elles, la commune n'en a plus et aucune n'a ouvert tout près la même année.</li><li>Un arrêt n'est pas toujours une fermeture sèche : plusieurs ont été regroupées dans un hôpital neuf. Un déménagement dans la même commune n'est pas compté.</li>${silencieuses.length ? `<li>${silencieuses.length} gardent leur autorisation au répertoire national sans accouchement déclaré : la carte le signale.</li>` : ''}<li>Les distances sont à vol d'oiseau, la route est plus longue.</li></ul></section></div>
<section class="entier"><h2>Par département</h2><div class="arrets">${parDepartement.map(([d, l]) => `<div><p class="sous-titre">${echapper(d.nom)}</p>${listeArrets(l, '')}</div>`).join('')}</div></section></div>
<div class="pied">Sources : <a href="https://data.drees.solidarites-sante.gouv.fr/explore/dataset/fichier_maternites_112021/">liste des maternités de France</a>, DREES, d'après la statistique annuelle des établissements de santé ; répertoire FINESS, Agence du numérique en santé. Licence Ouverte 2.0.</div></article>`,
  });
}

/** Les ouvertures et fermetures d'une année, dans toute la France. avecPage : les départements qui ont une page. */
export function pageMouvements({ mouvements, services, departements, avecPage }) {
  const { depuis, jusqua, liste: tous } = mouvements; const compter = (l, sens) => l.filter((m) => m.sens === sens).length;
  const solde = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + O.nombre(Math.abs(n));
  const ligne = (nom, l) => `<tr><td>${nom}</td><td class="nb">${O.nombre(compter(l, 'ferme'))}</td><td class="nb">${O.nombre(compter(l, 'ouvre'))}</td><td class="nb">${solde(compter(l, 'ouvre') - compter(l, 'ferme'))}</td></tr>`;
  const tete = (quoi) => `<thead><tr><th>${quoi}</th><th class="nb">Fermés</th><th class="nb">Ouverts</th><th class="nb">Solde</th></tr></thead>`;
  const ligneDe = (d) => ligne(avecPage.has(d.code) ? `<a href="departement/${d.code}.html#mouvements">${echapper(d.nom)}</a>` : echapper(d.nom), tous.filter((m) => m.e.departement === d.code));
  const tiers = Math.ceil(departements.length / 3); const volets = [0, 1, 2].map((i) => departements.slice(i * tiers, (i + 1) * tiers)).filter((l) => l.length);
  const changements = [...services.changements].reverse().filter((c) => c.entre[1] > depuis);
  const releve = SERVICES.map((s) => `${O.nombre(Object.keys(services.actuels[s.cle] ?? {}).length)} ${s.cle === 'urgences' ? 'services d\'urgences' : 'maternités'}`).join(' et ');
  const desServices = `<section><h2>Urgences et maternités</h2><p class="chapeau">${releve} en activité au ${O.date(services.instantane)}. Le répertoire ne dit pas quand un service s'arrête : l'atlas compare sa liste d'un mois à l'autre, depuis le ${O.date(services.debut)}.</p>${changements.length
    ? `<ul class="simple">${changements.map((c) => `<li><b>${c.sens === 'ferme' ? 'N\'y figure plus' : 'Nouveau'}</b> : ${c.service === 'urgences' ? 'urgences' : 'maternité'}, ${echapper(c.nom)} <small>· ${echapper(c.commune)} (${c.departement}) · entre le ${O.date(c.entre[0])} et le ${O.date(c.entre[1])}</small></li>`).join('')}</ul>` : '<p>Aucun changement depuis le début du relevé.</p>'}</section>`;
  return page({
    titrePage: 'Pharmacies, EHPAD, centres de santé : ce qui a ouvert ou fermé | L\'atlas des soins', adresse: 'mouvements.html', racine: '', flux: 'france',
    description: `Les ouvertures et fermetures de pharmacies, laboratoires, centres de santé et EHPAD en France, département par département, du ${O.date(depuis)} au ${O.date(jusqua)}.`,
    contenu: `<article class="fiche"><div class="entete"><h1>Ce qui a ouvert ou fermé en un an</h1><p class="resume">Du ${O.date(depuis)} au ${O.date(jusqua)}, d'après le répertoire national des établissements de santé. Mis à jour chaque mois.</p><p class="gestes"><a class="fort" href="donnees/mouvements.csv" download>Télécharger la liste (CSV)</a><a href="maternites.html">Les maternités depuis 2013</a><a href="flux/france.xml">Suivre (flux)</a><a href="./">Chercher près de chez moi</a></p></div>
<div class="corps"><div class="col"><section><h2>En France</h2><table>${tete('Type')}<tbody>${SUIVIS.map((s) => ligne(s.nom, tous.filter((m) => m.type === s.cle))).join('')}</tbody></table><p class="legende-jauge">${PRUDENCE} ${O.nombre(mouvements.remplaces)} fermetures ont été écartées pour cette raison.</p></section></div>
<div class="col">${desServices}</div>
<section class="entier"><h2>Par département</h2><div class="volets">${volets.map((l) => `<table>${tete('Département')}<tbody>${l.map(ligneDe).join('')}</tbody></table>`).join('')}</div></section></div>
<div class="pied">Source : répertoire FINESS, Agence du numérique en santé, instantané du ${O.date(jusqua)}. Licence Ouverte 2.0 : ces chiffres peuvent être repris en citant la source. <a href="./#a-propos">En savoir plus</a></div></article>`,
  });
}

/** Le sommaire des départements. */
export function pageDepartements({ departements }) {
  return page({
    titrePage: 'Hôpitaux, cliniques, urgences et maternités par département | L\'atlas des soins', adresse: 'departements.html', racine: '',
    description: 'Tous les établissements de soins de France, département par département : hôpitaux, cliniques, urgences, maternités, avec une fiche pour chacun.',
    contenu: `<article class="fiche"><div class="entete"><h1>Les établissements de soins par département</h1><p class="resume">Hôpitaux, cliniques, urgences, maternités : une fiche pour chacun, avec ses coordonnées, ses activités et sa certification.</p><p class="gestes"><a class="fort" href="./">Chercher près de chez moi</a><a href="mouvements.html">Ce qui a ouvert ou fermé</a></p></div>
<div class="corps seule sommaire"><ul class="simple">${departements.map((d) => `<li><a href="departement/${d.code}.html">${echapper(d.nom)}</a> <small>(${d.code}) · ${O.nombre(d.pages)} établissements</small></li>`).join('')}</ul></div></article>`,
  });
}

export function plan(adresses, date) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adresses.map((a) => `<url><loc>${F.SITE}${a}</loc><lastmod>${date}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}
