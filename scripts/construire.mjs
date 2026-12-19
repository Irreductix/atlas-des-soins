// Fabrique les données de l'atlas à partir des fichiers publics :
//   node scripts/construire.mjs --finess <dossier> --has <valeurs.csv> --ehpad <dossier> --communes <fichiers> --sortie site/donnees --pages site
// <dossier> de --finess contient etablissements.csv, activites.csv et structures-resume.json, produits par referentiels-sante.
// Écrit france.json (les départements), departements/<code>.json (les établissements de chacun),
// fiches/<code>/<finess>.json (autorisations, activité, qualité), recherche.json (les établissements de soins),
// index/<xx>.json (tous les autres, par premières lettres), communes/<xx>.json, et les pages lisibles sans la carte.

import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BESOINS, besoinsDe } from '../src/besoins.mjs';
import { lirePrix, prixAffiche } from '../src/ehpad.mjs';
import { FAMILLES } from '../src/familles.mjs';
import { COLONNES_POINT, SOINS, etablissementDeLigne, lireActivites, lireCsv, pointDe, regrouperAutorisations } from '../src/finess.mjs';
import { lireValeurs, qualiteDe } from '../src/has.mjs';
import { logoDe } from '../src/logos.mjs';
import { pageDepartement, pageDepartements, pageEtablissement, plan } from '../src/pages.mjs';

const O = globalThis.AtlasOutils; const F = globalThis.AtlasFiche;

// Territoires proposés en raccourci sur la carte : hors de l'Hexagone, on ne les trouve pas en déplaçant la vue.
const TERRITOIRES = { 971: 'Guadeloupe', 972: 'Martinique', 973: 'Guyane', 974: 'La Réunion', 975: 'Saint-Pierre-et-Miquelon', 976: 'Mayotte', 977: 'Saint-Barthélemy', 978: 'Saint-Martin', 986: 'Wallis-et-Futuna' };

/**
 * @param {{ finess: string, has?: string, ehpad?: string, communes?: string[], sortie: string, pages?: string, journal?: (m: string) => void }} options
 */
