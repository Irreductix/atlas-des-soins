// Retrouve la commune officielle derrière la ville écrite dans une adresse : « Petite Roselle » est Petite-Rosselle,
// « Ancy-sur-Moselle » fait partie d'Ancy-Dornot depuis 2016. Dans le doute, on ne corrige pas.

import { departementDe } from './cabinets.mjs';

import '../site/outils.js';

const O = globalThis.AtlasOutils;
const cle = (nom) => O.mots(nom).map((m) => (m === 'st' ? 'saint' : m === 'ste' ? 'sainte' : m)).filter((m) => !/^(ced|cede|cedex|\d+|arrondissement|\d+er?)$/.test(m)).join(' ');
const serre = (c) => c.replace(/^(le|la|les|l) /, '').replace(/ /g, '');
const FAUTES = (longueur) => (longueur < 5 ? 0 : longueur < 9 ? 1 : 2);

/** Le nombre de lettres à changer pour passer d'un mot à l'autre. */
export function lettresDEcart(a, b) {
  let avant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const ligne = [i];
    for (let j = 1; j <= b.length; j++) ligne[j] = Math.min(avant[j] + 1, ligne[j - 1] + 1, avant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    avant = ligne;
  }
  return avant[b.length];
}

/**
 * @param {object[]} communes geo.api.gouv.fr/communes et ses arrondissements
 * @param {object[]} anciennes geo.api.gouv.fr/communes_associees_deleguees : les communes d'avant une fusion, et leur chef-lieu
 * @returns {(codePostal: string, ville: string) => { place: [number, number], nom: string, officielle: string, corrigee: boolean } | null}
 *   nom : à afficher ; officielle : la commune, si elle porte un autre nom ; corrigee : la ville était mal écrite
 */
export function reconnaitreCommune(communes, anciennes = []) {
  const parCode = new Map(); const parNom = new Map(); const parDepartement = new Map(); const parInsee = new Map(); const seules = new Map();
  const ajouter = (carte, k, x) => { if (!carte.has(k)) carte.set(k, []); carte.get(k).push(x); };
  const inscrire = (c, x) => {
    for (const p of c.codesPostaux ?? []) ajouter(parCode, p, x);
    for (const d of new Set((c.codesPostaux ?? []).map(departementDe))) { ajouter(parNom, d + x.cle, x); ajouter(parDepartement, d, x); }
  };
  for (const c of communes) {
    if (!c.centre) continue;
    const nom = c.nom.replace(/^(Paris|Lyon|Marseille) .*Arrondissement$/, '$1'); const x = { cle: cle(c.nom), nom, officielle: '', place: [c.centre.coordinates[1], c.centre.coordinates[0]] };
    parInsee.set(c.code, { c, x }); inscrire(c, x); for (const p of c.codesPostaux ?? []) ajouter(seules, p, x);
  }
  for (const a of anciennes) {
    const chef = parInsee.get(a.chefLieu); if (!chef || cle(a.nom) === chef.x.cle) continue;
    inscrire(chef.c, { cle: cle(a.nom), nom: a.nom, officielle: chef.x.nom, place: chef.x.place });
  }
  /** Le seul candidat, ou rien ; une commune passe avant une ancienne commune du même nom. */
  const seul = (l) => { const c = l.filter((x) => !x.officielle); const r = c.length ? c : l; return new Set(r.map((x) => x.officielle || x.nom)).size === 1 ? r[0] : null; };
  const connues = new Map();

  function chercher(codePostal, ville) {
    const ici = parCode.get(codePostal) ?? []; const v = cle(ville); const s = serre(v);
    const rendre = (x, corrigee) => ({ place: x.place, nom: x.nom, officielle: x.officielle, corrigee });
    if (v) {
      const exacte = ici.find((x) => x.cle === v && !x.officielle) ?? seul(ici.filter((x) => x.cle === v)) ?? seul(parNom.get(departementDe(codePostal) + v) ?? []);
      if (exacte) return rendre(exacte, false);
      // Un code Cedex n'est celui d'aucune commune : on cherche alors dans le département.
      const abregee = seul((ici.length ? ici : parDepartement.get(departementDe(codePostal)) ?? []).filter((x) => x.cle.startsWith(v + ' '))); if (abregee) return rendre(abregee, true);
      const notes = ici.map((x) => ({ x, n: lettresDEcart(s, serre(x.cle)) })).sort((a, b) => a.n - b.n);
      if (notes.length && notes[0].n <= FAUTES(s.length)) { const proche = seul(notes.filter((y) => y.n === notes[0].n).map((y) => y.x)); if (proche) return rendre(proche, true); }
    }
    // Un hameau, un quartier, « Amnéville les Thermes » : le nom écrit reste, il aide à trouver l'endroit.
    const autour = seul(ici.filter((x) => v.startsWith(x.cle + ' '))) ?? (seules.get(codePostal)?.length === 1 ? seules.get(codePostal)[0] : null);
    return autour ? { place: autour.place, nom: '', officielle: autour.officielle || autour.nom, corrigee: false } : null;
  }
  return (codePostal, ville) => { const k = codePostal + '|' + ville; if (!connues.has(k)) connues.set(k, chercher(codePostal, ville)); return connues.get(k); };
}
