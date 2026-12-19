// Ce que l'on cherche près de chez soi, dit avec les mots de tous les jours, et les établissements qui y répondent.
// Un établissement peut répondre à plusieurs besoins. « test » reçoit l'établissement, ses autorisations et sa rubrique qualité.

const categorie = (...codes) => (e) => codes.includes(e.categorie);
const soin = (cle) => (e) => e.soins.includes(cle);
const activite = (motif, objet) => (e, autorisations) => autorisations.some((a) => !a.attente && motif.test(a.activite) && (!objet || objet.test(a.objet)));

const DOMICILE = 'L\'adresse est celle du service : ses équipes viennent à domicile, dans les communes qu\'il dessert.';
const CABINETS = 'Les professionnels installés en cabinet ne figurent pas dans le répertoire : l\'Assurance maladie en tient l\'annuaire.';

export const BESOINS = [
  { cle: 'urgences', groupe: 'Tout de suite', nom: 'Urgences', alerte: 'urgence', test: activite(/^Médecine d'urgence/, /Structure des urgences(?!,? pédiatrique)/i) },
  { cle: 'urgences-enfants', groupe: 'Tout de suite', nom: 'Urgences réservées aux enfants', alerte: 'urgence', note: 'La plupart des autres services d\'urgences reçoivent aussi les enfants.', test: activite(/^Médecine d'urgence/, /Structure des urgences,? pédiatrique/i) },
  { cle: 'garde', groupe: 'Tout de suite', nom: 'Maison médicale de garde', alerte: 'urgence', note: 'Pour voir un médecin le soir, la nuit ou le week-end. Appelez toujours avant de venir.', test: activite(/^Maison médicale de garde/) },
  { cle: 'sans-rdv', groupe: 'Tout de suite', nom: 'Soins sans rendez-vous', alerte: 'urgence', note: 'Les lieux de soins non programmés déclarés au répertoire.', test: categorie('617') },

  { cle: 'sante', groupe: 'Se soigner', nom: 'Centre ou maison de santé', note: CABINETS, test: (e, a) => ['124', '603'].includes(e.categorie) && !a.some((x) => /^Activité (dentaire|infirmière) unique/.test(x.activite)) },
  { cle: 'dentaire', groupe: 'Se soigner', nom: 'Centre de soins dentaires', note: CABINETS, test: activite(/^Activité dentaire unique/) },
  { cle: 'pharmacie', groupe: 'Se soigner', nom: 'Pharmacie', note: 'L\'atlas ne connaît pas les gardes : la pharmacie de garde est affichée en vitrine de toute pharmacie, ou donnée par le 32 37 (appel payant).', test: categorie('620', '629') },
  { cle: 'labo', groupe: 'Se soigner', nom: 'Laboratoire d\'analyses', test: categorie('611') },
  { cle: 'imagerie', groupe: 'Se soigner', nom: 'Scanner ou IRM', test: activite(/^Radiologie diagnostique/) },
  { cle: 'medecine', groupe: 'Se soigner', nom: 'Hospitalisation en médecine', test: soin('med') },
  { cle: 'chirurgie', groupe: 'Se soigner', nom: 'Chirurgie', test: soin('chir') },
  { cle: 'cancer', groupe: 'Se soigner', nom: 'Traitement du cancer', test: soin('cancer') },
  { cle: 'dialyse', groupe: 'Se soigner', nom: 'Dialyse', test: soin('dial') },
  { cle: 'readaptation', groupe: 'Se soigner', nom: 'Rééducation et réadaptation', test: soin('smr') },
  { cle: 'had', groupe: 'Se soigner', nom: 'Hospitalisation à domicile', note: DOMICILE, test: soin('had') },
  { cle: 'vaccination', groupe: 'Se soigner', nom: 'Centre de vaccination', test: categorie('645', '646') },

  { cle: 'maternite', groupe: 'Grossesse et sexualité', nom: 'Maternité', test: activite(/obstétrique/i, /Gynécologie obstétrique/i) },
  { cle: 'ivg', groupe: 'Grossesse et sexualité', nom: 'Interruption de grossesse (IVG)', alerte: 'ivg', note: 'Liste incomplète : d\'autres établissements, des médecins et des sages-femmes la pratiquent aussi.', test: (e, a, q) => a.some((x) => /^Interruption Volontaire/.test(x.activite)) || Boolean(q?.activite?.maternite?.ivg) },
  { cle: 'sexualite', groupe: 'Grossesse et sexualité', nom: 'Contraception et dépistage', note: 'Centres de santé sexuelle, et centres gratuits d\'information et de dépistage.', test: categorie('228', '638') },
  { cle: 'pmi', groupe: 'Grossesse et sexualité', nom: 'Protection maternelle et infantile', test: categorie('223', '224', '230') },

  { cle: 'cmp', groupe: 'Santé mentale et addictions', nom: 'Centre médico-psychologique', alerte: 'suicide', test: categorie('156') },
  { cle: 'psychiatrie', groupe: 'Santé mentale et addictions', nom: 'Hospitalisation en psychiatrie', alerte: 'suicide', test: soin('psy') },
  { cle: 'cmpp', groupe: 'Santé mentale et addictions', nom: 'Consultations pour enfants et adolescents (CMPP)', alerte: 'suicide', test: categorie('189') },
  { cle: 'addictions', groupe: 'Santé mentale et addictions', nom: 'Addictions : alcool, tabac, drogues, jeux', test: categorie('197', '178') },

  { cle: 'ehpad', groupe: 'Personnes âgées', nom: 'EHPAD', test: categorie('500', '501') },
  { cle: 'residence', groupe: 'Personnes âgées', nom: 'Résidence autonomie', test: categorie('202') },
  { cle: 'accueil-jour', groupe: 'Personnes âgées', nom: 'Accueil de jour', note: 'Beaucoup d\'EHPAD proposent aussi un accueil de jour : leur fiche le dit.', test: categorie('207') },
  { cle: 'aide-domicile', groupe: 'Personnes âgées', nom: 'Aide à domicile', note: DOMICILE, test: categorie('460', '209') },
  { cle: 'soins-domicile', groupe: 'Personnes âgées', nom: 'Soins infirmiers à domicile', note: DOMICILE, test: categorie('354', '209') },
  { cle: 'conseil-age', groupe: 'Personnes âgées', nom: 'Information et conseil (CLIC)', test: categorie('463') },

  { cle: 'handicap-enfant', groupe: 'Handicap', nom: 'Enfants et adolescents', test: categorie('182', '183', '186', '188', '190', '192', '194', '195', '196', '377') },
  { cle: 'handicap-adulte', groupe: 'Handicap', nom: 'Adultes : lieux d\'accueil', test: categorie('252', '255', '382', '437', '448', '449') },
  { cle: 'handicap-suivi', groupe: 'Handicap', nom: 'Adultes : accompagnement à la vie sociale', note: DOMICILE, test: categorie('445', '446') },
  { cle: 'esat', groupe: 'Handicap', nom: 'Travail adapté (ESAT)', test: categorie('246', '247') },
  { cle: 'mdph', groupe: 'Handicap', nom: 'Maison départementale des personnes handicapées', test: categorie('609') },
];

/** Les besoins auxquels répond un établissement, par leur clé. */
export function besoinsDe(e, autorisations = [], qualite = null) {
  return BESOINS.filter((b) => b.test(e, autorisations, qualite)).map((b) => b.cle);
}
