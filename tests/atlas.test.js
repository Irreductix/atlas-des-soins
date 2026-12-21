import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

import { accesDeLigne } from '../src/acceslibre.mjs';
import { lettresDEcart, reconnaitreCommune } from '../src/communes.mjs';
import { BESOINS, besoinsDe } from '../src/besoins.mjs';
import { PROFESSIONS, completerTelephones, departementDe, empreinte, lireCabinets, positionSure, professionDeLigne, secteurDeLigne } from '../src/cabinets.mjs';
import { lirePrix, prixAffiche, prixDeLigne } from '../src/ehpad.mjs';
import { FAMILLES, rangFamille } from '../src/familles.mjs';
import { evaluationDeLigne } from '../src/essms.mjs';
import { autorisationDeLigne, decouper, etablissementDeLigne, lireCsv, regrouperAutorisations, soinDeLigne } from '../src/finess.mjs';
import { VARIABLES, lireValeurs, qualiteDe } from '../src/has.mjs';
import { fluxAtom, nouvellesDe } from '../src/flux.mjs';
import { LOGOS, logoDe } from '../src/logos.mjs';
import { arretsDe, releverMaternites } from '../src/maternites.mjs';
import { mouvementsDe, releverServices } from '../src/mouvements.mjs';
import { adresseLisible, nomLisible, nomPropre } from '../src/noms.mjs';
import { pageMaternites } from '../src/pages.mjs';
import { cleAdresse } from '../src/positions.mjs';
import { lireXlsx } from '../src/xlsx.mjs';
import { construire } from '../scripts/construire.mjs';

vm.runInThisContext(readFileSync(new URL('../site/outils.js', import.meta.url), 'utf8'));
for (const f of ['qr', 'composer']) vm.runInThisContext(readFileSync(new URL(`../site/${f}.js`, import.meta.url), 'utf8'));
const O = globalThis.AtlasOutils; const F = globalThis.AtlasFiche;
const C = globalThis.AtlasComposer;

const ETABLISSEMENTS = ['finess_et', 'finess_ej', 'nom_court', 'nom_long', 'siret', 'categorie', 'categorie_libelle', 'domaine', 'etat', 'date_ouverture', 'date_premiere_autorisation', 'date_fermeture',
  'numero_voie', 'type_voie', 'libelle_voie', 'complement_voie', 'lieu_dit', 'adresse_ligne_4', 'code_postal', 'commune_acheminement', 'departement', 'departement_libelle', 'latitude', 'longitude', 'telephone',
  'ege_porteuse_finess', 'ej_denomination', 'ej_statut_juridique_libelle', 'date_derniere_maj', 'secteur', 'ght_nom', 'ght_role', 'latitude_longitude_origine', 'code_commune_insee'];
const ACTIVITES = ['finess_et', 'niveau', 'nature', 'nature_libelle', 'activite', 'activite_libelle', 'modalite_libelle', 'forme_libelle', 'mention_libelle', 'pratique_libelle', 'declaration_libelle', 'mode_fonctionnement_libelle', 'public_libelle', 'type_eml_libelle', 'nb_appareils', 'etat', 'statut', 'date_debut', 'date_fin'];
const ligne = (colonnes, valeurs) => colonnes.map((c) => valeurs[c] ?? '').join(';');
const etab = (v) => Object.fromEntries(ETABLISSEMENTS.map((c) => [c, v[c] ?? '']));

