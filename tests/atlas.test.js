import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

import { BESOINS, besoinsDe } from '../src/besoins.mjs';
import { lirePrix, prixAffiche, prixDeLigne } from '../src/ehpad.mjs';
import { FAMILLES, rangFamille } from '../src/familles.mjs';
import { autorisationDeLigne, decouper, etablissementDeLigne, regrouperAutorisations, soinDeLigne } from '../src/finess.mjs';
import { VARIABLES, lireValeurs, qualiteDe } from '../src/has.mjs';
import { LOGOS, logoDe } from '../src/logos.mjs';
import { construire } from '../scripts/construire.mjs';

vm.runInThisContext(readFileSync(new URL('../site/outils.js', import.meta.url), 'utf8'));
const O = globalThis.AtlasOutils; const F = globalThis.AtlasFiche;

const ETABLISSEMENTS = ['finess_et', 'finess_ej', 'nom_court', 'nom_long', 'siret', 'categorie', 'categorie_libelle', 'domaine', 'etat', 'date_ouverture', 'date_premiere_autorisation', 'date_fermeture',
  'numero_voie', 'type_voie', 'libelle_voie', 'complement_voie', 'lieu_dit', 'adresse_ligne_4', 'code_postal', 'commune_acheminement', 'departement', 'departement_libelle', 'latitude', 'longitude', 'telephone',
  'ege_porteuse_finess', 'ej_denomination', 'ej_statut_juridique_libelle', 'date_derniere_maj', 'secteur', 'ght_nom', 'ght_role', 'latitude_longitude_origine'];
const ACTIVITES = ['finess_et', 'niveau', 'nature', 'nature_libelle', 'activite', 'activite_libelle', 'modalite_libelle', 'forme_libelle', 'mention_libelle', 'pratique_libelle', 'declaration_libelle', 'mode_fonctionnement_libelle', 'public_libelle', 'type_eml_libelle', 'nb_appareils', 'etat', 'statut', 'date_debut', 'date_fin'];
const ligne = (colonnes, valeurs) => colonnes.map((c) => valeurs[c] ?? '').join(';');
const etab = (v) => Object.fromEntries(ETABLISSEMENTS.map((c) => [c, v[c] ?? '']));

const HOPITAL = { finess_et: '440000271', finess_ej: '440000289', nom_court: 'CHU NANTES HOTEL DIEU', nom_long: 'CHU DE NANTES SITE HOTEL DIEU', siret: '26440013600012', categorie: '101', categorie_libelle: 'Centre hospitalier régional (CHR)', domaine: 'SAN', etat: 'A', date_ouverture: '1967-01-01',
  numero_voie: '1', type_voie: 'PL', libelle_voie: 'ALEXIS RICORDEAU', code_postal: '44093', commune_acheminement: 'NANTES CEDEX 1', departement: '44', departement_libelle: 'Loire-Atlantique', latitude: '47.2117', longitude: '-1.5536', telephone: '0240083333',
  ej_denomination: 'CHU DE NANTES', ej_statut_juridique_libelle: 'Etablissement Public Régional', date_derniere_maj: '2026-10-02T00:00:00', secteur: 'public', ght_nom: 'Loire Atlantique', ght_role: 'S', latitude_longitude_origine: 'source' };
const ANNEXE = { ...HOPITAL, finess_et: '440044428', nom_court: 'AMP BIO CHU NANTES', nom_long: '', latitude: '', longitude: '', ege_porteuse_finess: '440000271', latitude_longitude_origine: '' };
const PHARMACIE = { finess_et: '440012345', finess_ej: '440012344', nom_court: 'PHARMACIE DU PORT', categorie: '620', categorie_libelle: "Pharmacie d'Officine", domaine: 'SAN', etat: 'A', code_postal: '44000', commune_acheminement: 'NANTES', departement: '44', departement_libelle: 'Loire-Atlantique', latitude: '47.21', longitude: '-1.56', secteur: 'privé lucratif', latitude_longitude_origine: 'calcul' };
const EHPAD = { finess_et: '974000011', finess_ej: '974000010', nom_court: 'EHPAD LES ALIZES', categorie: '500', categorie_libelle: "Etablissement d'hébergement pour personnes âgées dépendantes", domaine: 'SOC', etat: 'A', code_postal: '97400', commune_acheminement: 'SAINT DENIS', departement: '974', departement_libelle: 'La Réunion', latitude: '-20.88', longitude: '55.45', secteur: 'public' };
const FERME = { ...PHARMACIE, finess_et: '440099999', etat: 'I', date_fermeture: '2020-01-01' };

