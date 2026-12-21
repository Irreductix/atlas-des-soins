// Les professionnels installés en cabinet, d'après l'annuaire santé de l'Assurance maladie (Licence Ouverte).
// Seules des coordonnées professionnelles sont gardées : nom, adresse, téléphone, secteur. Aucune page ne leur est consacrée.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { lireCsv } from './finess.mjs';
import { adresseLisible, communeLisible, nomLisible, nomPropre } from './noms.mjs';
import { cleAdresse } from './positions.mjs';

import '../site/outils.js';

const O = globalThis.AtlasOutils;
const MEDECINS = 'Médecins en cabinet'; const SOIGNANTS = 'Autres soignants en cabinet'; const MATERIEL = 'Équipement et transport';

// secteurs : le secteur conventionnel a un sens pour le patient (dépassements possibles). docteur : le nom s'écrit « Dr ».
const medecin = (cle, nom, ...codes) => ({ cle, groupe: MEDECINS, nom, codes, docteur: 1, secteurs: 1 });
export const PROFESSIONS = [
  medecin('generaliste', 'Médecin généraliste', '01', '22', '23'), medecin('allergologue', 'Allergologue', '85'), medecin('cardiologue', 'Cardiologue', '03'),
  medecin('cancerologue', 'Cancérologue', '73', '74', '76'), medecin('chirurgien-orthopediste', 'Chirurgien orthopédiste', '41'), medecin('chirurgien-visceral', 'Chirurgien viscéral ou général', '04', '49'),
  medecin('chirurgien-plasticien', 'Chirurgien plasticien', '46'), medecin('dermatologue', 'Dermatologue', '05'), medecin('endocrinologue', 'Endocrinologue, diabétologue', '42'),
  medecin('gastro', 'Gastro-entérologue', '08'), medecin('geriatre', 'Gériatre', '34'), medecin('gynecologue', 'Gynécologue', '07', '70', '77', '79'),
  medecin('vasculaire', 'Médecin vasculaire (angiologue)', '84'), medecin('reeducation', 'Médecin de rééducation', '31'), medecin('interniste', 'Médecine interne', '09'),
  medecin('nephrologue', 'Néphrologue', '35'), medecin('neurologue', 'Neurologue', '32', '17'), medecin('ophtalmologue', 'Ophtalmologue', '15'),
  medecin('orl', 'ORL', '11'), medecin('pediatre', 'Pédiatre', '12'), medecin('pneumologue', 'Pneumologue', '13'), medecin('psychiatre', 'Psychiatre', '33', '75'),
  medecin('radiologue', 'Radiologue', '06'), medecin('rhumatologue', 'Rhumatologue', '14'), medecin('stomatologue', 'Stomatologue, chirurgien maxillo-facial', '18', '44', '45', '69'), medecin('urologue', 'Urologue', '16'),
  { cle: 'dentiste', groupe: SOIGNANTS, nom: 'Dentiste', codes: ['19', '53', '54'], docteur: 1 }, { cle: 'orthodontiste', groupe: SOIGNANTS, nom: 'Orthodontiste', codes: ['36'], docteur: 1 },
  { cle: 'infirmier', groupe: SOIGNANTS, nom: 'Infirmier ou infirmière', codes: ['24'] }, { cle: 'kine', groupe: SOIGNANTS, nom: 'Kinésithérapeute', codes: ['26'] },
  { cle: 'sage-femme', groupe: SOIGNANTS, nom: 'Sage-femme', codes: ['21'] }, { cle: 'orthophoniste', groupe: SOIGNANTS, nom: 'Orthophoniste', codes: ['28'] },
  { cle: 'orthoptiste', groupe: SOIGNANTS, nom: 'Orthoptiste', codes: ['29'] }, { cle: 'podologue', groupe: SOIGNANTS, nom: 'Pédicure-podologue', codes: ['27'] },
  { cle: 'opticien', groupe: MATERIEL, nom: 'Opticien', codes: ['64'], societe: 1 }, { cle: 'audioprothesiste', groupe: MATERIEL, nom: 'Audioprothésiste', codes: ['65'], societe: 1 },
  { cle: 'materiel', groupe: MATERIEL, nom: 'Matériel médical', codes: ['60', '61', '62'], societe: 1 }, { cle: 'ambulance', groupe: MATERIEL, nom: 'Ambulance', codes: ['55'], societe: 1 },
];
const PAR_CODE = new Map(PROFESSIONS.flatMap((p) => p.codes.map((c) => [c, p])));
// Un généraliste qui n'exerce plus que cette discipline n'est pas celui qu'on cherche pour une consultation ordinaire.
const EXCLUSIFS = [[/^Angiologue/, 'vasculaire'], [/^Allergologue/, 'allergologue']];

