// Prix des EHPAD déclarés à la CNSA : un fichier arrêté au 31 décembre de chaque année (AAAA.csv), puis un fichier
// par mois de l'année en cours (AAAAMM.csv). Pour chaque établissement, la dernière déclaration l'emporte.

import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { lireCsv } from './finess.mjs';

// Le fichier est publié tel que saisi : quelques prix d'un centime ou de 777 euros y traînent.
const entre = (texte, minimum, maximum) => {
  const n = Number(String(texte || '').replace(',', '.'));
  return n >= minimum && n <= maximum ? n : null;
};
const sejour = (texte) => entre(texte, 20, 400);
const dependance = (texte) => entre(texte, 1, 80);

/** Les prix d'une ligne du fichier, ou null si aucun prix d'hébergement n'est lisible. */
export function prixDeLigne(l) {
  const prix = {
    seule: sejour(l.prixHebPermCs), double: sejour(l.prixHebPermCd), aideSeule: sejour(l.prixHebPermCsa), aideDouble: sejour(l.prixHebPermCda),
    tempSeule: sejour(l.prixHebTempCs) ?? sejour(l.prixHebTempCsa),
    gir12: dependance(l.TARIF_GIR_12), gir34: dependance(l.TARIF_GIR_34), gir56: dependance(l.TARIF_GIR_56), date: (l.DATE_MAJ || '').slice(0, 10),
  };
  for (const cle of Object.keys(prix)) if (prix[cle] === null) delete prix[cle];
  return prix.seule || prix.double || prix.aideSeule || prix.aideDouble ? prix : null;
}

/** Le prix par jour qui résume un EHPAD dans une liste : la chambre seule, à défaut celle réservée à l'aide sociale (prixAide vaut alors 1). */
export function prixAffiche(prix) {
  return prix?.seule ? { prix: prix.seule } : prix?.aideSeule ? { prix: prix.aideSeule, prixAide: 1 } : {};
}

/** @returns {Promise<Map<string, object>>} les prix par numéro FINESS d'établissement */
export async function lirePrix(dossier) {
  const parFiness = new Map();
  for (const fichier of readdirSync(dossier).filter((f) => /^\d{4}(\d\d)?\.csv$/.test(f)).sort((a, b) => a.padEnd(10, '0').localeCompare(b.padEnd(10, '0')))) {
    for await (const l of lireCsv(join(dossier, fichier))) {
      const prix = prixDeLigne(l); const connu = parFiness.get(l.finessEt);
      if (prix && (!connu || prix.date >= connu.date)) parFiness.set(l.finessEt, prix);
    }
  }
  return parFiness;
}