const chirurgie = (pratique, forme) => ({ finess_et: '440000271', niveau: 'exercee', nature: 'AMM', activite: 'QA002', activite_libelle: 'Chirurgie', modalite_libelle: 'Adultes', mention_libelle: 'Pas de mention', pratique_libelle: pratique, forme_libelle: forme, declaration_libelle: 'Pas de déclaration', etat: 'A', statut: '1', date_debut: '2024-11-28', date_fin: '2031-11-30' });
const LIGNES_ACTIVITES = [
  chirurgie('Urologie', 'Hospitalisation ambulatoire'), chirurgie('Urologie', 'Hospitalisation à temps complet'), chirurgie('Ophtalmologie', 'Hospitalisation ambulatoire'),
  { finess_et: '440000271', niveau: 'exercee', nature: 'AMF', activite: '14', activite_libelle: "Médecine d'urgence", modalite_libelle: 'SU Structure des urgences', forme_libelle: 'Non saisonnier', etat: 'A', statut: '1', date_debut: '2007-02-20', date_fin: '2023-03-19' },
  { finess_et: '440000271', niveau: 'exercee', nature: 'AASA', activite: 'X', activite_libelle: 'Lactarium', modalite_libelle: 'A usage intérieur', forme_libelle: 'Pas de forme', etat: 'A', statut: '2', date_debut: '2011-12-20', date_fin: '2026-12-19' },
  { finess_et: '440000271', niveau: 'autorisee', nature: 'AMM', activite: 'QA001', activite_libelle: 'Médecine', etat: 'A', statut: '1' },
  { finess_et: '440000271', niveau: 'exercee', nature: 'AMM', activite: 'QA003', activite_libelle: 'Obstétrique', etat: 'I', statut: '1' },
];

test('une ligne d\'activité devient une autorisation lisible, et les autorisations se regroupent par activité', () => {
  assert.equal(soinDeLigne(LIGNES_ACTIVITES[0]), 'chir');
  assert.equal(soinDeLigne(LIGNES_ACTIVITES[3]), 'urg');
  assert.equal(soinDeLigne(LIGNES_ACTIVITES[4]), null, 'une autre activité soumise à autorisation n\'est pas une grande activité de soins');
  assert.equal(soinDeLigne(LIGNES_ACTIVITES[5]), null, 'seules les activités exercées comptent');
  const a = autorisationDeLigne(LIGNES_ACTIVITES[0]);
  assert.deepEqual([a.activite, a.objet, a.formes, a.debut, a.fin, a.attente], ['Chirurgie', 'Adultes, Urologie', ['Hospitalisation ambulatoire'], '2024-11-28', '2031-11-30', false], 'les « Pas de… » disparaissent');
  assert.equal(autorisationDeLigne(LIGNES_ACTIVITES[3]).formes.length, 0, 'le caractère saisonnier n\'est pas un mode de prise en charge');
  assert.equal(autorisationDeLigne(LIGNES_ACTIVITES[4]).attente, true);
  for (const nature of ['ASDR', 'AER']) {
    assert.equal(autorisationDeLigne({ ...LIGNES_ACTIVITES[4], nature }).attente, false, `${nature} : la mise en œuvre n'est pas enregistrée, l'atlas ne dit pas qu'elle manque`);
  }

  const groupes = regrouperAutorisations(LIGNES_ACTIVITES.slice(0, 5).map(autorisationDeLigne));
  assert.deepEqual(groupes.map((g) => g.genre + ':' + g.activite + ':' + g.lignes.length), ['soins:Chirurgie:2', "soins:Médecine d'urgence:1", 'autres:Lactarium:1'], 'les activités de soins d\'abord, les plus fournies en tête');
  assert.deepEqual(groupes[0].lignes[0], { objet: 'Adultes, Urologie', formes: ['Hospitalisation ambulatoire', 'Hospitalisation à temps complet'], debut: '2024-11-28', fin: '2031-11-30', appareils: 0, attente: false }, 'les deux modes de prise en charge d\'une même pratique sont réunis');
});

test('un établissement en activité garde son identité, sa position et sa famille', () => {
  const e = etablissementDeLigne(etab(HOPITAL), ['med', 'chir']);
  assert.deepEqual([e.finess, e.nom, e.adresse, e.latitude, e.longitude, e.famille, e.positionCalculee, e.maj], ['440000271', 'CHU DE NANTES SITE HOTEL DIEU', '1 PL ALEXIS RICORDEAU', 47.2117, -1.5536, 0, false, '2026-10-02']);
  assert.equal(FAMILLES[e.famille].cle, 'hopital');
  assert.equal(etablissementDeLigne(etab(ANNEXE)).latitude, null, 'pas de position inventée');
  assert.equal(etablissementDeLigne(etab(ANNEXE)).nom, 'AMP BIO CHU NANTES', 'le nom court quand le nom long manque');
  assert.equal(etablissementDeLigne(etab(PHARMACIE)).positionCalculee, true);
  assert.equal(etablissementDeLigne(etab(FERME)), null);
  assert.equal(FAMILLES[etablissementDeLigne(etab(PHARMACIE)).famille].cle, 'pharmacie');
  assert.equal(FAMILLES[etablissementDeLigne(etab(EHPAD)).famille].cle, 'age');
  const nord = (codePostal) => etablissementDeLigne(etab({ ...EHPAD, code_postal: codePostal, departement: '971', departement_libelle: 'Guadeloupe' }));
  assert.deepEqual([nord('97150').departement, nord('97150').departementLibelle], ['978', 'Saint-Martin'], 'Saint-Martin rangé à part, même rattaché à la Guadeloupe');
  assert.deepEqual([nord('97133').departement, nord('97133').departementLibelle], ['977', 'Saint-Barthélemy']);
  assert.equal(nord('97100').departement, '971');
  assert.equal(FAMILLES[rangFamille({ categorie: '365', categorieLibelle: '', domaine: 'SAN', secteur: 'privé lucratif', soins: [] })].cle, 'clinique');
  assert.equal(FAMILLES[rangFamille({ categorie: '999', categorieLibelle: 'Service', domaine: 'SOC', secteur: '', soins: [] })].cle, 'social');
  assert.deepEqual(decouper('a;"b;c";"d ""e"""', ';'), ['a', 'b;c', 'd "e"']);
});

