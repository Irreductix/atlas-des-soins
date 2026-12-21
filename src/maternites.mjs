// Les maternités qui n'accouchent plus, d'après la liste que la DREES publie chaque année (Licence Ouverte) :
// celles qui avaient au moins un lit et un accouchement au 31 décembre.

import { lireCsv } from './finess.mjs';

import '../site/outils.js';

const O = globalThis.AtlasOutils;
const MINIMUM = 10; // accouchements dans l'année : en dessous, une déclaration résiduelle
const REGROUPEMENT = 20; // km entre une maternité qui s'arrête et celle qui ouvre la même année
const SUITES = 2; // maternités proposées à la place

/** @returns {Promise<Map<number, Map<string, object>>>} les maternités par année puis par numéro FINESS */
export async function lireMaternites(chemin) {
  const annees = new Map();
  for await (const l of lireCsv(chemin)) {
    const accouchements = l.acctot === '' ? null : Number(l.acctot);
    if (accouchements !== null && accouchements < MINIMUM) continue;
    const annee = Number(l.annee); if (!annees.has(annee)) annees.set(annee, new Map());
    annees.get(annee).set(l.fi_et, { finess: l.fi_et, nom: l.nom_mat, insee: l.com, commune: l.nomcom, accouchements });
  }
  return new Map([...annees].sort((a, b) => a[0] - b[0]));
}

/**
 * Les maternités sorties de la liste et jamais revenues. Une autre qui apparaît la même année dans la même commune
 * est un déménagement ou un changement de numéro : rien n'a fermé.
 * @returns {{ derniere: number, comptes: [number, number][], fermees: object[], ouvertes: object[] }} annee : celle de l'arrêt ou de l'ouverture
 */
export function arretsDe(annees) {
  const liste = [...annees.keys()]; const derniere = liste.at(-1); const fermees = []; const ouvertes = [];
  for (let i = 0; i + 1 < liste.length; i++) {
    const avant = annees.get(liste[i]); const apres = annees.get(liste[i + 1]);
    const nouvelles = [...apres.values()].filter((m) => !avant.has(m.finess));
    const arretees = [];
    for (const m of avant.values()) {
      if (liste.slice(i + 1).some((a) => annees.get(a).has(m.finess))) continue;
      const suite = nouvelles.findIndex((n) => n.insee === m.insee);
      if (suite >= 0) { nouvelles.splice(suite, 1); continue; }
      arretees.push({ ...m, annee: liste[i + 1], reste: [...annees.get(derniere).values()].some((n) => n.insee === m.insee) });
    }
    fermees.push(...arretees); ouvertes.push(...nouvelles.map((n) => ({ ...n, annee: liste[i + 1] })));
  }
  return { derniere, comptes: liste.map((a) => [a, annees.get(a).size]), ouvertes, fermees: fermees.sort((a, b) => b.annee - a.annee || a.commune.localeCompare(b.commune, 'fr')) };
}

/** Les maternités les plus proches d'un point parmi celles en service. */
export function suitesDe(m, enService) {
  if (m.latitude == null) return [];
  return enService.map((e) => ({ finess: e.finess, nom: e.nom, commune: e.commune.replace(/ Cedex.*$/i, ''), departement: e.departement, km: Math.round(10 * O.km(m.latitude, m.longitude, e.latitude, e.longitude)) / 10 }))
    .sort((a, b) => a.km - b.km).slice(0, SUITES);
}

/**
 * Le relevé publié avec l'atlas. lieuDe(m) rend le nom lisible et la place d'une maternité ; autorisees : celles du répertoire.
 * silencieuses : encore autorisées, mais sorties de la liste. On les garde, avec un avertissement.
 */
export function releverMaternites(annees, lieuDe, autorisees) {
  const { derniere, comptes, fermees, ouvertes } = arretsDe(annees);
  const arretees = new Set(fermees.map((m) => m.finess)); const silencieuses = autorisees.filter((e) => arretees.has(e.finess)).map((e) => e.finess);
  const enService = autorisees.filter((e) => e.latitude !== null && !arretees.has(e.finess)); const neuves = ouvertes.map((m) => ({ ...m, ...lieuDe(m) }));
  return {
    derniere, comptes, silencieuses,
    fermees: fermees.map(({ insee, ...m }) => {
      const e = { ...m, ...lieuDe({ ...m, insee }) };
      const releve = e.latitude == null ? null : neuves.filter((n) => n.annee === e.annee && n.latitude != null && O.km(e.latitude, e.longitude, n.latitude, n.longitude) < REGROUPEMENT)[0];
      return { ...e, releve: releve ? { nom: releve.nom, commune: releve.commune } : null, suites: suitesDe(e, enService) };
    }),
  };
}