export async function construire({ finess, has, ehpad, communes = [], sortie, pages, journal = () => {} }) {
  journal('lecture des activités…');
  const { soins, autorisations } = await lireActivites(join(finess, 'activites.csv'));
  journal(`${autorisations.size} établissements avec des autorisations`);

  const qualite = has ? await lireValeurs(has) : new Map();
  if (has) journal(`${qualite.size} établissements dans la base de la HAS`);

  const prix = ehpad ? await lirePrix(ehpad) : new Map();
  if (ehpad) journal(`${prix.size} établissements avec des prix`);

  const departements = new Map(); const rattaches = new Map(); const parFiness = new Map();
  for await (const ligne of lireCsv(join(finess, 'etablissements.csv'))) {
    const e = etablissementDeLigne(ligne, soins.get(ligne.finess_et));
    if (!e || !/^(\d\d|2[AB]|9[78]\d)$/.test(e.departement)) continue;
    if (!departements.has(e.departement)) departements.set(e.departement, []);
    departements.get(e.departement).push(e);
    parFiness.set(e.finess, e);
    if (e.porteuse && e.porteuse !== e.finess) { if (!rattaches.has(e.porteuse)) rattaches.set(e.porteuse, []); rattaches.get(e.porteuse).push(e); }
  }

  rmSync(sortie, { recursive: true, force: true });
  mkdirSync(join(sortie, 'departements'), { recursive: true });
  const index = new Map(); const parBesoin = Object.fromEntries(BESOINS.map((b) => [b.cle, 0])); const aMettreEnPage = [];
  const resume = []; const recherche = []; let fiches = 0; let total = 0; let sansPosition = 0;
  for (const [code, etablissements] of [...departements].sort((a, b) => a[0].padStart(3, '0').localeCompare(b[0].padStart(3, '0')))) {
    etablissements.sort((a, b) => a.famille - b.famille || a.nom.localeCompare(b.nom, 'fr'));
    const dossier = join(sortie, 'fiches', code); let dossierCree = false;
    const points = []; const fichesDuDepartement = new Map();
    for (const e of etablissements) {
      const fiche = ficheDe(e, autorisations.get(e.finess), rattaches.get(e.finess), qualiteDe(qualite.get(e.finess)), logoDe(e), prix.get(e.finess));
      const detail = Boolean(fiche.autorisations || fiche.rattaches || fiche.qualite || fiche.logo || fiche.prix);
      // Les établissements de soins ont leur page et se cherchent dans toute la France d'un seul fichier ; les autres, par morceaux.
      const soigne = e.latitude !== null && (e.soins.length > 0 || Boolean(fiche.qualite) || e.famille <= 1);
      e.besoins = besoinsDe(e, autorisations.get(e.finess), fiche.qualite); Object.assign(e, prixAffiche(fiche.prix));
      for (const b of e.besoins) parBesoin[b]++;
      if (detail) {
        if (!dossierCree) { mkdirSync(dossier, { recursive: true }); dossierCree = true; }
        writeFileSync(join(dossier, `${e.finess}.json`), JSON.stringify(fiche));
        fiches++;
      }
      points.push(pointDe(e, soigne ? 2 : detail ? 1 : 0)); fichesDuDepartement.set(e.finess, fiche);
      if (e.latitude === null) sansPosition++;
      if (!soigne) ranger(index, `${e.nom} ${e.commune.replace(/ CEDEX.*$/i, '')}`, [e.finess, e.nom, e.commune, code, e.famille]);
      if (soigne) recherche.push([e.finess, e.nom, e.commune, code, e.famille, Math.round(e.latitude * 1e4) / 1e4, Math.round(e.longitude * 1e4) / 1e4]);
    }
    writeFileSync(join(sortie, 'departements', `${code}.json`), JSON.stringify({ colonnes: COLONNES_POINT, lignes: points }));
    if (pages) aMettreEnPage.push({ code, points, fiches: fichesDuDepartement });
    const places = etablissements.filter((e) => e.latitude !== null);
    const lat = places.map((e) => e.latitude).sort((a, b) => a - b); const lon = places.map((e) => e.longitude).sort((a, b) => a - b);
    // L'emprise écarte le centième des points les plus excentrés : une adresse mal placée ne doit pas étirer le département.
    const borne = (t, p) => t[Math.min(t.length - 1, Math.max(0, Math.round(p * (t.length - 1))))];
    const parFamille = FAMILLES.map((f, i) => etablissements.filter((e) => e.famille === i).length);
    resume.push({ code, nom: etablissements.find((e) => e.departementLibelle)?.departementLibelle || TERRITOIRES[code] || code, n: etablissements.length, familles: parFamille,
      boite: places.length ? [borne(lat, 0.005), borne(lon, 0.005), borne(lat, 0.995), borne(lon, 0.995)].map((v) => Math.round(v * 1e4) / 1e4) : null,
      centre: places.length ? [borne(lat, 0.5), borne(lon, 0.5)].map((v) => Math.round(v * 1e4) / 1e4) : null, territoire: TERRITOIRES[code] ? 1 : 0 });
    total += etablissements.length;
  }

  ecrireMorceaux(join(sortie, 'index'), index);
  const lesCommunes = lireCommunes(communes);
  if (lesCommunes.size) ecrireMorceaux(join(sortie, 'communes'), lesCommunes);

  const source = existsSync(join(finess, 'structures-resume.json')) ? JSON.parse(readFileSync(join(finess, 'structures-resume.json'), 'utf8')) : {};
  const france = {
    genere: new Date().toISOString().slice(0, 10), instantane: (source.generatedAt || '').slice(0, 10), qualite: Boolean(has),
    etablissements: total, fiches, sansPosition,
    familles: FAMILLES.map((f) => ({ cle: f.cle, nom: f.nom })), soins: Object.fromEntries(Object.entries(SOINS).map(([k, v]) => [k, v.nom])),
    besoins: BESOINS.map(({ cle, groupe, nom, alerte, note }) => ({ cle, groupe, nom, alerte, note, n: parBesoin[cle] })).filter((b) => b.n),
    index: Object.fromEntries([...index].map(([m, l]) => [m, l.length])), communes: lesCommunes.size > 0, prix: prix.size > 0,
    departements: resume,
  };
  if (pages) journal(`${ecrirePages(pages, aMettreEnPage, france)} pages`);
  writeFileSync(join(sortie, 'france.json'), JSON.stringify(france));
  recherche.sort((a, b) => a[4] - b[4] || a[1].localeCompare(b[1], 'fr'));
  writeFileSync(join(sortie, 'recherche.json'), JSON.stringify(recherche));
  journal(`${total} établissements dans ${resume.length} départements ; ${fiches} fiches détaillées ; ${recherche.length} établissements dans la recherche nationale ; ${sansPosition} sans position`);
  return france;
}

