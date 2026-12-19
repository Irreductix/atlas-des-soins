// Logos des établissements : src/logos.json dit quelles entités juridiques portent chaque image de site/logos,
// avec son auteur, sa licence et sa page sur Wikimedia Commons. N'y figurent que des logos sous licence libre
// ou du domaine public, rattachés à la main par numéro FINESS d'entité.

import { readFileSync } from 'node:fs';

export const LOGOS = JSON.parse(readFileSync(new URL('./logos.json', import.meta.url), 'utf8'));
const PAR_ENTITE = new Map(LOGOS.flatMap((l) => l.ej.map((ej) => [ej, l])));
const PAR_NOM = LOGOS.filter((l) => l.motif).map((l) => [new RegExp(`\\b${l.motif}\\b`), l]);

/** Le logo d'un établissement et de quoi le créditer, ou null : par son entité juridique, sinon par son enseigne. */
export function logoDe(e) {
  const l = PAR_ENTITE.get(e.ejFiness) ?? PAR_NOM.find(([motif]) => motif.test(`${e.nom} ${e.nomCourt ?? ''}`))?.[1];
  return l ? { fichier: l.fichier, nom: l.nom, auteur: l.auteur, licence: l.licence, source: l.source } : null;
}