const HOPITAL = { finess_et: '440000271', finess_ej: '440000289', nom_court: 'CHU NANTES HOTEL DIEU', nom_long: 'CHU DE NANTES SITE HOTEL DIEU', siret: '26440013600012', categorie: '101', categorie_libelle: 'Centre hospitalier régional (CHR)', domaine: 'SAN', etat: 'A', date_ouverture: '1967-01-01',
  numero_voie: '1', type_voie: 'PL', libelle_voie: 'ALEXIS RICORDEAU', code_postal: '44093', commune_acheminement: 'NANTES CEDEX 1', departement: '44', code_commune_insee: '44109', departement_libelle: 'Loire-Atlantique', latitude: '47.2117', longitude: '-1.5536', telephone: '0240083333',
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
  assert.deepEqual([e.finess, e.nom, e.adresse, e.latitude, e.longitude, e.famille, e.positionCalculee, e.maj], ['440000271', 'CHU DE NANTES SITE HOTEL DIEU', '1 place ALEXIS RICORDEAU', 47.2117, -1.5536, 0, false, '2026-10-02']);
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
  contenu.A.push({ ...e('a mal situé', 47.0, 1.95), approche: true }, e('a bien situé', 47.0, 1.97));
  assert.deepEqual(await chercher({ nombre: 2 }), ['a bien situé', 'a mal situé'], 'une adresse mal située ne passe pas pour la plus proche');
  assert.deepEqual(await chercher({ nombre: 9, garder: (x) => /^a b/.test(x.nom) }), ['a bien situé']);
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
  writeFileSync(communes, JSON.stringify([{ nom: 'Nantes-en-Ratier', code: '38273', codesPostaux: ['38350'], codeDepartement: '38', centre: { coordinates: [5.8, 44.9] }, population: 400 }, { nom: 'Nantes', code: '44109', codesPostaux: ['44000', '44100'], codeDepartement: '44', centre: { coordinates: [-1.55, 47.21] }, population: 320000 }, { nom: 'Saint-Pierre', codesPostaux: ['97500'], codeDepartement: '975', centre: { coordinates: [-56.18, 46.78] }, population: 5400 }, { nom: 'Archipel', codesPostaux: [] }]));
  const france = await construire({ finess: entree, has: valeurs(entree), ehpad: dossierDePrix(), communes: [communes], pages, sortie });

  assert.deepEqual([france.etablissements, france.fiches, france.sansPosition, france.instantane, france.qualite], [4, 3, 1, '2026-11-01', true]);
  assert.deepEqual(france.departements.map((d) => [d.code, d.nom, d.n, d.territoire]), [['44', 'Loire-Atlantique', 3, 0], ['974', 'La Réunion', 1, 1]]);
  const loire = france.departements[0];
  assert.deepEqual(loire.familles.map((n, i) => (n ? FAMILLES[i].cle + n : '')).filter(Boolean), ['hopital2', 'pharmacie1']);
  assert.ok(loire.boite[0] <= 47.21 && loire.boite[2] >= 47.2117 && loire.boite[1] <= -1.56 && loire.boite[3] >= -1.5536, 'l\'emprise contient les établissements placés');

  const departement = JSON.parse(readFileSync(join(sortie, 'departements', '44.json'), 'utf8'));
  const c = Object.fromEntries(departement.colonnes.map((n, i) => [n, i]));
  const hopital = departement.lignes.find((l) => l[c.finess] === '440000271');
  assert.deepEqual([hopital[c.nom], hopital[c.soins], hopital[c.detail], hopital[c.latitude]], ['CHU de Nantes Site Hôtel-Dieu', 'chir urg', 2, 47.2117]);
  assert.deepEqual(departement.lignes.find((l) => l[c.finess] === '440012345')[c.detail], 0, 'une pharmacie sans autorisation n\'a pas de fiche détaillée');
  assert.equal(departement.lignes.some((l) => l[c.finess] === '440099999'), false, 'un établissement fermé n\'est pas dans l\'atlas');

  assert.deepEqual(readdirSync(join(sortie, 'fiches', '44')), ['440000271.json', '440044428.json'], 'l\'annexe n\'a que le logo de son entité, mais a sa fiche');
  assert.equal(JSON.parse(readFileSync(join(sortie, 'fiches', '974', '974000011.json'), 'utf8')).prix.seule, 72.4, 'un EHPAD a sa fiche dès que son prix est connu');
  const fiche = JSON.parse(readFileSync(join(sortie, 'fiches', '44', '440000271.json'), 'utf8'));
  assert.deepEqual([fiche.siret, fiche.ouverture, fiche.ejFiness, fiche.maj], ['26440013600012', '1967-01-01', '440000289', '2026-10-02']);
  assert.deepEqual(fiche.autorisations.map((g) => g.activite), ['Chirurgie', "Médecine d'urgence", 'Lactarium']);
  assert.deepEqual(fiche.rattaches, [{ finess: '440044428', nom: 'AMP Bio CHU Nantes', commune: 'Nantes Cedex 1', departement: '44' }]);
  assert.equal(fiche.qualite.certification.decision, 'Certifié');
  assert.deepEqual([fiche.logo.source, fiche.logo.ej], ['https://www.chu-nantes.fr/', undefined]);

  const recherche = JSON.parse(readFileSync(join(sortie, 'recherche.json'), 'utf8'));
  assert.deepEqual(recherche.map((l) => l[0]), ['440000271'], 'la recherche nationale porte sur les établissements de soins placés sur la carte');

  assert.deepEqual([hopital[c.besoins], JSON.parse(readFileSync(join(sortie, 'departements', '974.json'), 'utf8')).lignes[0].slice(c.besoins, c.prix + 1)], ['urgences chirurgie', ['ehpad', 72.4]]);
  assert.deepEqual(france.besoins.map((b) => [b.cle, b.n]), [['urgences', 1], ['pharmacie', 1], ['chirurgie', 1], ['ehpad', 1]], 'un besoin sans établissement n\'est pas proposé');
  assert.deepEqual(JSON.parse(readFileSync(join(sortie, 'index', 'po.json'), 'utf8')), [['440012345', 'Pharmacie du Port', 'Nantes', '44', 5]]);
  assert.equal(france.index.na, 2);
  assert.deepEqual(JSON.parse(readFileSync(join(sortie, 'communes', 'na.json'), 'utf8')).map((x) => x[0]), ['Nantes', 'Nantes-en-Ratier'], 'la plus peuplée d\'abord');
  assert.equal(O.chercherCommunes(JSON.parse(readFileSync(join(sortie, 'communes', 'pi.json'), 'utf8')), 'saint pierre et miquelon')[0][1], '97500', 'le territoire se trouve par son nom');
  assert.equal(JSON.parse(readFileSync(join(sortie, 'communes', '44.json'), 'utf8'))[0][1], '44000 44100');

  assert.deepEqual(readdirSync(join(pages, 'etablissement')), ['440000271.html']);
  const html = readFileSync(join(pages, 'etablissement', '440000271.html'), 'utf8');
  assert.match(html, /<title>CHU de Nantes Site Hôtel-Dieu : adresse, téléphone, soins<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/atlas-des-soins\.irreductix\.fr\/etablissement\/440000271\.html">/);
  assert.match(html, /href="\.\.\/#44\/440044428"/, 'l\'annexe n\'a pas de page : le lien va à la carte');
  assert.match(html, /src="\.\.\/logos\//);
  assert.equal(JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)[1]).identifier.value, '440000271');
  assert.match(readFileSync(join(pages, 'departement', '44.html'), 'utf8'), /Les urgences.*440000271\.html/s);
  assert.equal(existsSync(join(pages, 'departement', '974.html')), false, 'pas de page pour un département sans établissement de soins');
  assert.equal((readFileSync(join(pages, 'sitemap.xml'), 'utf8').match(/<loc>/g) || []).length, 6);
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

test('les noms du répertoire deviennent lisibles', () => {
  assert.equal(nomLisible('GHU APHP SORBONNE UNIVERSITE SITE SAINT ANTOINE'), 'Hôpital Saint-Antoine (AP-HP)');
  assert.equal(nomLisible('CHU DE NANTES SITE HOTEL DIEU'), 'CHU de Nantes Site Hôtel-Dieu');
  assert.equal(nomLisible(nomLisible('EHPAD RESIDENCE ST JOSEPH')), nomLisible('EHPAD RESIDENCE ST JOSEPH'), 'un nom déjà lisible ne change plus');
  assert.equal(adresseLisible('12 B RUE DE LA GARE'), '12 B rue de la Gare');
  assert.deepEqual(['4 boulevard DE GAULLE', '31 avenue FOCH', '2 rue du 8 Mai'].map(adresseLisible), ['4 boulevard de Gaulle', '31 avenue Foch', '2 rue du 8 Mai']);
  assert.equal(nomPropre('LE GOFF-MARTIN'), 'Le Goff-Martin');
  assert.equal(nomPropre('AURELIE'), 'Aurelie', 'on ne devine pas l\'accent d\'une personne');
});

const CABINET = { ps_activite_nom: 'MARTIN', ps_activite_prenom: 'LEA', specialite_code: '01', nature_exercice_libelle: 'Activité libérale', activite_particuliere_libelle: '', secteur_conventionnel_code: '1', option_tarifaire_code: '', coordonnees_voie: '3 RUE DU PORT', coordonnees_lieu_dit: '', coordonnees_code_postal: '44000', coordonnees_ville: 'NANTES', coordonnees_num_tel: '02 40 00 00 01', ps_activite_raison_sociale: '' };

test('les professionnels en cabinet : métier, secteur, adresse partagée, retrait', async () => {
  assert.equal(professionDeLigne(CABINET).cle, 'generaliste');
  assert.equal(professionDeLigne({ ...CABINET, nature_exercice_libelle: 'Interdiction d\'exercer' }), null);
  assert.equal(professionDeLigne({ ...CABINET, specialite_code: '99' }), null);
  const secteur = (code, option, cle = 'generaliste') => secteurDeLigne({ secteur_conventionnel_code: code, option_tarifaire_code: option }, PROFESSIONS.find((p) => p.cle === cle));
  assert.deepEqual([secteur('1', ''), secteur('3', ''), secteur('3', '3'), secteur('0', ''), secteur('1', '', 'infirmier')], [1, 2, 3, 4, 0]);
  assert.deepEqual(['20000', '20200', '97150', '97133', '97400', '44000'].map(departementDe), ['2A', '2B', '978', '977', '974', '44']);
  assert.equal(empreinte('Martin', 'Léa', '44000'), empreinte('MARTIN', 'LEA', '44000'));
  assert.equal(new Set([...PROFESSIONS, ...BESOINS].map((p) => p.cle)).size, PROFESSIONS.length + BESOINS.length, 'aucune clé en double');

  const dossier = mkdtempSync(join(tmpdir(), 'atlas-ameli-')); const colonnes = Object.keys(CABINET);
  const lignes = [CABINET, { ...CABINET, ps_activite_nom: 'ABEL', ps_activite_prenom: 'JO', secteur_conventionnel_code: '3' }, { ...CABINET, coordonnees_voie: 'ADRESSE INCONNUE', ps_activite_nom: 'ZOLA' }, { ...CABINET, specialite_code: '50', ps_activite_raison_sociale: 'PHARMACIE DU PORT' }];
  writeFileSync(join(dossier, 'ps.csv'), [colonnes, ...lignes.map((l) => colonnes.map((c) => l[c]))].map((l) => l.join(';')).join('\n') + '\n');
  const r = await lireCabinets(dossier, new Map([[cleAdresse(CABINET), [47.21, -1.56]]]), () => ({ place: [47.2, -1.5], nom: 'Nantes', officielle: '', corrigee: false }));
  const lieux = [...r.metiers.get('generaliste').get('44').values()];
  assert.deepEqual(lieux[0], [47.21, -1.56, '3 rue du Port', '44000', 'Nantes', 0, [['Dr Jo Abel', '0240000001', 2], ['Dr Lea Martin', '0240000001', 1]]]);
  assert.deepEqual([lieux[1][5], r.professionnels, r.approches], [1, 3, 1], 'une adresse introuvable est placée au centre de la commune, et le dit');

  const foule = mkdtempSync(join(tmpdir(), 'atlas-foule-')); const hopital = Array.from({ length: 15 }, (_, i) => ({ ...CABINET, ps_activite_nom: 'INTERNE ' + i, coordonnees_num_tel: '' }));
  writeFileSync(join(foule, 'ps.csv'), [colonnes, ...[CABINET, ...hopital].map((l) => colonnes.map((c) => l[c]))].map((l) => l.join(';')).join('\n') + '\n');
  const f = await lireCabinets(foule, new Map(), () => ({ place: [47.2, -1.5], nom: 'Nantes', officielle: '', corrigee: false }));
  assert.deepEqual([f.professionnels, f.hospitaliers, [...f.metiers.get('generaliste').get('44').values()][0][6].map((p) => p[0])], [1, 15, ['Dr Lea Martin']], 'les internes d\'un hôpital ne sont pas des cabinets');

  const lus = O.cabinets(lieux, 'generaliste', '44');
  assert.deepEqual([lus[0].personnes.length, lus[0].besoins, lus[1].approche], [2, ['generaliste'], true]);
  assert.deepEqual(O.sansDepassement(lus).map((x) => x.personnes.map((p) => p.nom)), [['Dr Lea Martin'], ['Dr Lea Zola']]);

  const pharmacie = { finess: '1', famille: 5, nom: 'PHARMACIE DU PORT', codePostal: '44000', latitude: 47.21, longitude: -1.56, telephone: '' };
  assert.equal(completerTelephones([pharmacie], r.telephones, new Map()), 1);
  assert.deepEqual([pharmacie.telephone, pharmacie.telephoneAmeli], ['0240000001', 1]);
  const ailleurs = { ...pharmacie, telephone: '', nom: 'PHARMACIE CENTRALE', latitude: 47.25 };
  assert.equal(completerTelephones([ailleurs], r.telephones, new Map()), 0, 'ni le même nom, ni le même endroit : pas de numéro');
});

/** Une archive zip sans compression, juste ce qu'il faut pour un classeur d'essai. */
function zip(fichiers) {
  const corps = []; const table = []; let place = 0;
  for (const [nom, contenu] of Object.entries(fichiers)) {
    const n = Buffer.from(nom); const c = Buffer.from(contenu); const tete = Buffer.alloc(30); tete.writeUInt32LE(0x04034b50); tete.writeUInt32LE(c.length, 18); tete.writeUInt32LE(c.length, 22); tete.writeUInt16LE(n.length, 26);
    const entree = Buffer.alloc(46); entree.writeUInt32LE(0x02014b50); entree.writeUInt32LE(c.length, 20); entree.writeUInt32LE(c.length, 24); entree.writeUInt16LE(n.length, 28); entree.writeUInt32LE(place, 42);
    corps.push(tete, n, c); table.push(entree, n); place += 30 + n.length + c.length;
  }
  const t = Buffer.concat(table); const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50); fin.writeUInt16LE(table.length / 2, 8); fin.writeUInt16LE(table.length / 2, 10); fin.writeUInt32LE(t.length, 12); fin.writeUInt32LE(place, 16);
  return Buffer.concat([...corps, t, fin]);
}

