// Évaluations des établissements et services sociaux et médico-sociaux (EHPAD, handicap, aide à domicile…),
// publiées par la Haute Autorité de santé : une classe de A à D, une note sur 100 et trois chapitres notés de 1 à 4.

import { dateExcel, lireXlsx } from './xlsx.mjs';

const CHAPITRES = [['cotation_chapitre_1', 'La personne accompagnée'], ['cotation_chapitre_2', 'Les professionnels'], ['cotation_chapitre_3', 'L\'établissement ou le service']];
const COLONNES = ['finess_geo', 'eval_date_fin', 'multi_essms', 'essms_categ_finess_code', 'moy_objectifs_100', 'nb_ci', 'nb_ci_sup_3_5', 'indice_qualite', ...CHAPITRES.map((c) => c[0])];

const arrondi = (n) => Math.round(n * 10) / 10;

/** L'évaluation d'une ligne du classeur, ou null si elle n'a pas de classe. */
export function evaluationDeLigne(l) {
  if (!/^[ABCD]$/.test(l.indice_qualite)) return null;
  return {
    classe: l.indice_qualite, note: arrondi(Number(l.moy_objectifs_100)), date: dateExcel(l.eval_date_fin), commune: /^(1|true|vrai)$/i.test(l.multi_essms) ? 1 : 0,
    imperatifs: [Number(l.nb_ci_sup_3_5), Number(l.nb_ci)], chapitres: CHAPITRES.map(([c, nom]) => [nom, Math.round(Number(l[c]) * 100) / 100]).filter((c) => c[1] >= 1),
  };
}

/** @returns {Map<string, object>} la dernière évaluation de chaque établissement, avec la moyenne de sa catégorie */
export function lireEvaluations(chemin) {
  const parFiness = new Map();
  for (const l of lireXlsx(chemin, COLONNES)) {
    const e = evaluationDeLigne(l); const finess = l.finess_geo.padStart(9, '0');
    if (e && !(parFiness.get(finess)?.e.date > e.date)) parFiness.set(finess, { e, categorie: l.essms_categ_finess_code });
  }
  const sommes = new Map();
  for (const { e, categorie } of parFiness.values()) { const s = sommes.get(categorie) ?? [0, 0]; s[0] += e.note; s[1]++; sommes.set(categorie, s); }
  return new Map([...parFiness].map(([finess, { e, categorie }]) => { const [total, n] = sommes.get(categorie); return [finess, n >= 30 ? { ...e, france: arrondi(total / n) } : e]; }));
}