function valeurs(dossier) {
  const lignes = ['annee,finess,finess_type,key,value_boolean,value_string,value_integer,value_float,missing_value,value_date',
    '2023,440000271,geo,certification_ref_2021_decision,,,2,,,', '2023,440000271,geo,certification_ref_2021_date_decision,,,,,,2023-11-08', '2023,440000271,geo,certification_ref_2021_score_chapitre_1,,,,97.388,,',
    '2024,440000271,geo,score_all_rea_ajust,,,,70.1,,', '2025,440000271,geo,score_all_rea_ajust,,,,74.56,,', '2025,440000271,geo,score_ajust_esatis_type_48h,,,,73.82,,', '2025,440000271,geo,nb_rep_score_all_rea_ajust,,,2048,,,', '2025,440000271,geo,score_repas_rea_ajust,,,,58.43,,',
    '2024,440000271,geo,mco_dpa_pcd_2018-pcd_resultat,,,,98.0,,', '2024,440000271,geo,mco_dpa_pcd_2018-pcd_moyenne_nationale,,,,88.6,,', '2024,440000271,geo,ssr_dpa_pcd_2021-pcd_resultat,,,,,Non concerné,',
    '2024,440000271,geo,mco_lit_mco,,,618,,,', '2024,440000271,geo,mco_sejhc_mco,,,37607,,,', '2024,440000271,geo,mco_lit_obs,,,0,,,', '2024,440000271,geo,perinat_autor,,TYPE2,,,,', '2024,440000271,geo,perinat_sejacc,,,2953,,,', '2024,440000271,geo,perinat_sejces,,,623,,,',
    '2024,440000271,geo,variable_inutile,,"une, virgule",,,,', '2025,440012345,geo,autre_variable,,,1,,,'];
  const chemin = join(dossier, 'valeurs.csv'); writeFileSync(chemin, lignes.join('\n') + '\n'); return chemin;
}

test('la base de la HAS donne, par établissement, la dernière valeur de chaque variable utile', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'atlas-'));
  const lues = await lireValeurs(valeurs(dossier));
  assert.deepEqual([...lues.keys()], ['440000271'], 'un établissement sans variable utile n\'est pas gardé');
  assert.deepEqual(lues.get('440000271').get('score_all_rea_ajust'), { annee: '2025', valeur: '74.56' }, 'l\'année la plus récente l\'emporte');
  assert.equal(lues.get('440000271').has('ssr_dpa_pcd_2021-pcd_resultat'), false, 'une valeur manquante n\'est pas une valeur');
  assert.ok(VARIABLES.has('mco_lit_mco') && !VARIABLES.has('variable_inutile'));

  const q = qualiteDe(lues.get('440000271'));
  assert.deepEqual(q.certification, { decision: 'Certifié', date: '2023-11-08', referentiel: '2021', chapitres: [['Le patient', 97.388]] });
  assert.deepEqual(q.satisfaction, [{ nom: 'Hospitalisation de plus de 48 heures', annee: '2025', note: 74.56, region: null, france: 73.82, reponses: 2048, recommandent: null, detail: [['Repas', 58.43]] }]);
  assert.deepEqual(q.indicateurs.map((i) => [i.nom, i.resultat, i.france]), [['Évaluation et prise en charge de la douleur', 98, 88.6]]);
  assert.deepEqual(q.activite, { annee: '2024', lignes: [['Ensemble', 618, null, 37607, null]], journees: null, maternite: { type: '2', accouchements: 2953, cesariennes: 623, ivg: null } }, 'une ligne à zéro partout n\'est pas affichée');
  assert.equal(qualiteDe(undefined), null);
  assert.equal(qualiteDe(new Map()), null);
});