test('les évaluations du médico-social et l\'accessibilité', async () => {
  const classeur = join(mkdtempSync(join(tmpdir(), 'atlas-xlsx-')), 'essai.xlsx');
  writeFileSync(classeur, zip({ 'xl/sharedStrings.xml': '<sst><si><t>finess_geo</t></si><si><r><t>Saint </t></r><r><t>Jean &amp; Cie</t></r></si></sst>', 'xl/worksheets/sheet1.xml': '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>inutile</t></is></c><c r="C1" t="inlineStr"><is><t>nom</t></is></c></row><row r="2"><c r="A2"><v>440000271</v></c><c r="C2" t="s"><v>1</v></c></row></sheetData>' }));
  assert.deepEqual([...lireXlsx(classeur, ['finess_geo', 'nom'])], [{ finess_geo: '440000271', nom: 'Saint Jean & Cie' }]);

  const l = { indice_qualite: 'B', moy_objectifs_100: '81.26', eval_date_fin: '45292', multi_essms: '0', nb_ci: '18', nb_ci_sup_3_5: '15', cotation_chapitre_1: '3.456', cotation_chapitre_2: '3', cotation_chapitre_3: '' };
  assert.deepEqual(evaluationDeLigne(l), { classe: 'B', note: 81.3, date: '2024-01-01', commune: 0, imperatifs: [15, 18], chapitres: [['La personne accompagnée', 3.46], ['Les professionnels', 3]] });
  assert.equal(evaluationDeLigne({ ...l, indice_qualite: '' }), null);

  assert.deepEqual(accesDeLigne({ entree_plain_pied: 'True', sanitaires_adaptes: 'False' }), { marche: 0, lignes: [['Entrée', 'de plain-pied'], ['Toilettes adaptées', 'non']] });
  assert.equal(accesDeLigne({ entree_plain_pied: 'False', entree_marches: '2' }).marche, 1);
  assert.deepEqual(accesDeLigne({ entree_plain_pied: 'False', entree_marches: '2', entree_marches_rampe: 'fixe' }), { marche: 0, lignes: [['Entrée', '2 marches, avec une rampe']] });
  assert.equal(accesDeLigne({ entree_plain_pied: '' }), null, 'une entrée non décrite ne dit rien');

  const csv = join(mkdtempSync(join(tmpdir(), 'atlas-csv-')), 'a.csv'); writeFileSync(csv, 'id,commentaire\n1,"deux\nlignes, une virgule"\n2,fin\n');
  const lus = []; for await (const x of lireCsv(csv)) lus.push(x.commentaire);
  assert.deepEqual(lus, ['deux\nlignes, une virgule', 'fin']);
});

