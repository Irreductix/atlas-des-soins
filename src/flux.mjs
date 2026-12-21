// Un flux Atom par département, et un pour la France : ce qui a ouvert ou fermé, à suivre dans un lecteur de flux.

import '../site/outils.js';
import '../site/fiche.js';
import { SUIVIS } from './mouvements.mjs';

const O = globalThis.AtlasOutils; const F = globalThis.AtlasFiche;
const UN = { pharmacie: 'Pharmacie', labo: 'Laboratoire', sante: 'Centre ou maison de santé', ehpad: 'EHPAD' };

/** Les nouvelles, de la plus récente à la plus ancienne : { cle, date, titre, texte, departement }. */
export function nouvellesDe(mouvements, services) {
  const nouvelles = mouvements.liste.filter((m) => SUIVIS.some((s) => s.cle === m.type)).map((m) => ({
    cle: `${m.e.finess}-${m.sens}`, date: m.date, departement: m.e.departement, titre: `${m.sens === 'ouvre' ? 'Ouverture' : 'Fermeture'} : ${m.e.nom} (${m.e.commune})`,
    texte: `${UN[m.type]} à ${m.e.commune}, ${m.sens === 'ouvre' ? 'ouverture' : 'fermeture'} le ${O.date(m.date)} d'après le répertoire national.`,
  }));
  for (const c of services.changements) nouvelles.push({
    cle: `${c.finess}-${c.service}-${c.sens}-${c.entre[1]}`, date: c.entre[1], departement: c.departement, titre: `${c.service === 'urgences' ? 'Urgences' : 'Maternité'} : ${c.nom} (${c.commune}) ${c.sens === 'ferme' ? 'ne figure plus au répertoire' : 'figure désormais au répertoire'}`,
    texte: `Constaté entre le ${O.date(c.entre[0])} et le ${O.date(c.entre[1])}. À vérifier auprès de l'établissement.`,
  });
  return nouvelles.sort((a, b) => b.date.localeCompare(a.date) || a.cle.localeCompare(b.cle));
}

/** @param {object} o fichier (code du département ou « france »), nom, lien, nouvelles, maj (AAAA-MM-JJ) */
export function fluxAtom({ fichier, nom, lien, nouvelles, maj }) {
  const instant = (jour) => `${jour}T00:00:00Z`; const e = O.echapper;
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="fr">
<title>${e(nom)} : ce qui ouvre et ferme | L'atlas des soins</title>
<id>${F.SITE}flux/${fichier}.xml</id>
<link rel="self" href="${F.SITE}flux/${fichier}.xml"/>
<link href="${F.SITE}${lien}"/>
<updated>${instant(maj)}</updated>
<author><name>L'atlas des soins</name></author>
${nouvelles.map((n) => `<entry><title>${e(n.titre)}</title><id>${F.SITE}flux/${n.departement}#${n.cle}</id><updated>${instant(n.date)}</updated><link href="${F.SITE}${n.departement ? `departement/${n.departement}.html#mouvements` : lien}"/><summary>${e(n.texte)}</summary></entry>`).join('\n')}
</feed>
`;
}