const PRIX = ['"finessEt";"prixHebPermCs";"prixHebPermCd";"prixHebPermCsa";"prixHebPermCda";"prixHebTempCs";"prixHebTempCsa";"AUTRE_PRESTATION_INCLUSE";"TARIF_GIR_12";"TARIF_GIR_34";"TARIF_GIR_56";"DATE_MAJ"'];
const ligneDePrix = (finess, seule, aide, date) => `"${finess}";${seule};;${aide};;;;"Wifi ; télévision";"21,94";"13,93";"5,91";"${date} 17:49:54.987"`;
function dossierDePrix() {
  const dossier = mkdtempSync(join(tmpdir(), 'atlas-prix-'));
  writeFileSync(join(dossier, '2025.csv'), [...PRIX, ligneDePrix('974000011', '"70"', '"60,5"', '2025-06-01'), ligneDePrix('440000001', '', '"0,01"', '2025-06-01')].join('\r\n'));
  writeFileSync(join(dossier, '202601.csv'), [...PRIX, ligneDePrix('974000011', '"72,4"', '"61"', '2026-01-20')].join('\r\n'));
  writeFileSync(join(dossier, 'notice.txt'), 'à ignorer');
  return dossier;
}

test('les prix des EHPAD : la dernière déclaration l\'emporte, les montants absurdes sont écartés', async () => {
  const prix = await lirePrix(dossierDePrix());
  assert.deepEqual([...prix], [['974000011', { seule: 72.4, aideSeule: 61, gir12: 21.94, gir34: 13.93, gir56: 5.91, date: '2026-01-20' }]]);
  assert.equal(prixAffiche(prix.get('974000011')).prix, 72.4);
  assert.deepEqual(prixAffiche(prixDeLigne({ prixHebPermCsa: '58,2' })), { prix: 58.2, prixAide: 1 });
  assert.deepEqual(prixAffiche(undefined), {});
  assert.equal(prixDeLigne({ prixHebPermCs: '777,84', TARIF_GIR_12: '20' }), null);
});

test('un établissement répond aux besoins que disent sa catégorie et ses autorisations', () => {
  const lieu = (categorie, soins = []) => ({ categorie, soins });
  const a = (activite, objet = '', attente = false) => ({ activite, objet, attente });
  const urgence = (objet, attente) => besoinsDe(lieu('355'), [a("Médecine d'urgence", objet, attente)]);
  assert.deepEqual(urgence('Structure des urgences, Adulte et pédiatrique'), ['urgences']);
  assert.deepEqual(urgence('SU Structure des urgences'), ['urgences']);
  assert.deepEqual(urgence('Structure des urgences, Pédiatrique'), ['urgences-enfants']);
  assert.deepEqual(urgence('SUP Structure des urgences pédiatriques'), ['urgences-enfants']);
  assert.deepEqual(urgence('SMUR, Adulte et pédiatrique'), [], 'un SMUR seul n\'accueille personne');
  assert.deepEqual(urgence('Structure des urgences, Adulte et pédiatrique', true), [], 'un service pas encore ouvert n\'est pas proposé');
  assert.deepEqual(besoinsDe(lieu('355', ['obs']), [a('Gynécologique-Obstétrique, Néonatologie, Réanimation néonatale', 'Gynécologie obstétrique')]), ['maternite']);
  assert.deepEqual(besoinsDe(lieu('124'), [a('Activité dentaire unique')]), ['dentaire'], 'un centre seulement dentaire n\'est pas un centre de santé où voir un médecin');
  assert.deepEqual(besoinsDe(lieu('124'), [a('Activité médicale et paramédicale')]), ['sante']);
  assert.deepEqual(besoinsDe(lieu('209')), ['aide-domicile', 'soins-domicile']);
  assert.deepEqual(besoinsDe(lieu('355'), [], { activite: { maternite: { ivg: 120 } } }), ['ivg']);
  assert.equal(new Set(BESOINS.map((b) => b.cle)).size, BESOINS.length);
  for (const b of BESOINS) assert.ok(!b.alerte || F.ALERTES[b.alerte], b.cle + ' : alerte inconnue');
});

test('la recherche par morceaux et par commune', () => {
  assert.deepEqual(O.morceaux('PHARMACIE DU PORT SAINT-NAZAIRE'), ['po', 'na'], 'les mots courants ne rangent rien');
  assert.deepEqual(O.morceaux('pharmacie'), ['ph'], 'sauf s\'il n\'y a qu\'eux');
  assert.deepEqual(O.morceaux('  '), []);
  const communes = [['Nantes', '44000 44100 44200 44300', 47.2, -1.5, '44'], ['Saint-Nazaire', '44600', 47.3, -2.2, '44'], ['Nantes-en-Ratier', '38350', 44.9, 5.8, '38'], ['La Baule-Escoublac', '44500', 47.3, -2.4, '44'], ['Saint-Étienne', '42000 42100', 45.4, 4.4, '42']];
  const noms = (saisie) => O.chercherCommunes(communes, saisie).map((c) => c[0]);
  assert.deepEqual(noms('nantes'), ['Nantes', 'Nantes-en-Ratier']);
  assert.deepEqual(noms('st naz'), ['Saint-Nazaire']);
  assert.deepEqual(noms('st etienne'), ['Saint-Étienne']);
  assert.deepEqual(noms('44200'), ['Nantes']);
  assert.deepEqual(noms('chu nantes'), []);
  assert.deepEqual(noms(''), []);
});

