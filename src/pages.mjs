// Les pages que les moteurs de recherche peuvent lire : une par établissement de soins, une par département, et leur plan.
// Elles reprennent la fiche de la carte, sans dépendre d'un script pour s'afficher.

import '../site/outils.js';
import '../site/fiche.js';

const O = globalThis.AtlasOutils; const F = globalThis.AtlasFiche;
const { echapper, titre } = O;

const TETE = `<svg class="marque-atlas" viewBox="0 0 96 96" aria-hidden="true" focusable="false"><path fill="var(--e)" fill-rule="evenodd" d="M18 6H78V44L48 74L18 44ZM42.6 18L53.4 18L53.4 27.6L63 27.6L63 38.4L53.4 38.4L53.4 48L42.6 48L42.6 38.4L33 38.4L33 27.6L42.6 27.6Z"/><path fill="var(--signal)" d="M12 48L48 84L84 48V62L48 96L12 62Z"/></svg><span class="mot">L'atlas <b>des soins</b></span>`;

/** L'habillage commun. racine : chemin relatif vers la racine du site ; adresse : chemin de la page depuis cette racine. */
function page({ titrePage, description, adresse, racine, contenu, donnees }) {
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
<link rel="stylesheet" href="${racine}style.css">
${donnees ? `<script type="application/ld+json">${JSON.stringify(donnees).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body class="page">
<header class="nuit">
  <a class="marque" href="${racine || './'}" aria-label="L'atlas des soins, la carte"><span class="logo-atlas">${TETE}</span></a>
  <nav class="liens"><a href="${racine || './'}">La carte</a><a href="${racine}departements.html">Par département</a><a href="${racine || './'}#a-propos">À propos</a></nav>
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
export function pageDepartement({ code, nom, etablissements, france }) {
  const tries = [...etablissements].sort((a, b) => commune(a).localeCompare(commune(b), 'fr') || a.famille - b.famille || a.nom.localeCompare(b.nom, 'fr'));
  const lien = (e) => `<a href="../etablissement/${e.finess}.html">${echapper(titre(e.nom))}</a>`;
  const sections = TITRES_BESOINS.map(([cle, intitule]) => [intitule, tries.filter((e) => e.besoins.includes(cle))]).filter(([, l]) => l.length)
    .map(([intitule, l]) => `<section><h2>${intitule}</h2><ul class="simple">${l.map((e) => `<li>${lien(e)} <small>· ${echapper(commune(e))}${e.telephone ? ' · ' + F.appeler(e) : ''}</small></li>`).join('')}</ul></section>`).join('');
  const tous = `<section><h2>Tous les établissements de soins</h2><table class="annuaire"><thead><tr><th>Commune</th><th>Établissement</th><th>Soins</th></tr></thead><tbody>${tries.map((e) => `<tr><td>${echapper(commune(e))}</td><td>${lien(e)}</td><td>${echapper(liste(e.soins.map((s) => france.soins[s]))) || echapper(e.categorie)}</td></tr>`).join('')}</tbody></table></section>`;
  return page({
    titrePage: `${nom} : hôpitaux, cliniques, urgences et maternités`, adresse: `departement/${code}.html`, racine: '../',
    description: `Les ${tries.length} établissements de soins du département ${nom} (${code}) : hôpitaux, cliniques, urgences, maternités, avec leurs coordonnées, leurs activités et leur certification.`,
    contenu: `<p class="fil"><a href="../departements.html">France</a></p>\n<article class="fiche"><div class="entete"><h1>${echapper(nom)} : hôpitaux, cliniques, urgences et maternités</h1><p class="resume">${O.nombre(tries.length)} établissements de soins. Les pharmacies, laboratoires, EHPAD et structures sociales se trouvent sur la carte.</p><p class="gestes"><a class="fort" href="../">Chercher près de chez moi</a></p></div>
<div class="corps"><div class="col large">${tous}</div><div class="col">${sections}</div></div><div class="pied">Source : répertoire FINESS, Agence du numérique en santé, instantané du ${O.date(france.instantane)}. <a href="../#a-propos">En savoir plus</a></div></article>`,
  });
}

/** Le sommaire des départements. */
export function pageDepartements({ departements }) {
  return page({
    titrePage: 'Hôpitaux, cliniques, urgences et maternités par département | L\'atlas des soins', adresse: 'departements.html', racine: '',
    description: 'Tous les établissements de soins de France, département par département : hôpitaux, cliniques, urgences, maternités, avec une fiche pour chacun.',
    contenu: `<article class="fiche"><div class="entete"><h1>Les établissements de soins par département</h1><p class="resume">Hôpitaux, cliniques, urgences, maternités : une fiche pour chacun, avec ses coordonnées, ses activités et sa certification.</p><p class="gestes"><a class="fort" href="./">Chercher près de chez moi</a></p></div>
<div class="corps seule sommaire"><ul class="simple">${departements.map((d) => `<li><a href="departement/${d.code}.html">${echapper(d.nom)}</a> <small>(${d.code}) · ${O.nombre(d.pages)} établissements</small></li>`).join('')}</ul></div></article>`,
  });
}

export function plan(adresses, date) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adresses.map((a) => `<url><loc>${F.SITE}${a}</loc><lastmod>${date}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}