/** L'empreinte d'un professionnel qui a demandé son retrait : son nom n'est ainsi écrit nulle part. */
export const empreinte = (nom, prenom, codePostal) => createHash('sha256').update(O.mots(`${nom} ${prenom} ${codePostal}`).join(' ')).digest('hex').slice(0, 24);
// Les internes et remplaçants sont inscrits comme généralistes à l'adresse de leur hôpital, sans téléphone : on n'y consulte pas.
const FOULE = 15; // généralistes sans téléphone à une même adresse
const RETRAITS = new Set(JSON.parse(readFileSync(new URL('./retraits.json', import.meta.url), 'utf8')));

const numero = (t) => { const n = String(t || '').replace(/\D/g, ''); return /^0[1-9]\d{8}$/.test(n) ? n : ''; };

/** La profession d'une ligne de l'annuaire, ou null si elle ne doit pas paraître. */
export function professionDeLigne(l) {
  if (/interdiction/i.test(l.nature_exercice_libelle)) return null;
  const p = PAR_CODE.get(l.specialite_code); if (!p) return null;
  if (/exercice exclusif/.test(l.activite_particuliere_libelle)) {
    const autre = EXCLUSIFS.find(([motif]) => motif.test(l.activite_particuliere_libelle))?.[1];
    return autre ? PROFESSIONS.find((x) => x.cle === autre) : null;
  }
  return p;
}

/** Le secteur : 1 sans dépassement, 2 dépassements possibles, 3 dépassements encadrés (OPTAM), 4 non conventionné, 0 sans objet. */
export function secteurDeLigne(l, profession) {
  if (l.secteur_conventionnel_code === '0') return 4;
  if (!profession.secteurs) return 0;
  return l.secteur_conventionnel_code === '1' ? 1 : l.option_tarifaire_code ? 3 : l.secteur_conventionnel_code ? 2 : 0;
}

/** Le département d'un code postal ; la Corse et l'outre-mer ont leurs règles. */
export function departementDe(codePostal) {
  if (codePostal === '97133') return '977'; if (codePostal === '97150') return '978';
  return /^9[78]/.test(codePostal) ? codePostal.slice(0, 3) : /^20[01]/.test(codePostal) ? '2A' : /^20/.test(codePostal) ? '2B' : codePostal.slice(0, 2);
}

const ECART = 30; // km du centre de la commune au-delà desquels une position est fausse ; la Guyane a des communes plus vastes

/** La position trouvée pour une adresse, si elle tient debout : une rue écrite, et le bon coin de France. */
export function positionSure(l, trouvee, repli) {
  if (!trouvee || !String(l.coordonnees_voie || '').trim()) return null;
  return repli && departementDe(l.coordonnees_code_postal) !== '973' && O.km(...trouvee, ...repli) > ECART ? null : trouvee;
}

/**
 * Lit l'annuaire et range les professionnels par métier, département et adresse.
 * Une ligne : [latitude, longitude, adresse, code postal, commune, position approchée (0 ou 1), [[nom, téléphone, secteur], …], commune officielle si elle porte un autre nom]
 * @param {Map<string, [number, number] | null>} positions
 * @param {(codePostal: string, ville: string) => { place: [number, number], nom: string, officielle: string, corrigee: boolean } | null} reconnaitre voir communes.mjs
 */