test('ce qui a ouvert ou fermé : un déménagement ne compte pas, un service qui disparaît se voit au relevé suivant', () => {
  const p = (finess, ouverture, fermeture, commune = 'Nantes') => ({ finess, nom: 'Pharmacie ' + finess, categorie: '620', departement: '44', commune, latitude: null, longitude: null, ouverture, fermeture });
  const m = mouvementsDe([p('1', '1990-01-01', '2026-03-01'), p('2', '2026-03-15', ''), p('3', '1990-01-01', '2026-05-01', 'Rezé'), p('4', '2026-06-01', '', 'Clisson'), p('5', '1990-01-01', '2024-01-01'), { ...p('6', '', '2026-05-01'), categorie: '355' }], '2026-12-01');
  assert.deepEqual([m.depuis, m.remplaces, m.liste.map((x) => [x.sens, x.e.finess])], ['2025-12-01', 1, [['ouvre', '4'], ['ferme', '3']]]);

  const lieu = (finess) => ({ finess, nom: 'CH ' + finess, commune: 'Nantes', departement: '44', inutile: 1 });
  const premier = releverServices({ maternite: [lieu('1'), lieu('2')] }, '2026-12-01', null);
  assert.deepEqual([premier.debut, premier.changements], ['2026-12-01', []]);
  const second = releverServices({ maternite: [lieu('2'), lieu('3')] }, '2027-01-01', premier);
  assert.deepEqual(second.changements.map((c) => [c.sens, c.finess, c.entre]), [['ferme', '1', ['2026-12-01', '2027-01-01']], ['ouvre', '3', ['2026-12-01', '2027-01-01']]]);
  assert.deepEqual(releverServices({ maternite: [lieu('2'), lieu('3')] }, '2027-01-01', second).changements.length, 2, 'reconstruire le même mois n\'ajoute rien');
});