/** Ce que la fiche d'un établissement ajoute à la ligne de son département. */
export function ficheDe(e, autorisations, rattaches, qualite, logo, prix) {
  const fiche = { finess: e.finess, siret: e.siret || '', ouverture: e.ouverture || '', premiereAutorisation: e.premiereAutorisation || '', ejFiness: e.ejFiness || '', maj: e.maj || '', positionCalculee: e.positionCalculee ? 1 : 0 };
  if (autorisations?.length) fiche.autorisations = regrouperAutorisations(autorisations);
  if (rattaches?.length) fiche.rattaches = rattaches.map((r) => ({ finess: r.finess, nom: r.nom, commune: r.commune, departement: r.departement })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  if (qualite) fiche.qualite = qualite;
  if (logo) fiche.logo = logo;
  if (prix) fiche.prix = prix;
  return fiche;
}

/** Range une ligne dans tous les morceaux d'index où sa désignation peut être cherchée. */
function ranger(index, designation, ligne) {
  for (const m of O.morceaux(designation)) { if (!index.has(m)) index.set(m, []); index.get(m).push(ligne); }
}

function ecrireMorceaux(dossier, index) {
  mkdirSync(dossier, { recursive: true });
  for (const [m, lignes] of index) writeFileSync(join(dossier, `${m}.json`), JSON.stringify(lignes));
}

/** Ce territoire porte un nom que ses deux communes n'ont pas : on l'ajoute pour qu'il se trouve. */
const nomDeCommune = (c) => (c.codeDepartement === '975' ? `${c.nom} (Saint-Pierre-et-Miquelon)` : c.nom);

/** Les communes de geo.api.gouv.fr, des plus peuplées aux moins peuplées, rangées par premières lettres et débuts de code postal. */
function lireCommunes(fichiers) {
  const index = new Map();
  const communes = fichiers.flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))).filter((c) => c.centre && c.codesPostaux?.length).sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
  for (const c of communes) {
    const [longitude, latitude] = c.centre.coordinates; const nom = nomDeCommune(c);
    ranger(index, `${nom} ${[...new Set(c.codesPostaux.map((p) => p.slice(0, 2)))].join(' ')}`, [nom, c.codesPostaux.join(' '), latitude, longitude, c.codeDepartement]);
  }
  return index;
}

/** Écrit une page par établissement de soins, une par département, le sommaire et le plan du site. Rend leur nombre. */
function ecrirePages(dossier, departements, france) {
  for (const d of ['etablissement', 'departement']) { rmSync(join(dossier, d), { recursive: true, force: true }); mkdirSync(join(dossier, d), { recursive: true }); }
  const c = Object.fromEntries(COLONNES_POINT.map((nom, i) => [nom, i])); const adresses = ['', 'departements.html']; const sommaire = [];
  const lus = departements.map(({ code, points, fiches }) => ({ code, fiches, nom: france.departements.find((d) => d.code === code).nom, etablissements: points.map((l) => O.depuisLigne(c, l, code)) }));
  const avecPage = new Set(lus.flatMap((d) => d.etablissements.filter((e) => e.page).map((e) => e.finess)));
  for (const { code, nom, etablissements, fiches } of lus) {
    const dePage = etablissements.filter((e) => e.page); if (!dePage.length) continue;
    for (const e of dePage) {
      writeFileSync(join(dossier, 'etablissement', `${e.finess}.html`), pageEtablissement({ e, detail: fiches.get(e.finess), france, departement: nom, voisins: F.voisins(e, etablissements), avecPage }));
      adresses.push(`etablissement/${e.finess}.html`);
    }
    writeFileSync(join(dossier, 'departement', `${code}.html`), pageDepartement({ code, nom, etablissements: dePage, france }));
    adresses.push(`departement/${code}.html`); sommaire.push({ code, nom, pages: dePage.length });
  }
  writeFileSync(join(dossier, 'departements.html'), pageDepartements({ departements: sommaire }));
  writeFileSync(join(dossier, 'sitemap.xml'), plan(adresses, france.genere));
  return adresses.length;
}

function option(arguments_, nom) {
  const rang = arguments_.indexOf(nom);
  return rang >= 0 ? arguments_[rang + 1] : undefined;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const arguments_ = process.argv.slice(2);
  const finess = option(arguments_, '--finess'); const sortie = option(arguments_, '--sortie') ?? 'site/donnees';
  if (!finess) { console.error('usage : node scripts/construire.mjs --finess <dossier> [--has <valeurs.csv>] [--ehpad <dossier>] [--communes <a.json,b.json>] [--sortie site/donnees] [--pages site]'); process.exit(2); }
  await construire({ finess, has: option(arguments_, '--has'), ehpad: option(arguments_, '--ehpad'), communes: option(arguments_, '--communes')?.split(','), pages: option(arguments_, '--pages'), sortie, journal: (m) => console.error(m) });
}