export async function lireCabinets(dossier, positions, reconnaitre) {
  const metiers = new Map(PROFESSIONS.map((p) => [p.cle, new Map()])); let professionnels = 0; let sansPosition = 0; let approches = 0; const corrigees = new Set();
  const telephones = []; // pharmacies et laboratoires, pour compléter le répertoire
  for await (const l of lireCsv(join(dossier, 'ps.csv'))) {
    const commune = reconnaitre(l.coordonnees_code_postal, l.coordonnees_ville); const repli = commune?.place ?? null; if (commune?.corrigee) corrigees.add(l.coordonnees_code_postal + ' ' + l.coordonnees_ville);
    const place = positionSure(l, positions.get(cleAdresse(l, commune)), repli); const telephone = numero(l.coordonnees_num_tel);
    if (telephone && ['50', '51', '30', '39', '40'].includes(l.specialite_code)) telephones.push({ famille: /^5/.test(l.specialite_code) ? 5 : 4, nom: l.ps_activite_raison_sociale || l.ps_activite_nom, codePostal: l.coordonnees_code_postal, place, telephone });
    const p = professionDeLigne(l); if (!p || RETRAITS.has(empreinte(l.ps_activite_nom, l.ps_activite_prenom, l.coordonnees_code_postal))) continue;
    const ou = place ?? repli;
    if (!ou) { sansPosition++; continue; }
    const personne = `${p.docteur ? 'Dr ' : ''}${nomPropre(l.ps_activite_prenom)} ${nomPropre(l.ps_activite_nom)}`.trim();
    const nom = p.societe ? nomLisible(l.ps_activite_raison_sociale || l.ps_activite_nom) : personne; if (!nom) continue;
    const code = departementDe(l.coordonnees_code_postal); const departements = metiers.get(p.cle);
    if (!departements.has(code)) departements.set(code, new Map());
    const adresse = adresseLisible(l.coordonnees_voie || l.coordonnees_lieu_dit); const lieux = departements.get(code); const cle = `${O.simple(adresse)}|${l.coordonnees_code_postal}|${ou[0].toFixed(4)}|${ou[1].toFixed(4)}`;
    if (!lieux.has(cle)) lieux.set(cle, [Math.round(ou[0] * 1e5) / 1e5, Math.round(ou[1] * 1e5) / 1e5, adresse, l.coordonnees_code_postal, commune?.nom || communeLisible(l.coordonnees_ville), place ? 0 : 1, [], ...(commune?.officielle ? [commune.officielle] : [])]);
    const gens = lieux.get(cle)[6]; const connu = gens.find((g) => g[0] === nom);
    if (connu) { connu[1] ||= telephone; continue; }
    gens.push([nom, telephone, secteurDeLigne(l, p)]); professionnels++; if (!place) approches++;
  }
  let hospitaliers = 0;
  for (const lieux of metiers.get('generaliste').values()) for (const [cle, lieu] of lieux) {
    const joignables = lieu[6].filter((g) => g[1]); const muets = lieu[6].length - joignables.length; if (muets < FOULE) continue;
    hospitaliers += muets; professionnels -= muets; if (lieu[5]) approches -= muets;
    if (joignables.length) lieu[6] = joignables; else lieux.delete(cle);
  }
  for (const departements of metiers.values()) for (const lieux of departements.values()) for (const lieu of lieux.values()) lieu[6].sort((a, b) => a[0].localeCompare(b[0], 'fr'));
  return { metiers, professionnels, hospitaliers, sansPosition, approches, telephones, corrigees: corrigees.size };
}

/** Les téléphones des centres de santé de l'annuaire, par numéro FINESS. */
export async function lireCentres(dossier) {
  const parFiness = new Map();
  for await (const l of lireCsv(join(dossier, 'cds.csv'))) { const t = numero(l.coordonnees_num_tel); if (t && !parFiness.has(l.etab_finess)) parFiness.set(l.etab_finess, t); }
  return parFiness;
}

/** Donne aux pharmacies et laboratoires sans téléphone celui de l'annuaire : même code postal, et même nom ou même endroit. */
export function completerTelephones(etablissements, telephones, centres) {
  const parLieu = new Map(); let n = 0;
  for (const t of telephones) { const k = t.famille + '|' + t.codePostal; if (!parLieu.has(k)) parLieu.set(k, []); parLieu.get(k).push({ ...t, mots: new Set(O.mots(t.nom).filter((m) => m.length > 2 && !BANALS.has(m))) }); }
  for (const e of etablissements) {
    if (e.telephone) continue;
    let telephone = centres.get(e.finess);
    if (!telephone && (e.famille === 4 || e.famille === 5)) {
      const mots = O.mots(`${e.nom} ${e.nomCourt}`).filter((m) => m.length > 2 && !BANALS.has(m));
      const notes = (parLieu.get(e.famille + '|' + e.codePostal) ?? []).map((t) => {
        const metres = t.place && e.latitude !== null ? 1000 * O.km(e.latitude, e.longitude, t.place[0], t.place[1]) : 500;
        return { t, commun: new Set(mots.filter((m) => t.mots.has(m))).size, metres };
      }).filter((x) => x.metres < 60 || (x.commun > 0 && x.metres < 400)).sort((a, b) => b.commun - a.commun || a.metres - b.metres);
      // Deux candidates à égalité : mieux vaut pas de numéro qu'un mauvais numéro.
      if (notes.length && !(notes[1] && notes[1].t.telephone !== notes[0].t.telephone && notes[1].commun === notes[0].commun && notes[1].metres - notes[0].metres < 40)) telephone = notes[0].t.telephone;
    }
    if (telephone) { e.telephone = telephone; e.telephoneAmeli = 1; n++; }
  }
  return n;
}
const BANALS = new Set('pharmacie pharmacies selarl sarl selas selasu snc eurl sel les des grande nouvelle lbm laboratoire laboratoires site biologie medicale analyses'.split(' '));