test('hors réseau : tous les fichiers du socle existent', () => {
  const site = new URL('../site/', import.meta.url);
  const service = readFileSync(new URL('hors-reseau.js', site), 'utf8');
  const fichiers = [.../FICHIERS = \[(.*?)\];/s.exec(service)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './' && !f.startsWith('donnees/'));
  const manifeste = JSON.parse(readFileSync(new URL('atlas.webmanifest', site), 'utf8'));
  for (const f of [...fichiers, ...manifeste.icons.map((i) => i.src)]) assert.ok(existsSync(new URL(f, site)), f);
  assert.match(readFileSync(new URL('index.html', site), 'utf8'), /rel="manifest" href="atlas\.webmanifest"/);
});

test('une maternité arrêtée est sortie de la liste pour de bon ; un déménagement dans la même commune n\'en est pas un', () => {
  const an = (...l) => new Map(l.map(([finess, insee, accouchements]) => [finess, { finess, nom: 'M' + finess, insee, commune: 'C' + insee, accouchements }]));
  const annees = new Map([[2021, an(['1', 'a', 500], ['2', 'b', 300], ['3', 'c', 200], ['5', 'e', 90])], [2022, an(['1', 'a', 510], ['4', 'b', 310], ['5', 'e', 80])], [2023, an(['1', 'a', 520], ['4', 'b', 320], ['3', 'c', 150])]]);
  const { derniere, comptes, fermees } = arretsDe(annees);
  assert.deepEqual([derniere, comptes], [2023, [[2021, 4], [2022, 3], [2023, 3]]]);
  assert.deepEqual(fermees.map((m) => [m.finess, m.annee, m.accouchements]), [['5', 2023, 80]], 'la 2 a déménagé, la 3 est revenue');

  const e = (finess, latitude) => ({ finess, nom: 'Maternité ' + finess, commune: 'Ville Cedex 2', departement: '44', latitude, longitude: 0 });
  const releve = releverMaternites(annees, () => ({ nom: 'Ancienne', commune: 'Bourg', departement: '44', latitude: 47, longitude: 0 }), [e('1', 47.5), e('5', 47), e('4', 47.1), e('6', 49)]);
  assert.deepEqual(releve.silencieuses, ['5'], 'encore autorisée, mais plus d\'accouchement déclaré');
  assert.deepEqual(releve.fermees[0].suites.map((s) => [s.finess, s.commune]), [['4', 'Ville'], ['1', 'Ville']], 'les plus proches, sans celle qui s\'est arrêtée');
  assert.match(pageMaternites({ naissances: releve, departements: [{ code: '44', nom: 'Loire-Atlantique' }], avecPage: new Set() }), /Ancienne<\/b> <small>· Bourg · 2023 · 80 accouchements/);
});

