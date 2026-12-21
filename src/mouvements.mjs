// Ce qui a ouvert ou fermé : d'un côté les établissements, dont le répertoire donne les dates ; de l'autre les services
// d'urgences et les maternités, dont il ne donne pas la date d'arrêt : on compare leur liste à celle du mois précédent.

import '../site/outils.js';

const O = globalThis.AtlasOutils;

export const SUIVIS = [
  { cle: 'pharmacie', nom: 'Pharmacies', categories: ['620'] },
  { cle: 'labo', nom: 'Laboratoires d\'analyses', categories: ['611'] },
  { cle: 'sante', nom: 'Centres et maisons de santé', categories: ['124', '603'] },
  { cle: 'ehpad', nom: 'EHPAD', categories: ['500', '501'] },
];
export const SERVICES = [
  { cle: 'urgences', nom: 'Urgences', motif: (a) => /^Médecine d'urgence/.test(a.activite) && /Structure des urgences/i.test(a.objet) },
  { cle: 'maternite', nom: 'Maternités', motif: (a) => /obstétrique/i.test(a.activite) && /Gynécologie obstétrique/i.test(a.objet) },
];
const JOUR = 864e5; const PROCHES = 200; // jours entre une fermeture et l'ouverture qui la remplace
const jours = (a, b) => Math.abs(new Date(a) - new Date(b)) / JOUR;

/** Un an avant une date AAAA-MM-JJ. */
export const unAnAvant = (date) => `${Number(date.slice(0, 4)) - 1}${date.slice(4)}`;

/**
 * Les ouvertures et fermetures d'une année. Une fermeture suivie, au même endroit ou dans la même commune, d'une ouverture
 * de même nature est un déménagement, un rachat ou un nouveau numéro : ni l'une ni l'autre ne comptent.
 * @param {object[]} etablissements ouverts et fermés : finess, categorie, departement, commune, latitude, longitude, ouverture, fermeture
 */
export function mouvementsDe(etablissements, jusqua) {
  const depuis = unAnAvant(jusqua); const marge = new Date(new Date(depuis) - PROCHES * JOUR).toISOString().slice(0, 10);
  const resultat = []; let remplaces = 0;
  for (const { cle, categories } of SUIVIS) {
    const suivis = etablissements.filter((e) => categories.includes(e.categorie));
    const ouverts = suivis.filter((e) => !e.fermeture && e.ouverture >= marge && e.ouverture <= jusqua); const pris = new Set();
    const memeLieu = (a, b) => a.departement === b.departement && (O.simple(a.commune) === O.simple(b.commune) || (a.latitude !== null && b.latitude !== null && O.km(a.latitude, a.longitude, b.latitude, b.longitude) < 3));
    for (const f of suivis.filter((e) => e.fermeture >= marge && e.fermeture <= jusqua)) {
      const suite = ouverts.filter((o) => !pris.has(o) && jours(o.ouverture, f.fermeture) < PROCHES && memeLieu(o, f)).sort((a, b) => jours(a.ouverture, f.fermeture) - jours(b.ouverture, f.fermeture))[0];
      if (suite) { pris.add(suite); if (f.fermeture >= depuis) remplaces++; } else if (f.fermeture >= depuis) resultat.push({ sens: 'ferme', type: cle, date: f.fermeture, e: f });
    }
    for (const o of ouverts) if (!pris.has(o) && o.ouverture >= depuis) resultat.push({ sens: 'ouvre', type: cle, date: o.ouverture, e: o });
  }
  return { depuis, jusqua, remplaces, liste: resultat.sort((a, b) => b.date.localeCompare(a.date) || a.e.nom.localeCompare(b.e.nom, 'fr')) };
}

/**
 * Le relevé des services, mois après mois. avant : le relevé publié la fois précédente, ou null.
 * @param {Record<string, object[]>} services par clé de service, les établissements où il est en activité
 */
export function releverServices(services, instantane, avant) {
  const lieu = (e) => ({ finess: e.finess, nom: e.nom, commune: e.commune, departement: e.departement });
  const actuels = Object.fromEntries(Object.entries(services).map(([s, l]) => [s, Object.fromEntries(l.map((e) => [e.finess, lieu(e)]))]));
  if (!avant) return { instantane, debut: instantane, actuels, changements: [] };
  if (avant.instantane >= instantane) return { ...avant, actuels: avant.instantane === instantane ? actuels : avant.actuels };
  const changements = [...avant.changements];
  for (const s of Object.keys(actuels)) {
    for (const [f, l] of Object.entries(avant.actuels[s] ?? {})) if (!actuels[s][f]) changements.push({ sens: 'ferme', service: s, entre: [avant.instantane, instantane], ...l });
    for (const [f, l] of Object.entries(actuels[s])) if (avant.actuels[s] && !avant.actuels[s][f]) changements.push({ sens: 'ouvre', service: s, entre: [avant.instantane, instantane], ...l });
  }
  return { instantane, debut: avant.debut, actuels, changements };
}
