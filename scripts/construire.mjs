// Fabrique les données de l'atlas à partir des fichiers publics :
//   node scripts/construire.mjs --finess <dossier> --has <valeurs.csv> --ehpad <dossier> --communes <fichiers> --ameli <dossier> --positions <positions.csv>
//     --essms <essms.xlsx> --acceslibre <acceslibre.csv> --maternites <maternites.csv> --avant <services.json> --sortie site/donnees --pages site
// <dossier> de --finess contient etablissements.csv, activites.csv et structures-resume.json, produits par referentiels-sante.
// Écrit france.json (les départements), departements/<code>.json (les établissements de chacun),
// fiches/<code>/<finess>.json (autorisations, activité, qualité), recherche.json (les établissements de soins),
// index/<xx>.json (tous les autres, par premières lettres), communes/<xx>.json, cabinets/<metier>/<code>.json,
// services.json (le relevé des urgences et maternités, relu la fois suivante par --avant), et les pages lisibles sans la carte.

import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { lireAcceslibre } from '../src/acceslibre.mjs';
import { fluxAtom, nouvellesDe } from '../src/flux.mjs';
import { lireMaternites, releverMaternites } from '../src/maternites.mjs';
import { BESOINS, besoinsDe } from '../src/besoins.mjs';
import { departementDe, PROFESSIONS, completerTelephones, lireCabinets, lireCentres } from '../src/cabinets.mjs';
import { lirePrix, prixAffiche } from '../src/ehpad.mjs';
import { lireEvaluations } from '../src/essms.mjs';
import { FAMILLES } from '../src/familles.mjs';
import { COLONNES_POINT, SOINS, etablissementDeLigne, existenceDeLigne, lireActivites, lireCsv, pointDe, regrouperAutorisations } from '../src/finess.mjs';
import { lireValeurs, qualiteDe } from '../src/has.mjs';
import { logoDe } from '../src/logos.mjs';
import { SERVICES, mouvementsDe, releverServices } from '../src/mouvements.mjs';
import { adresseLisible, communeLisible, nomLisible } from '../src/noms.mjs';
import { pageDepartement, pageDepartements, pageEtablissement, pageMaternites, pageMouvements, plan } from '../src/pages.mjs';
import { lirePositions } from '../src/positions.mjs';

const O = globalThis.AtlasOutils; const F = globalThis.AtlasFiche;

// Territoires proposés en raccourci sur la carte : hors de l'Hexagone, on ne les trouve pas en déplaçant la vue.
const TERRITOIRES = { 971: 'Guadeloupe', 972: 'Martinique', 973: 'Guyane', 974: 'La Réunion', 975: 'Saint-Pierre-et-Miquelon', 976: 'Mayotte', 977: 'Saint-Barthélemy', 978: 'Saint-Martin', 986: 'Wallis-et-Futuna' };

/**
 * @param {{ finess: string, has?: string, ehpad?: string, communes?: string[], ameli?: string, positions?: string, essms?: string, acceslibre?: string, maternites?: string, avant?: string, sortie: string, pages?: string, journal?: (m: string) => void }} options
 */