test('le flux d\'un département est un fichier Atom bien formé', () => {
  const mouvements = { liste: [{ sens: 'ferme', type: 'pharmacie', date: '2026-09-01', e: { finess: '440012345', nom: 'Pharmacie <du> Port & Cie', commune: 'Nantes', departement: '44' } }] };
  const services = { changements: [{ sens: 'ferme', service: 'maternite', entre: ['2026-10-01', '2026-11-01'], finess: '440000271', nom: 'CH', commune: 'Ancenis', departement: '44' }] };
  const nouvelles = nouvellesDe(mouvements, services); assert.deepEqual(nouvelles.map((n) => n.date), ['2026-11-01', '2026-09-01']);
  const flux = fluxAtom({ fichier: '44', nom: 'Loire-Atlantique', lien: 'departement/44.html', nouvelles, maj: '2026-11-01' });
  assert.match(flux, /Fermeture : Pharmacie &lt;du&gt; Port &amp; Cie \(Nantes\)/); assert.match(flux, /<updated>2026-11-01T00:00:00Z<\/updated>/);
  assert.equal((flux.match(/<entry>/g) || []).length, 2);
});

test('la commune se retrouve sous un nom mal écrit, abrégé ou ancien, et dans le doute rien ne change', async () => {
  const commune = (nom, code, ...codesPostaux) => ({ nom, code, codesPostaux, centre: { coordinates: [6, 49] } });
  const reconnaitre = reconnaitreCommune([commune('Petite-Rosselle', '57537', '57540'), commune('Ancy-Dornot', '57021', '57130'), commune('Ars-sur-Moselle', '57032', '57130'), commune('Boulay-Moselle', '57097', '57220'), commune('Bannay', '57048', '57220'),
    commune('Saint-Denis', '97411', '97400', '97490'), commune('Paris', '75056', '75015'), commune('Paris 15e Arrondissement', '75115', '75015'), commune('Vallon', '01001', '01000'), commune('Ballon', '01002', '01000'), commune('Évry-Courcouronnes', '91228', '91000')], [{ nom: 'Ancy-sur-Moselle', chefLieu: '57021' }]);
  const lu = (codePostal, ville) => { const r = reconnaitre(codePostal, ville); return r && [r.nom, r.officielle, r.corrigee]; };
  assert.deepEqual([lettresDEcart('imsming', 'insming'), lettresDEcart('', 'abc'), lettresDEcart('metz', 'metz')], [1, 3, 0]);
  assert.deepEqual(lu('57540', 'PETITE ROSSELLE'), ['Petite-Rosselle', '', false]); assert.deepEqual(lu('57540', 'PETITE ROSELLE'), ['Petite-Rosselle', '', true]);
  assert.deepEqual(lu('57130', 'ANCY SUR MOSELLE'), ['Ancy-sur-Moselle', 'Ancy-Dornot', false], 'l\'ancien nom reste écrit, la commune est connue');
  assert.deepEqual(lu('57220', 'BOULAY'), ['Boulay-Moselle', '', true]); assert.deepEqual(lu('91035', 'EVRY CEDEX'), ['Évry-Courcouronnes', '', true]);
  assert.deepEqual(lu('97490', 'STE CLOTILDE'), ['', 'Saint-Denis', false], 'un quartier garde son nom'); assert.deepEqual(lu('75015', 'PARIS'), ['Paris', '', false]);
  assert.equal(lu('01000', 'GALLON'), null, 'deux communes aussi proches l\'une que l\'autre'); assert.equal(lu('57220', 'VOLMERANGE'), null); assert.equal(lu('98000', 'MONACO'), null);
  assert.ok(cleAdresse({ ...CABINET, coordonnees_ville: 'NANTE' }, { nom: 'Nantes', corrigee: true }).endsWith('|Nantes'), 'l\'IGN reçoit le bon nom'); assert.ok(cleAdresse(CABINET, { nom: 'Nantes', corrigee: false }).endsWith('|NANTES'));

  const dossier = mkdtempSync(join(tmpdir(), 'atlas-noms-')); const colonnes = Object.keys(CABINET); const lignes = [['57540', 'PETITE ROSELLE'], ['57130', 'ANCY SUR MOSELLE']].map(([coordonnees_code_postal, coordonnees_ville]) => ({ ...CABINET, coordonnees_code_postal, coordonnees_ville }));
  writeFileSync(join(dossier, 'ps.csv'), [colonnes, ...lignes.map((l) => colonnes.map((c) => l[c]))].map((l) => l.join(';')).join('\n') + '\n');
  const r = await lireCabinets(dossier, new Map(), reconnaitre); const [rosselle, ancy] = O.cabinets([...r.metiers.get('generaliste').get('57').values()], 'generaliste', '57');
  assert.deepEqual([rosselle.commune, rosselle.officielle, ancy.commune, ancy.officielle, r.corrigees], ['Petite-Rosselle', '', 'Ancy-sur-Moselle', 'Ancy-Dornot', 1]);
  assert.deepEqual([C.dansLaCommune(ancy, { nom: 'Ancy-Dornot', codes: ['57130'] }), C.dansLaCommune(ancy, { nom: 'Ars-sur-Moselle', codes: ['57130'] })], [true, false]);
  const lieu = { nom: 'Ancy-Dornot', code: '57130', codes: ['57130'], latitude: 49, longitude: 6, departement: '57' }; const f = await C.composer({ rubrique: C.RUBRIQUES[0], lieu, departements: [{ code: '57', boite: [48, 5, 50, 8] }], charger: async () => ({ etablissements: [rosselle, ancy] }) });
  const html = C.rubriques([C.montrer(f, new Set())]); assert.ok(html.includes('rue du Port, Ancy-sur-Moselle'), 'la feuille dit l\'ancienne commune');
  const vire = await C.composer({ rubrique: C.RUBRIQUES[0], lieu: { ...lieu, nom: 'Vire Normandie' }, departements: [{ code: '57', boite: [48, 5, 50, 8] }], charger: async () => ({ etablissements: [{ ...ancy, commune: 'Vire', officielle: 'Vire Normandie' }] }) });
  assert.equal(vire.chezSoi[0].quartier, '', 'un ancien nom contenu dans le nouveau ne se répète pas');
});