test('autour d\'un point : les plus proches, même de l\'autre côté d\'une limite de département', async () => {
  const e = (nom, latitude, longitude, besoins = ['maternite']) => ({ nom, latitude, longitude, besoins });
  const contenu = { A: [e('a loin', 47.9, 1.0), e('a pharmacie', 47.0, 1.0, ['pharmacie']), e('a sans position', null, null)], B: [e('b tout près', 47.0, 2.05)], C: [e('c', 47.0, 3.5)], D: [e('d au bout du monde', -21, 55)] };
  const departements = [{ code: 'A', boite: [46.9, 0.9, 48, 2.0] }, { code: 'B', boite: [46.9, 2.0, 48, 3] }, { code: 'C', boite: [46.9, 3.0, 48, 4] }, { code: 'D', boite: [-22, 55, -20, 56] }, { code: 'E', boite: null }];
  const charges = []; const charger = async (code) => { charges.push(code); return { etablissements: contenu[code] }; };
  const point = { latitude: 47.0, longitude: 1.95 };
  const chercher = async (o) => (await O.autour({ departements, charger, point, besoin: 'maternite', nombre: 1, ...o })).map((x) => x.e.nom);
  assert.deepEqual(await chercher({}), ['b tout près']);
  assert.deepEqual(charges, ['A', 'B'], 'les départements trop loin pour faire mieux ne sont pas chargés');
  assert.deepEqual(await chercher({ nombre: 9 }), ['b tout près', 'c', 'a loin']);
  assert.deepEqual(await chercher({ rayon: 20 }), ['b tout près']);
  assert.deepEqual(await chercher({ besoin: 'dialyse' }), []);
  assert.equal(O.distance(0.4), 'moins de 1 km'); assert.equal(O.distance(7.62), '7,6 km'); assert.equal(O.distance(34.4), '34 km');
  assert.match(O.itineraire(47.2, -1.5, 'Linux; Android 15'), /^geo:47\.2,-1\.5/);
  assert.match(O.itineraire(47.2, -1.5, 'iPhone'), /maps\.apple\.com/);
  assert.match(O.itineraire(47.2, -1.5, 'Windows NT'), /^https:\/\/www\.openstreetmap\.org\/directions\?to=47\.2%2C-1\.5$/);
});

test('la comparaison ne garde que les lignes renseignées, et rien ne s\'exécute depuis un nom', () => {
  const france = { soins: { med: 'médecine' }, familles: [{ nom: 'Hôpitaux publics' }], instantane: '2026-11-01' };
  const lieu = (nom, detail) => ({ e: { finess: '440000271', nom, famille: 0, categorie: 'Centre hospitalier', secteur: 'public', adresse: '', codePostal: '44000', commune: 'NANTES', telephone: '0240083333', soins: ['med'], departement: '44', latitude: 47.2, longitude: -1.5 }, detail });
  const a = lieu('CH <img src=x onerror=alert(1)>', { qualite: { satisfaction: [{ nom: 'Chirurgie ambulatoire', note: 78.2, france: 77, detail: [] }] } }); const b = lieu('CH B', null);
  const lignes = Object.fromEntries(F.lignesComparees([a, b], france));
  assert.ok(lignes['Satisfaction : chirurgie ambulatoire'][0].includes('78,2') && lignes['Satisfaction : chirurgie ambulatoire'][1] === '');
  assert.equal('Lits' in lignes, false);
  const fiche = F.ecrire({ e: a.e, detail: a.detail, france, voisins: [], aujourdhui: '2026-12-19', lien: (r, t) => t });
  for (const h of [F.comparer([a, b], france), fiche]) assert.equal(/<img src=x/i.test(h), false);
  assert.ok(fiche.includes('href="tel:0240083333"'));
});

