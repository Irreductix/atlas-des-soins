// Positions des adresses de cabinets : un fichier « adresse ; latitude ; longitude », gardé d'un mois sur l'autre.
// Une adresse introuvable y figure sans position, pour ne pas être redemandée.

import { existsSync, readFileSync } from 'node:fs';

const propre = (s) => String(s || '').replace(/[;"\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

/** L'adresse d'une ligne de l'annuaire santé, telle qu'elle sert de clé et se demande à l'IGN ; reconnue : voir communes.mjs. */
export const cleAdresse = (l, reconnue) => [l.coordonnees_voie, l.coordonnees_code_postal, reconnue?.corrigee ? reconnue.nom : l.coordonnees_ville].map(propre).join('|');

/** @returns {Map<string, [number, number] | null>} */
export function lirePositions(chemin) {
  const positions = new Map();
  if (!chemin || !existsSync(chemin)) return positions;
  for (const ligne of readFileSync(chemin, 'utf8').split('\n')) {
    const [cle, latitude, longitude] = ligne.split(';');
    if (cle) positions.set(cle, latitude ? [Number(latitude), Number(longitude)] : null);
  }
  return positions;
}