test('la position d\'un cabinet est écartée quand elle tombe loin de sa commune', () => {
  const l = (coordonnees_voie, coordonnees_code_postal) => ({ coordonnees_voie, coordonnees_code_postal });
  assert.deepEqual(positionSure(l('4 rue Bory', '97410'), [-21.33, 55.47], [-21.31, 55.5]), [-21.33, 55.47]);
  assert.equal(positionSure(l('4 rue Bory', '97410'), [14.77, -61.17], [-21.31, 55.5]), null, 'l\'autre Saint-Pierre');
  assert.equal(positionSure(l('', '44700'), [47.27, -1.62], [47.27, -1.62]), null, 'sans rue, rien n\'est sûr');
  assert.deepEqual(positionSure(l('Bourg', '97370'), [3.64, -54.03], [2.9, -53.2]), [3.64, -54.03], 'les communes de Guyane sont vastes');
});

test('la feuille d\'une commune : ses adresses d\'abord, puis les plus proches', async () => {
  const lieu = { nom: 'Saint-Étienne-le-Bourg', code: '44999', codes: ['44999'], latitude: 47, longitude: 0, departement: '44' };
  const dedans = (commune, codePostal) => C.dansLaCommune({ commune, codePostal }, lieu);
  assert.deepEqual([dedans('St Étienne le Bourg', '44999'), dedans('Saint-Étienne-le-Bourg Cedex 2', '44998'), dedans('Saint-Étienne', '44999'), dedans('Saint-Étienne', '42000'), dedans('Autre', '44999')], [true, true, true, false, false]);
  const paris = { nom: 'Paris 15e Arrondissement', codes: ['75015'] };
  assert.deepEqual([C.dansLaCommune({ commune: 'Paris', codePostal: '75015' }, paris), C.dansLaCommune({ commune: 'Paris', codePostal: '75011' }, paris)], [true, false]);
  assert.deepEqual(['Nantes', 'Le Mans', 'Les Ulis', 'Paris 15e Arrondissement'].map(C.a), ['à Nantes', 'au Mans', 'aux Ulis', 'à Paris 15e']);

  const cabinet = (commune, latitude, ...personnes) => [latitude, 0, 'rue ' + latitude, commune === 'Loin' ? '44100' : '44999', commune, 0, personnes];
  const etablissements = O.cabinets([cabinet('Saint-Étienne-le-Bourg', 47.01, ['Dr A', '0240000001', 1], ['Dr B', '0240000001', 1], ['Dr C', '', 1]), cabinet('Voisine', 47.05, ['Dr <D>', '0240000002', 1]), cabinet('Loin', 48.8, ['Dr E', '0240000003', 1])], 'generaliste', '44');
  const departements = [{ code: '44', boite: [46, -1, 49, 1] }]; const rubrique = C.RUBRIQUES[0];
  const r = await C.composer({ rubrique, lieu, departements, charger: async () => ({ etablissements }) });
  assert.deepEqual(r.chezSoi.map((x) => [x.noms.join(), x.telephone]), [['Dr A,Dr B', '0240000001'], ['Dr C', '']], 'une ligne par numéro, ceux que l\'on peut appeler d\'abord');
  assert.deepEqual(r.ailleurs.map((x) => x.noms[0]), ['Dr <D>'], 'à 200 km, ce n\'est plus près de chez soi');
  assert.deepEqual(C.montrer(r, new Set([r.chezSoi[1].cle])).lignes.map((x) => x.noms[0]), ['Dr A', 'Dr <D>'], 'une ligne retirée ne revient pas');
  const rub = (min, max, n) => ({ rubrique: { min, max }, chezSoi: Array.from({ length: n }, (x, i) => ({ cle: String(i) })) }); const place = (n) => (x) => x.reduce((s, y) => s + y, 0) <= n;
  assert.deepEqual([[99], [8], [3]].map(([n]) => C.repartir([rub(3, 10, 40), rub(1, 6, 6), rub(2, 2, 0)], new Set(), place(n))), [[10, 6, 2], [4, 2, 2], [3, 1, 2]], 'une adresse de plus à chacune, tant que la page suffit');
  const html = C.feuille({ lieu, liste: [C.montrer(r, new Set())], mot: '<b>mot</b>', jour: '2026-12-21', france: { instantane: '2026-12-01' }, adresse: C.module(lieu, C.BASE) });
  assert.ok(html.includes('Dr &lt;D&gt;') && html.includes('&lt;b&gt;mot') && html.includes('tel:0240000002') && html.includes('class="qr"'));

  assert.deepEqual(C.lireAdresse(C.ecrireAdresse({ code: '44150', nom: 'Vair-sur-Loire' }, ['ehpad', 'pharmacie', 'rien'])), { code: '44150', nom: 'Vair-sur-Loire', cles: ['pharmacie', 'ehpad'] });
  assert.deepEqual(C.lireAdresse(C.ecrireAdresse({ code: '44000', nom: 'L\'Île/"x' }, C.BASE)).nom, 'L\'Île/"x'); assert.equal(C.lireAdresse('#nantes'), null);
});