test('la construction écrit la France, un fichier par département, les fiches détaillées et la recherche', async () => {
  const entree = mkdtempSync(join(tmpdir(), 'atlas-finess-')); const sortie = join(mkdtempSync(join(tmpdir(), 'atlas-site-')), 'donnees');
  writeFileSync(join(entree, 'etablissements.csv'), '﻿' + [ETABLISSEMENTS.join(';'), ...[HOPITAL, ANNEXE, PHARMACIE, EHPAD, FERME].map((e) => ligne(ETABLISSEMENTS, e))].join('\n') + '\n');
  writeFileSync(join(entree, 'activites.csv'), '﻿' + [ACTIVITES.join(';'), ...LIGNES_ACTIVITES.map((a) => ligne(ACTIVITES, a))].join('\n') + '\n');
  writeFileSync(join(entree, 'structures-resume.json'), JSON.stringify({ generatedAt: '2026-11-01T03:04:54Z' }));
  const communes = join(entree, 'communes.json'); const pages = join(sortie, '..', 'pages'); mkdirSync(pages);
  writeFileSync(communes, JSON.stringify([{ nom: 'Nantes-en-Ratier', codesPostaux: ['38350'], codeDepartement: '38', centre: { coordinates: [5.8, 44.9] }, population: 400 }, { nom: 'Nantes', codesPostaux: ['44000', '44100'], codeDepartement: '44', centre: { coordinates: [-1.55, 47.21] }, population: 320000 }, { nom: 'Saint-Pierre', codesPostaux: ['97500'], codeDepartement: '975', centre: { coordinates: [-56.18, 46.78] }, population: 5400 }, { nom: 'Archipel', codesPostaux: [] }]));
  const france = await construire({ finess: entree, has: valeurs(entree), ehpad: dossierDePrix(), communes: [communes], pages, sortie });

  assert.deepEqual([france.etablissements, france.fiches, france.sansPosition, france.instantane, france.qualite], [4, 3, 1, '2026-11-01', true]);
  assert.deepEqual(france.departements.map((d) => [d.code, d.nom, d.n, d.territoire]), [['44', 'Loire-Atlantique', 3, 0], ['974', 'La Réunion', 1, 1]]);
  const loire = france.departements[0];
  assert.deepEqual(loire.familles.map((n, i) => (n ? FAMILLES[i].cle + n : '')).filter(Boolean), ['hopital2', 'pharmacie1']);
  assert.ok(loire.boite[0] <= 47.21 && loire.boite[2] >= 47.2117 && loire.boite[1] <= -1.56 && loire.boite[3] >= -1.5536, 'l\'emprise contient les établissements placés');

  const departement = JSON.parse(readFileSync(join(sortie, 'departements', '44.json'), 'utf8'));
  const c = Object.fromEntries(departement.colonnes.map((n, i) => [n, i]));
  const hopital = departement.lignes.find((l) => l[c.finess] === '440000271');
  assert.deepEqual([hopital[c.nom], hopital[c.soins], hopital[c.detail], hopital[c.latitude]], ['CHU DE NANTES SITE HOTEL DIEU', 'chir urg', 2, 47.2117]);
  assert.deepEqual(departement.lignes.find((l) => l[c.finess] === '440012345')[c.detail], 0, 'une pharmacie sans autorisation n\'a pas de fiche détaillée');
  assert.equal(departement.lignes.some((l) => l[c.finess] === '440099999'), false, 'un établissement fermé n\'est pas dans l\'atlas');

  assert.deepEqual(readdirSync(join(sortie, 'fiches', '44')), ['440000271.json', '440044428.json'], 'l\'annexe n\'a que le logo de son entité, mais a sa fiche');
  assert.equal(JSON.parse(readFileSync(join(sortie, 'fiches', '974', '974000011.json'), 'utf8')).prix.seule, 72.4, 'un EHPAD a sa fiche dès que son prix est connu');
  const fiche = JSON.parse(readFileSync(join(sortie, 'fiches', '44', '440000271.json'), 'utf8'));
  assert.deepEqual([fiche.siret, fiche.ouverture, fiche.ejFiness, fiche.maj], ['26440013600012', '1967-01-01', '440000289', '2026-10-02']);
  assert.deepEqual(fiche.autorisations.map((g) => g.activite), ['Chirurgie', "Médecine d'urgence", 'Lactarium']);
  assert.deepEqual(fiche.rattaches, [{ finess: '440044428', nom: 'AMP BIO CHU NANTES', commune: 'NANTES CEDEX 1', departement: '44' }]);
  assert.equal(fiche.qualite.certification.decision, 'Certifié');
  assert.deepEqual([fiche.logo.source, fiche.logo.ej], ['https://www.chu-nantes.fr/', undefined]);

  const recherche = JSON.parse(readFileSync(join(sortie, 'recherche.json'), 'utf8'));
  assert.deepEqual(recherche.map((l) => l[0]), ['440000271'], 'la recherche nationale porte sur les établissements de soins placés sur la carte');

  assert.deepEqual([hopital[c.besoins], JSON.parse(readFileSync(join(sortie, 'departements', '974.json'), 'utf8')).lignes[0].slice(c.besoins, c.prix + 1)], ['urgences chirurgie', ['ehpad', 72.4]]);
  assert.deepEqual(france.besoins.map((b) => [b.cle, b.n]), [['urgences', 1], ['pharmacie', 1], ['chirurgie', 1], ['ehpad', 1]], 'un besoin sans établissement n\'est pas proposé');
  assert.deepEqual(JSON.parse(readFileSync(join(sortie, 'index', 'po.json'), 'utf8')), [['440012345', 'PHARMACIE DU PORT', 'NANTES', '44', 5]]);
  assert.equal(france.index.na, 2);
  assert.deepEqual(JSON.parse(readFileSync(join(sortie, 'communes', 'na.json'), 'utf8')).map((x) => x[0]), ['Nantes', 'Nantes-en-Ratier'], 'la plus peuplée d\'abord');
  assert.equal(O.chercherCommunes(JSON.parse(readFileSync(join(sortie, 'communes', 'pi.json'), 'utf8')), 'saint pierre et miquelon')[0][1], '97500', 'le territoire se trouve par son nom');
  assert.equal(JSON.parse(readFileSync(join(sortie, 'communes', '44.json'), 'utf8'))[0][1], '44000 44100');

  assert.deepEqual(readdirSync(join(pages, 'etablissement')), ['440000271.html']);
  const html = readFileSync(join(pages, 'etablissement', '440000271.html'), 'utf8');
  assert.match(html, /<title>CHU de Nantes Site Hotel Dieu : adresse, téléphone, soins<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/atlas-des-soins\.irreductix\.fr\/etablissement\/440000271\.html">/);
  assert.match(html, /href="\.\.\/#44\/440044428"/, 'l\'annexe n\'a pas de page : le lien va à la carte');
  assert.match(html, /src="\.\.\/logos\//);
  assert.equal(JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)[1]).identifier.value, '440000271');
  assert.match(readFileSync(join(pages, 'departement', '44.html'), 'utf8'), /Les urgences.*440000271\.html/s);
  assert.equal(existsSync(join(pages, 'departement', '974.html')), false, 'pas de page pour un département sans établissement de soins');
  assert.equal((readFileSync(join(pages, 'sitemap.xml'), 'utf8').match(/<loc>/g) || []).length, 4);
});

