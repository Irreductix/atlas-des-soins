// Les répertoires écrivent en capitales, sans accents, avec des abréviations. Ici, on rend ces textes lisibles.
// src/accents.json : pour chaque mot, sa forme accentuée la plus courante dans les communes de France et dans Acceslibre.

import { readFileSync } from 'node:fs';

import '../site/outils.js';

const O = globalThis.AtlasOutils;
const ACCENTS = new Map(Object.entries(JSON.parse(readFileSync(new URL('./accents.json', import.meta.url), 'utf8'))));

const majuscule = (s) => s.replace(/^[a-zà-ÿœ]/, (c) => c.toUpperCase());
const accentuer = (s) => s.replace(/[A-Za-zÀ-ÿœŒ]+/g, (m) => {
  if (/[À-ÿœŒ]/.test(m) || (m.length < 5 && m === m.toUpperCase())) return m;
  const a = ACCENTS.get(m.toLowerCase()); return a ? (m[0] === m[0].toLowerCase() ? a : majuscule(a)) : m;
});
/** Saint et Sainte, en toutes lettres et liés au nom qui suit. */
const saints = (s) => s.replace(/(^|[\s\-'(])S(?:ain)?t(e?)[\s.-]+(?=[A-ZÀ-Ý])/g, (_, avant, e) => `${avant}Saint${e}-`);
const elisions = (s) => s.replace(/ ([DL]) (?=[AEIOUYÉÈÊÎÔH][a-zà-ÿ])/g, (_, l) => ` ${l.toLowerCase()}'`);

const ENTIERS = [
  [/\bHôtel[- ]Dieu\b/g, 'Hôtel-Dieu'], [/\bQuinze Vingts\b/g, 'Quinze-Vingts'], [/\bNotre Dame\b/g, 'Notre-Dame'], [/\bSacre Coeur\b/g, 'Sacré-Cœur'], [/\bCoeur\b/g, 'Cœur'], [/\bSoeurs?\b/g, (m) => m.replace('oe', 'œ')],
  [/\bMedico[- ](social|psycho|educatif)/gi, (m) => majuscule(m.toLowerCase()).replace('Medico', 'Médico').replace(' ', '-')], [/\bMédico[- ](Social|Psycho|Educatif|Éducatif|Pédagogique)/g, (_, b) => 'Médico-' + b.toLowerCase()],
  [/\bFranche[- ]Comte\b/g, 'Franche-Comté'], [/\bCtre\b/g, 'Centre'], [/\bHop\b/g, 'Hôpital'], [/\bHD?J\b/g, 'Hôpital de jour'], [/\bServ\b/g, 'Service'], [/\bSce\b/g, 'Service'], [/\bRes\b/g, 'Résidence'], [/\bSejour\b/g, 'Séjour'], [/\bAss(?:oc)?\b(?! ?\.)/g, 'Association'],
  [/ a (?=(?:la |l'|domicile|dom |temps|usage|caractère|vocation|proximité|distance|visée|moyen|long|court|haut|destination))/gi, ' à '],
];
// L'Assistance publique nomme ses sites « GHU APHP <groupe> SITE <hôpital> » : c'est l'hôpital que l'on cherche.
const GHU = /^GHU\s+AP-?HP\s+.+?\s+SITE\s+(.+)$/i;
const PARTICULIER = /^(hopital|hotel|centre|clinique|institut|maison|site|la |les |l')/i;

/** Le nom d'un établissement ou d'un organisme. */
export function nomLisible(brut) {
  let s = String(brut || '').replace(/[\s_]+/g, ' ').trim(); const ghu = GHU.exec(s); if (ghu) s = (PARTICULIER.test(ghu[1]) ? '' : 'HOPITAL ') + ghu[1] + ' APHP';
  s = elisions(saints(accentuer(O.titre(s))));
  for (const [motif, remplacement] of ENTIERS) s = s.replace(motif, remplacement);
  return ghu ? s.replace(/ APHP$/, ' (AP-HP)') : s;
}

const VOIES = { R: 'rue', AV: 'avenue', RTE: 'route', BD: 'boulevard', PL: 'place', CHE: 'chemin', CHEM: 'chemin', ALL: 'allée', IMP: 'impasse', QU: 'quai', QUAI: 'quai', CRS: 'cours', LD: 'lieu-dit', SQ: 'square', LOT: 'lotissement', RES: 'résidence', GR: 'Grande Rue', PAS: 'passage', FG: 'faubourg', DOM: 'domaine', RPT: 'rond-point', VOI: 'voie', MTE: 'montée', ESP: 'esplanade', ESPA: 'espace', COUR: 'cour', TRA: 'traverse', CITE: 'cité', PROM: 'promenade', PARC: 'parc', MAIL: 'mail', HAM: 'hameau', VLA: 'villa', ZONE: 'zone', RLE: 'ruelle', IMM: 'immeuble', CTRE: 'centre', CHS: 'chaussée', COTE: 'côte', SEN: 'sente', CLOS: 'clos', CAR: 'carrefour', GAL: 'galerie', PTE: 'porte', VAL: 'val' };
/** Un type de voie abrégé, en toutes lettres. */
export const voieLisible = (type) => VOIES[type] ?? type;

const TYPES = /^((?:\d+\s*(?:bis|ter|quater|[a-z])?\s*[,-]?\s*)*)(Rue|Avenue|Route|Boulevard|Place|Chemin|Allée|Allee|Impasse|Quai|Cours|Square|Passage|Faubourg|Montée|Résidence|Rond[- ]Point|Voie|Esplanade|Promenade|Parc|Hameau|Ruelle|Lieu[- ]Dit|Cité|Chaussée|Lotissement|Domaine)(?=\s)/i;
const CRIES = /(?<![\wÀ-ÿ])(?:(?:DE|DU|DES|LA|LE|LES) )*[A-ZÀ-Þ][A-ZÀ-Þ'-]{3,}(?![\wÀ-ÿ])/g; // un nom resté en capitales : « avenue FOCH »

export function adresseLisible(brut) {
  const s = elisions(saints(accentuer(O.titre(brut).replace(CRIES, (mots) => O.titre(mots).replace(/^(De|Du|Des|La|Le|Les)(?= )/, (m) => m.toLowerCase())))));
  return s.replace(TYPES, (_, n, type) => n.replace(/(\d)\s*([A-Z]|Bis|Ter|Quater)\b/g, (m, a, b) => `${a} ${b.length > 1 ? b.toLowerCase() : b}`) + type.toLowerCase());
}

/** Une commune sans nom officiel connu : celle d'une adresse postale. */
export const communeLisible = (brut) => saints(accentuer(O.titre(brut))).replace(/ Cedex.*$/i, '').replace(/(\S) (\d+)$/, '$1 $2');

/** Le nom d'une personne ou d'une enseigne : capitales aux initiales, sans toucher au reste, et sans deviner d'accent. */
export const nomPropre = (brut) => String(brut || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|[\s'\-.&/(])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase());