test('le logo de la mairie perd ses marges et prend la place de celui de l\'atlas', async () => {
  await import('../site/logo.js'); const { cadre } = globalThis.AtlasLogo; const V = [0, 0, 0, 0]; const B = [255, 255, 255, 255]; const R = [180, 20, 30, 255];
  const image = (...p) => Uint8ClampedArray.from(p.flat());
  assert.deepEqual(cadre(image(B, B, B, B, B, R, R, B, B, B, B, B), 4, 3), { x: 1, y: 1, l: 2, h: 1, clair: false }, 'marges blanches');
  assert.deepEqual(cadre(image(V, V, V, V, B, B, V, V, V), 3, 3), { x: 1, y: 1, l: 2, h: 1, clair: true }, 'logo blanc sur fond transparent');
  assert.deepEqual(cadre(image(R, B, B, B), 2, 2), { x: 0, y: 0, l: 2, h: 2, clair: false }, 'fond coloré : on ne rogne pas');
  assert.equal(cadre(image(B, B, B, B), 2, 2), null); assert.equal(cadre(image(V, V, V, V), 2, 2), null);
  const C = globalThis.AtlasComposer; const de = (logo) => C.feuille({ lieu: { nom: 'Château-Gontier-sur-Mayenne', code: '53200', departement: '53' }, liste: [], mot: '', jour: '2026-12-21', france: { instantane: '2026-12-01' }, logo });
  const taille = (html) => Number(/class="nom" style="font-size:([\d.]+)em/.exec(html)[1]);
  const avec = de({ src: 'data:image/png;base64,"<', ratio: 4, clair: false }); assert.ok(avec.includes('width:10.00em;height:2.50em') && avec.includes('base64,&quot;&lt;') && !de().includes('class="mairie')); assert.ok(taille(avec) < taille(de()), 'le nom laisse la place au logo');
});

test('le code QR a la taille de sa version et refuse un texte trop long', () => {
  const { modules, svg } = globalThis.AtlasQr;
  assert.deepEqual(['a', 'x'.repeat(62), 'x'.repeat(63), 'x'.repeat(180), 'x'.repeat(412)].map((t) => modules(t).length), [21, 33, 37, 53, 77]);
  const m = modules('https://atlas-des-soins.irreductix.fr/module.html#44000/Nantes');
  assert.equal(m[0].slice(0, 8).map(Number).join(''), '11111110'); assert.equal(createHash('sha256').update(m.map((l) => l.map(Number).join('')).join()).digest('hex').slice(0, 12), '074d27388f51', 'code relu par un décodeur le 21 décembre 2026');
  assert.equal(svg('x'.repeat(500), ''), '');
});