export async function construire({ finess, has, ehpad, communes = [], ameli, positions, essms, acceslibre, maternites, avant, sortie, pages, journal = () => {} }) {
  const source = existsSync(join(finess, 'structures-resume.json')) ? JSON.parse(readFileSync(join(finess, 'structures-resume.json'), 'utf8')) : {};
  const genere = new Date().toISOString().slice(0, 10); const instantane = (source.generatedAt || '').slice(0, 10);
  // Lu avant d'effacer la sortie : le relevé précédent peut s'y trouver.
  const servicesAvant = avant && existsSync(avant) ? JSON.parse(readFileSync(avant, 'utf8')) : null;
  const listeCommunes = communes.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')));
  journal('lecture des activités…');
  const { soins, autorisations } = await lireActivites(join(finess, 'activites.csv'));
  journal(`${autorisations.size} établissements avec des autorisations`);

  const qualite = has ? await lireValeurs(has) : new Map();
  if (has) journal(`${qualite.size} établissements dans la base de la HAS`);

  const prix = ehpad ? await lirePrix(ehpad) : new Map();
  if (ehpad) journal(`${prix.size} établissements avec des prix`);

  const evaluations = essms ? lireEvaluations(essms) : new Map();
  if (essms) journal(`${evaluations.size} évaluations d'établissements sociaux et médico-sociaux`);

  const departements = new Map(); const rattaches = new Map(); const parFiness = new Map(); const existences = [];
  for await (const ligne of lireCsv(join(finess, 'etablissements.csv'))) {
    existences.push(existenceDeLigne(ligne));
    const e = etablissementDeLigne(ligne, soins.get(ligne.finess_et));
    if (!e || !/^(\d\d|2[AB]|9[78]\d)$/.test(e.departement)) continue;
    if (!departements.has(e.departement)) departements.set(e.departement, []);
    departements.get(e.departement).push(e);
    parFiness.set(e.finess, e);
    if (e.porteuse && e.porteuse !== e.finess) { if (!rattaches.has(e.porteuse)) rattaches.set(e.porteuse, []); rattaches.get(e.porteuse).push(e); }
  }

  const tous = [...departements.values()].flat();
  const acces = acceslibre ? await lireAcceslibre(acceslibre, tous) : new Map();
  if (acceslibre) journal(`${acces.size} établissements dont l'accès est décrit`);
  const cabinets = ameli ? await lireCabinets(ameli, lirePositions(positions), centreDe(listeCommunes)) : null;
  if (cabinets) {
    journal(`${cabinets.professionnels} professionnels en cabinet, dont ${cabinets.approches} placés au centre de leur commune ; ${cabinets.sansPosition} sans commune reconnue, ${cabinets.hospitaliers} internes et remplaçants écartés`);
    journal(`${completerTelephones(tous, cabinets.telephones, await lireCentres(ameli))} téléphones ajoutés`);
  }
  // Les rapprochements ci-dessus et les logos se font sur les noms du répertoire ; ensuite, on les rend lisibles.
  const nomOfficiel = new Map(listeCommunes.map((c) => [c.code, c.nom.replace(/^(Paris|Lyon|Marseille) .*Arrondissement$/, '$1')]));
  const communeDe = (e) => { const nom = (e.codeInsee && nomOfficiel.get(e.codeInsee)) || communeLisible(e.commune); const cedex = / CEDEX.*$/i.exec(e.commune); return nom + (cedex ? O.titre(cedex[0].trim()).replace(/^/, ' ') : ''); };
  for (const e of tous) { e.logo = logoDe(e); Object.assign(e, { brut: e.nom, nom: nomLisible(e.nom), ej: nomLisible(e.ej), adresse: adresseLisible(e.adresse), commune: communeDe(e) }); }
  for (const e of existences) Object.assign(e, { nom: nomLisible(e.nom), commune: communeDe(e).replace(/ Cedex.*$/i, '') });

  rmSync(sortie, { recursive: true, force: true });
  mkdirSync(join(sortie, 'departements'), { recursive: true });
  const index = new Map(); const parBesoin = Object.fromEntries(BESOINS.map((b) => [b.cle, 0])); const parClasse = {}; const parAcces = {}; const aMettreEnPage = [];
  const resume = []; const recherche = []; let fiches = 0; let total = 0; let sansPosition = 0;
  for (const [code, etablissements] of [...departements].sort((a, b) => a[0].padStart(3, '0').localeCompare(b[0].padStart(3, '0')))) {
    etablissements.sort((a, b) => a.famille - b.famille || a.nom.localeCompare(b.nom, 'fr'));
    const dossier = join(sortie, 'fiches', code); let dossierCree = false;
    const points = []; const fichesDuDepartement = new Map();
    for (const e of etablissements) {
      const fiche = ficheDe(e, autorisations.get(e.finess), rattaches.get(e.finess), qualiteDe(qualite.get(e.finess)), e.logo, prix.get(e.finess));
      const evaluation = evaluations.get(e.finess); if (evaluation) { fiche.evaluation = evaluation; e.classe = evaluation.classe; }
      const entree = acces.get(e.finess); if (entree) { fiche.acces = entree.lignes; e.acces = entree.marche + 1; }
      if (e.telephoneAmeli) fiche.telephoneAmeli = 1;
      const detail = Boolean(fiche.autorisations || fiche.rattaches || fiche.qualite || fiche.logo || fiche.prix || fiche.evaluation || fiche.acces || fiche.telephoneAmeli);
      // Les établissements de soins ont leur page et se cherchent dans toute la France d'un seul fichier ; les autres, par morceaux.
      const soigne = e.latitude !== null && (e.soins.length > 0 || Boolean(fiche.qualite) || e.famille <= 1);
      e.besoins = besoinsDe(e, autorisations.get(e.finess), fiche.qualite); Object.assign(e, prixAffiche(fiche.prix));
      for (const b of e.besoins) { parBesoin[b]++; if (e.classe) parClasse[b] = (parClasse[b] ?? 0) + 1; if (e.acces === 1) parAcces[b] = (parAcces[b] ?? 0) + 1; }
      if (detail) {
        if (!dossierCree) { mkdirSync(dossier, { recursive: true }); dossierCree = true; }
        writeFileSync(join(dossier, `${e.finess}.json`), JSON.stringify(fiche));
        fiches++;
      }
      points.push(pointDe(e, soigne ? 2 : detail ? 1 : 0)); fichesDuDepartement.set(e.finess, fiche);
      if (e.latitude === null) sansPosition++;
      const commune = e.commune.replace(/ Cedex.*$/i, ''); const autres = autresMots(e);
      if (!soigne) ranger(index, `${e.nom} ${e.brut} ${commune}`, [e.finess, e.nom, commune, code, e.famille, ...(autres ? [autres] : [])]);
      if (soigne) recherche.push([e.finess, e.nom, commune, code, e.famille, ...(autres ? [autres] : [])]);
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
  const lesCommunes = lireCommunes(listeCommunes);
  if (lesCommunes.size) ecrireMorceaux(join(sortie, 'communes'), lesCommunes);

  const metiers = cabinets ? ecrireCabinets(join(sortie, 'cabinets'), cabinets, resume.map((d) => d.code)) : [];
  const seuil = 50; // en dessous, un classement par évaluation ou par accès ne montrerait presque rien
  const besoins = BESOINS.map(({ cle, groupe, nom, alerte, note }) => ({ cle, groupe, nom, alerte, note, n: parBesoin[cle], ...(parClasse[cle] > seuil ? { classes: 1 } : {}), ...(parAcces[cle] > seuil ? { acces: 1 } : {}) })).filter((b) => b.n);
  const services = releverServices(Object.fromEntries(SERVICES.map((s) => [s.cle, tous.filter((e) => (autorisations.get(e.finess) ?? []).some((a) => !a.attente && s.motif(a))).map((e) => ({ ...e, commune: e.commune.replace(/ Cedex.*$/i, '') }))])), instantane || genere, servicesAvant);
  writeFileSync(join(sortie, 'services.json'), JSON.stringify(services));
  let naissances = null;
  if (maternites) {
    const connus = new Map(existences.map((e) => [e.finess, e])); const centre = new Map(listeCommunes.filter((c) => c.centre).map((c) => [c.code, c]));
    const lieuDe = (m) => {
      const e = connus.get(m.finess); const c = centre.get(m.insee); const place = e && e.latitude !== null ? [e.latitude, e.longitude] : c ? [c.centre.coordinates[1], c.centre.coordinates[0]] : [null, null];
      return { nom: e?.nom ?? nomLisible(m.nom), commune: e?.commune || c?.nom || communeLisible(m.commune), departement: e?.departement ?? m.insee.slice(0, 2), latitude: place[0], longitude: place[1] };
    };
    naissances = releverMaternites(await lireMaternites(maternites), lieuDe, tous.filter((e) => e.besoins.includes('maternite')));
    writeFileSync(join(sortie, 'maternites.json'), JSON.stringify(naissances));
    journal(`${naissances.fermees.length} maternités arrêtées depuis ${naissances.comptes[0][0]} ; ${naissances.silencieuses.length} encore autorisées sans accouchement déclaré fin ${naissances.derniere}`);
  }
  const mouvements = mouvementsDe(existences, instantane || genere);
  writeFileSync(join(sortie, 'mouvements.csv'), '\ufeffsens;type;date;finess;nom;commune;departement\n' + mouvements.liste.map((m) => [m.sens === 'ouvre' ? 'ouverture' : 'fermeture', m.type, m.date, m.e.finess, m.e.nom.replace(/[;"]/g, ' '), m.e.commune, m.e.departement].join(';')).join('\n') + '\n');
  journal(`${mouvements.liste.length} ouvertures et fermetures depuis le ${mouvements.depuis} ; ${mouvements.remplaces} remplacements écartés`);

  const france = {
    genere, instantane, qualite: Boolean(has),
    etablissements: total, fiches, sansPosition,
    familles: FAMILLES.map((f) => ({ cle: f.cle, nom: f.nom })), soins: Object.fromEntries(Object.entries(SOINS).map(([k, v]) => [k, v.nom])),
    besoins: [...besoins.filter((b) => b.groupe === 'Tout de suite'), ...metiers.filter((m) => /cabinet/.test(m.groupe)), ...besoins.filter((b) => b.groupe !== 'Tout de suite'), ...metiers.filter((m) => !/cabinet/.test(m.groupe))],
    professionnels: cabinets?.professionnels ?? 0, evaluations: evaluations.size, acces: acces.size,
    index: Object.fromEntries([...index].map(([m, l]) => [m, l.length])), communes: lesCommunes.size > 0, prix: prix.size > 0, maternites: Boolean(naissances),
    departements: resume,
  };
  if (pages) journal(`${ecrirePages(pages, aMettreEnPage, france, mouvements, services, naissances)} pages`);
  writeFileSync(join(sortie, 'france.json'), JSON.stringify(france));
  recherche.sort((a, b) => a[4] - b[4] || a[1].localeCompare(b[1], 'fr'));
  writeFileSync(join(sortie, 'recherche.json'), JSON.stringify(recherche));
  journal(`${total} établissements dans ${resume.length} départements ; ${fiches} fiches détaillées ; ${recherche.length} établissements dans la recherche nationale ; ${sansPosition} sans position`);
  return france;
}

/** Les mots du nom d'origine que le nom lisible n'a plus : on peut encore les chercher. */
function autresMots(e) {
  const connus = O.simple(e.nom); return [...new Set(O.mots(e.brut))].filter((m) => m.length > 2 && !connus.includes(m)).join(' ');
}

/** Le centre d'une commune d'après son code postal et son nom, ou par son nom seul dans le même département (codes Cedex). */
function centreDe(communes) {
  const cle = (nom) => O.mots(nom).map((m) => (m === 'st' ? 'saint' : m === 'ste' ? 'sainte' : m)).filter((m) => !/^(cedex|\d+|arrondissement|\d+e)$/.test(m)).join(' ');
  const parCode = new Map(); const parNom = new Map();
  for (const c of communes) {
    if (!c.centre) continue;
    const place = [c.centre.coordinates[1], c.centre.coordinates[0]];
    for (const p of c.codesPostaux ?? []) { if (!parCode.has(p)) parCode.set(p, []); parCode.get(p).push({ nom: cle(c.nom), place }); parNom.set(departementDe(p) + cle(c.nom), place); }
  }
  return (codePostal, ville) => {
    const possibles = parCode.get(codePostal) ?? []; const nom = cle(ville);
    return possibles.find((c) => c.nom === nom)?.place ?? parNom.get(departementDe(codePostal) + nom) ?? (possibles.length === 1 ? possibles[0].place : null);
  };
}

const APPELER = 'L\'annuaire ne dit ni les horaires, ni qui prend de nouveaux patients : appelez avant de venir.';

/** Écrit un fichier par métier et par département, et rend les besoins à proposer. absents : les départements sans fichier. */
function ecrireCabinets(dossier, { metiers }, codes) {
  return PROFESSIONS.map((p) => {
    const departements = metiers.get(p.cle); let n = 0;
    mkdirSync(join(dossier, p.cle), { recursive: true });
    for (const [code, lieux] of departements) { const l = [...lieux.values()]; n += l.reduce((s, x) => s + x[6].length, 0); writeFileSync(join(dossier, p.cle, `${code}.json`), JSON.stringify(l)); }
    return { cle: p.cle, groupe: p.groupe, nom: p.nom, n, cabinet: 1, note: p.societe ? '' : APPELER, absents: codes.filter((c) => !departements.has(c)), ...(p.cle === 'psychiatre' ? { alerte: 'suicide' } : {}), ...(p.secteurs ? { secteurs: 1 } : {}) };
  }).filter((p) => p.n);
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
function lireCommunes(liste) {
  const index = new Map();
  const communes = liste.filter((c) => c.centre && c.codesPostaux?.length).sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
  for (const c of communes) {
    const [longitude, latitude] = c.centre.coordinates; const nom = nomDeCommune(c);
    ranger(index, `${nom} ${[...new Set(c.codesPostaux.map((p) => p.slice(0, 2)))].join(' ')}`, [nom, c.codesPostaux.join(' '), latitude, longitude, c.codeDepartement]);
  }
  return index;
}

/** Écrit une page par établissement de soins, une par département, le sommaire, les ouvertures et fermetures, et le plan du site. Rend leur nombre. */
function ecrirePages(dossier, departements, france, mouvements, services, naissances) {
  for (const d of ['etablissement', 'departement', 'flux']) { rmSync(join(dossier, d), { recursive: true, force: true }); mkdirSync(join(dossier, d), { recursive: true }); }
  const c = Object.fromEntries(COLONNES_POINT.map((nom, i) => [nom, i])); const adresses = ['', 'departements.html', 'mouvements.html', 'feuille.html', ...(naissances ? ['maternites.html'] : [])]; const sommaire = [];
  const lus = departements.map(({ code, points, fiches }) => ({ code, fiches, nom: france.departements.find((d) => d.code === code).nom, etablissements: points.map((l) => O.depuisLigne(c, l, code)) }));
  const avecPage = new Set(lus.flatMap((d) => d.etablissements.filter((e) => e.page).map((e) => e.finess)));
  for (const { code, nom, etablissements, fiches } of lus) {
    const dePage = etablissements.filter((e) => e.page); if (!dePage.length) continue;
    for (const e of dePage) {
      writeFileSync(join(dossier, 'etablissement', `${e.finess}.html`), pageEtablissement({ e, detail: fiches.get(e.finess), france, departement: nom, voisins: F.voisins(e, etablissements), avecPage }));
      adresses.push(`etablissement/${e.finess}.html`);
    }
    writeFileSync(join(dossier, 'departement', `${code}.html`), pageDepartement({ code, nom, etablissements: dePage, france, mouvements: { ...mouvements, liste: mouvements.liste.filter((m) => m.e.departement === code) }, naissances: naissances && { ...naissances, fermees: naissances.fermees.filter((m) => m.departement === code) } }));
    adresses.push(`departement/${code}.html`); sommaire.push({ code, nom, pages: dePage.length });
  }
  writeFileSync(join(dossier, 'departements.html'), pageDepartements({ departements: sommaire }));
  writeFileSync(join(dossier, 'mouvements.html'), pageMouvements({ mouvements, services, departements: france.departements, avecPage: new Set(sommaire.map((d) => d.code)) }));
  if (naissances) writeFileSync(join(dossier, 'maternites.html'), pageMaternites({ naissances, departements: france.departements, avecPage }));
  const nouvelles = nouvellesDe(mouvements, services); const maj = mouvements.jusqua;
  writeFileSync(join(dossier, 'flux', 'france.xml'), fluxAtom({ fichier: 'france', nom: 'France', lien: 'mouvements.html', nouvelles, maj }));
  for (const d of sommaire) writeFileSync(join(dossier, 'flux', `${d.code}.xml`), fluxAtom({ fichier: d.code, nom: d.nom, lien: `departement/${d.code}.html#mouvements`, nouvelles: nouvelles.filter((n) => n.departement === d.code), maj }));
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
  if (!finess) { console.error('usage : node scripts/construire.mjs --finess <dossier> [--has <valeurs.csv>] [--ehpad <dossier>] [--communes <a.json,b.json>] [--ameli <dossier>] [--positions <positions.csv>] [--essms <essms.xlsx>] [--acceslibre <acceslibre.csv>] [--maternites <maternites.csv>] [--avant <services.json>] [--sortie site/donnees] [--pages site]'); process.exit(2); }
  const [ameli, positions, essms, acceslibre, maternites, avant] = ['--ameli', '--positions', '--essms', '--acceslibre', '--maternites', '--avant'].map((o) => option(arguments_, o));
  await construire({ finess, ameli, positions, essms, acceslibre, maternites, avant, has: option(arguments_, '--has'), ehpad: option(arguments_, '--ehpad'), communes: option(arguments_, '--communes')?.split(','), pages: option(arguments_, '--pages'), sortie, journal: (m) => console.error(m) });
}