test('les outils de la page : noms, dates, périodes, écarts, recherche, départements visibles', () => {
  assert.equal(O.titre('CHU DE NANTES SITE HOTEL DIEU'), 'CHU de Nantes Site Hotel Dieu');
  assert.equal(O.titre("EHPAD L'AIR DU TEMPS"), "EHPAD l'Air du Temps");
  assert.equal(O.telephone('0387553131'), '03 87 55 31 31');
  assert.equal(O.finess('570026682'), '57 002 668 2');
  assert.equal(O.date('2012-05-24'), '24 mai 2012');
  assert.equal(O.date('2026-11-01'), '1er novembre 2026');
  assert.equal(O.nombre(37607).replace(/\s/g, ' '), '37 607');
  assert.equal(O.note(74.56), '74,6');
  assert.deepEqual(O.periode('2024-11-28', '2031-11-30', '2026-11-25'), { texte: '2024 à 2031', depassee: false });
  assert.deepEqual(O.periode('2007-02-20', '2023-03-19', '2026-11-25'), { texte: '2007 à 2023', depassee: true });
  assert.deepEqual(O.periode('2013-03-29', '', '2026-11-25'), { texte: 'depuis 2013', depassee: false });
  assert.deepEqual(O.periode('1900-01-01', '', '2026-11-25'), { texte: '', depassee: false }, 'la date par défaut du répertoire ne s\'affiche pas');
  assert.deepEqual(O.periode('1900-01-01', '2031-11-30', '2026-11-25'), { texte: "jusqu'en 2031", depassee: false });
  assert.equal(O.date('0202-10-01'), '', 'une année mal saisie ne s\'affiche pas');
  assert.equal(O.date('1900-01-01'), '');
  assert.equal(O.forme('Hospitalisation à temps complet'), 'hospitalisation complète');
  assert.deepEqual(O.ecart(81.4, 79.64), { sens: 'plus', texte: '1,8 point au-dessus de la moyenne nationale' });
  assert.deepEqual(O.ecart(78, 83.7), { sens: 'moins', texte: '5,7 points en dessous de la moyenne nationale' });
  assert.deepEqual(O.ecart(74.56, 73.82), { sens: 'egal', texte: 'Dans la moyenne nationale' });
  assert.equal(O.ecart(74, null), null);
  assert.ok(Math.abs(O.km(49.0843, 6.2424, 49.1193, 6.1757) - 6.2) < 0.3);

  const fiche = (nom, commune, extra, rang) => ({ nom, cle: O.simple(nom + ' ' + commune + ' ' + extra), cleNom: O.simple(nom + ' ' + commune), rang });
  const fiches = [fiche('HOPITAL DE JOUR YUTZ', 'YUTZ', 'CHR METZ-THIONVILLE', 0), fiche('HOPITAL BEL AIR', 'THIONVILLE', '', 0), fiche('PHARMACIE DE THIONVILLE', 'THIONVILLE', '', 5), fiche('CLINIQUE SAINTE-ÉLISABETH', 'THIONVILLE', '', 1)];
  assert.deepEqual(O.chercher(fiches, 'thionville hop', 8).map((f) => f.nom), ['HOPITAL BEL AIR', 'HOPITAL DE JOUR YUTZ'], 'le nom et la commune pèsent plus que l\'entité juridique');
  assert.deepEqual(O.chercher(fiches, 'elisabeth', 8).map((f) => f.nom), ['CLINIQUE SAINTE-ÉLISABETH'], 'sans accents');
  assert.deepEqual(O.chercher(fiches, 'thionville', 2).length, 2);
  assert.deepEqual(O.chercher(fiches, '  ', 8), []);

  const departements = [{ code: '57', boite: [48.6, 5.9, 49.5, 7.5] }, { code: '974', boite: [-21.4, 55.2, -20.8, 55.8] }, { code: '986', boite: null }];
  assert.deepEqual(O.departementsVisibles(departements, [49, 6, 49.2, 6.4]).map((d) => d.code), ['57']);
  assert.deepEqual(O.departementsVisibles(departements, [-22, 55, -20, 56]).map((d) => d.code), ['974']);
  assert.deepEqual(O.departementsVisibles(departements, [0, 0, 1, 1]), []);
});

test('la certification affichée est la décision la plus récente, quel que soit le référentiel', () => {
  const v = (annee, valeur) => ({ annee, valeur });
  const ancienne = [['certification_ref_2021_decision', v('2022', '3')], ['certification_ref_2021_date_decision', v('2022', '2022-03-31')], ['certification_ref_2021_score_chapitre_1', v('2022', '80.5')]];
  const nouvelle = [['certification_ref_2025_decision', v('2026', '1')], ['certification_ref_2025_date_decision', v('2026', '2026-05-20')], ['certification_ref_2025_score_chapitre_1', v('2026', '95.1')]];
  assert.deepEqual(qualiteDe(new Map([...ancienne, ...nouvelle])).certification, { decision: 'Certifié avec mention', date: '2026-05-20', referentiel: '2025', chapitres: [['Le patient', 95.1]] });
  assert.equal(qualiteDe(new Map(ancienne)).certification.decision, 'Certifié sous conditions');
  const revue = [['certification_ref_2021_decision', v('2024', '2')], ['certification_ref_2021_date_decision', v('2024', '2024-02-01')], ['certification_ref_2021_score_chapitre_1', v('2022', '80.5')]];
  assert.deepEqual(qualiteDe(new Map(revue)).certification.chapitres, [], 'les notes d\'une visite précédente ne vont pas avec la nouvelle décision');
});

test('les plaques qui se recouvrent s\'écartent, les autres ne bougent pas', () => {
  const { ecarter } = globalThis.AtlasOutils;
  const plaques = [{ x: 100, y: 100, l: 40, h: 26 }, { x: 100, y: 100, l: 40, h: 26 }, { x: 110, y: 104, l: 40, h: 26 }, { x: 95, y: 92, l: 34, h: 24 }, { x: 400, y: 100, l: 40, h: 26 }];
  const places = ecarter(plaques, 3);
  for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) {
    const separees = Math.abs(places[i].x - places[j].x) >= (plaques[i].l + plaques[j].l) / 2 || Math.abs(places[i].y - places[j].y) >= (plaques[i].h + plaques[j].h) / 2;
    assert.ok(separees, `les plaques ${i} et ${j} se recouvrent`);
  }
  assert.deepEqual(places[4], { x: 400, y: 100 });
});

test('un logo se rattache par entité juridique ou par enseigne, et chacun a son image et sa source', () => {
  assert.equal(logoDe({ ejFiness: '290000017', nom: 'HOPITAL MORVAN' }).fichier, 'chu-brest.jpg');
  assert.equal(logoDe({ ejFiness: '', nom: 'KORIAN LE MAS BLANC' }).nom, 'Korian');
  assert.equal(logoDe({ ejFiness: '000000000', nom: 'CH DE NULLE PART' }), null);
  for (const l of LOGOS) {
    assert.ok(existsSync(new URL('../site/logos/' + l.fichier, import.meta.url)), l.fichier + ' manque');
    const libre = l.source.startsWith('https://commons.wikimedia.org/wiki/File:');
    assert.ok(libre ? l.auteur && l.licence : /^https?:\/\/[^/]+\/$/.test(l.source), l.nom + ' sans crédit');
    assert.ok(!l.fond || /^#[0-9a-f]{6}$/.test(l.fond), l.nom + ' : fond illisible');
  }
  assert.deepEqual(readdirSync(new URL('../site/logos/', import.meta.url)).sort(), LOGOS.map((l) => l.fichier).sort());
  const entites = LOGOS.flatMap((l) => l.ej); assert.equal(new Set(entites).size, entites.length, 'une entité porte deux logos');
});
