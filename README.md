# L'atlas des soins

<p align="center"><img src="docs/logo.png" alt="L'atlas des soins : trouver un établissement de santé et savoir ce qu'il fait" width="720"></p>

<p align="center">
<a href="https://atlas-des-soins.irreductix.fr/"><img src="https://img.shields.io/badge/Ouvrir-l'atlas_des_soins-7bdca5?style=for-the-badge&labelColor=0c0d0f" alt="Ouvrir l'atlas des soins"></a>
<a href="https://atlas-des-soins.irreductix.fr/#a-propos"><img src="https://img.shields.io/badge/Sources-FINESS%2C_HAS%2C_Ameli_et_IGN-f5f0e1?style=for-the-badge&labelColor=0c0d0f" alt="Sources : FINESS, HAS, Ameli et IGN"></a>
<a href="https://irreductix.fr/"><img src="https://img.shields.io/badge/Irr%C3%A9ductix-le_collectif-0c0d0f?style=for-the-badge&labelColor=ffae24" alt="Irréductix"></a>
</p>

**Trouver un médecin, un soignant ou un établissement de santé près de chez soi, et savoir à quoi s'attendre : coordonnées, secteur, soins, prix et qualité des EHPAD, accès en fauteuil, avis des patients. Toute la France.**

Tout vient de données publiques. Le site est fait de fichiers statiques : pas de serveur, pas de compte, pas de cookie.

<a href="https://atlas-des-soins.irreductix.fr/"><img src="docs/carte.png" alt="Les maternités autour de Rennes : la liste des plus proches à gauche, avec distance, téléphone et itinéraire, et leurs numéros sur la carte"></a>

## Ce qu'on y trouve

| Rubrique | Ce qu'elle montre |
|---|---|
| **Près de chez moi** | Choisir un besoin dans une liste (urgences, médecin, dentiste, maternité, pharmacie, EHPAD, aide à domicile…), donner sa commune ou sa position : les plus proches s'affichent, avec la distance, le téléphone et l'itinéraire. |
| **Les cabinets** | 38 métiers, du généraliste au kinésithérapeute : environ 505 000 inscriptions de professionnels, avec l'adresse, le téléphone et, pour les médecins, le secteur. On peut ne garder que le secteur 1. |
| **La carte** | Environ 105 000 établissements en activité, Hexagone et outre-mer. De loin, un compteur par département ; de près, un point par établissement, coloré selon sa famille : hôpitaux publics, cliniques, psychiatrie, centres de santé, laboratoires, pharmacies, personnes âgées, handicap, social. |
| **La recherche** | N'importe quel établissement par son nom, sa commune, son code postal ou son numéro FINESS, dans toute la France. |
| **La fiche** | Adresse, téléphone, entité juridique, groupement hospitalier de territoire, activités de soins exercées, chaque autorisation avec ce qu'elle couvre et sa période, structures rattachées, établissements de soins voisins. |
| **L'activité et la qualité** | Pour les établissements de soins : lits, places et séjours, maternité, dernière décision de certification, notes de satisfaction des patients et indicateurs de qualité, comparés à la moyenne nationale. |
| **La qualité du médico-social** | Pour environ 22 000 EHPAD, structures du handicap et services à domicile : classe de A à D, note, chapitres et critères impératifs de la dernière évaluation. Un classement des mieux évalués à moins de 30 km. |
| **L'accès avec un handicap** | Entrée, porte, stationnement, toilettes adaptées, quand Acceslibre les décrit : environ 26 000 établissements, dont beaucoup de pharmacies. On peut ne garder que les entrées sans marche. |
| **Les prix des EHPAD** | Prix par jour et par mois, tarif dépendance, et un classement des moins chers à moins de 30 km. |
| **La comparaison** | Deux ou trois établissements côte à côte, sur les mêmes lignes. Pas de note d'ensemble ni de classement. |
| **[La feuille d'une commune](https://atlas-des-soins.irreductix.fr/feuille.html)** | Une page A4 à imprimer : médecins, pharmacies, infirmiers, urgences, maternité et numéros d'urgence d'une commune. On choisit les rubriques, on retire une ligne fausse, on ajoute un mot et le logo de la mairie. La même liste se pose sur le site d'une mairie, et un code QR l'ouvre sur un téléphone. |
| **[Les maternités arrêtées](https://atlas-des-soins.irreductix.fr/maternites.html)** | Celles qui ne font plus d'accouchements depuis 2013, et la plus proche aujourd'hui. La recherche d'une maternité le signale aussi. |
| **[Ouvertures et fermetures](https://atlas-des-soins.irreductix.fr/mouvements.html)** | Pharmacies, laboratoires, centres de santé et EHPAD ouverts ou fermés en un an, par département, avec la liste à télécharger. Les urgences et les maternités sont suivies d'un mois à l'autre. Chaque département a son flux Atom, à suivre dans un lecteur de flux. |
| **Sur le téléphone** | L'atlas s'installe comme une application et garde alors, pour les retrouver sans réseau, les listes et les fiches déjà consultées. |
| **Une page par établissement de soins** | Lisible sans la carte ni script, et par les moteurs de recherche : [un exemple](https://atlas-des-soins.irreductix.fr/etablissement/140000209.html). Les autres fiches se partagent par l'adresse de la carte. |

<img src="docs/fiche.png" alt="La fiche d'un hôpital : logo et nom en tête, identité et activités de soins à gauche, lits, séjours et maternité à droite">

<img src="docs/feuille.png" alt="La feuille d'une commune : réglages à gauche, page A4 prête à imprimer à droite, avec les numéros d'urgence, les pharmacies, les urgences et la maternité les plus proches">

## D'où viennent les données

| Donnée | Source | Licence |
|---|---|---|
| Établissements, autorisations, positions | Répertoire FINESS, Agence du numérique en santé, converti chaque mois par [referentiels-sante](https://github.com/Irreductix/referentiels-sante) | Licence Ouverte 2.0 |
| Activité, certification, satisfaction, indicateurs | Base sur la qualité et la sécurité des soins, Haute Autorité de santé | Licence Ouverte 2.0 |
| Professionnels en cabinet, téléphones manquants | [Annuaire santé](https://www.data.gouv.fr/datasets/annuaire-sante-ameli/), Assurance maladie | Licence Ouverte 2.0 |
| Qualité du social et du médico-social | Évaluations des ESSMS, Haute Autorité de santé | Licence Ouverte 2.0 |
| Maternités arrêtées | [Liste des maternités de France depuis 2000](https://data.drees.solidarites-sante.gouv.fr/explore/dataset/fichier_maternites_112021/), DREES | Licence Ouverte 2.0 |
| Accessibilité | [Acceslibre](https://acceslibre.beta.gouv.fr/) | Licence Ouverte 2.0 |
| Positions des cabinets | Service de géocodage de la Géoplateforme, d'après la Base adresse nationale | Licence Ouverte 2.0 |
| Prix des EHPAD | [Prix déclarés à la CNSA](https://www.data.gouv.fr/datasets/prix-hebergement-et-tarifs-dependance-des-ehpad-donnees-brutes/), Caisse nationale de solidarité pour l'autonomie | Mis à disposition au titre de la loi pour une République numérique, sans licence nommée |
| Communes et codes postaux | [geo.api.gouv.fr](https://geo.api.gouv.fr/) | Licence Ouverte 2.0 |
| Logos | Sites officiels des établissements, et Wikimedia Commons quand une version libre y existe ; la source est indiquée au pied de chaque fiche et dans [src/logos.json](src/logos.json) | Propriété des établissements, ou licence libre indiquée |
| Fond de carte | Plan IGN, Institut national de l'information géographique et forestière | Licence Ouverte 2.0 |

L'atlas recopie ces sources ; il rend seulement les noms et les adresses lisibles (accents, abréviations) et corrige les noms de communes mal écrits. Une erreur vue sur une fiche vient presque toujours du répertoire : c'est à l'établissement ou à son agence régionale de santé de la faire rectifier.

**La certification.** La Haute Autorité de santé publie séparément les décisions rendues selon la version 2021 de ses exigences et selon la version 2025. La fiche montre la plus récente des deux et dit de quelle version elle relève.

**Les prix des EHPAD.** La CNSA les publie tels que les établissements les saisissent, une fois par an au moins. La dernière déclaration l'emporte. Les montants manifestement faux (moins de 20 € ou plus de 400 € par jour) sont écartés.

**Les professionnels en cabinet.** Ce sont des données personnelles, publiées par l'Assurance maladie et réutilisées dans le respect de la vie privée. L'atlas ne garde que le nom, l'adresse professionnelle, le téléphone et le secteur. Aucune page ne leur est consacrée, `robots.txt` demande aux moteurs de ne pas lire ces fichiers, et le dépôt n'en contient aucun. Les généralistes sans téléphone inscrits à 15 ou plus à une même adresse sont écartés : ce sont les internes et remplaçants des hôpitaux. Un professionnel qui ne veut pas figurer ici écrit à contact@irreductix.fr : `node scripts/retirer.mjs` ajoute son empreinte, pas son nom, à `src/retraits.json`.

**Les communes.** L'annuaire santé en écrit beaucoup de travers : faute de frappe, nom abrégé, ancienne commune, quartier. L'atlas retrouve la bonne parmi celles du code postal, et ne corrige que s'il n'y a qu'une candidate. Un ancien nom ou un quartier reste affiché, il aide à trouver l'endroit.

**L'accessibilité.** Acceslibre ne porte pas les numéros FINESS : un lieu est rattaché à un établissement proche qui porte le même nom. Dans le doute, rien n'est affiché.

**Les ouvertures et fermetures.** Une fermeture suivie d'une ouverture de même nature dans la même commune en moins de 200 jours est tenue pour un déménagement, un rachat ou un changement de numéro, et n'est pas comptée. FINESS ne date pas l'arrêt d'un service d'urgences ou d'une maternité : chaque publication compare sa liste à la précédente (`donnees/services.json`), depuis décembre 2026. Les millésimes plus anciens ne sont pas repris : trop d'autorisations y manquent pendant le changement de régime.

**Les maternités arrêtées.** La DREES recense chaque année les maternités qui ont au moins un lit et un accouchement. Est tenue pour arrêtée celle qui sort de la liste sans y revenir ; une autre qui apparaît la même année dans la même commune est un déménagement. La liste s'arrête à fin 2024 : l'atlas n'annonce rien de plus récent, faute de preuve. Celles qui gardent leur autorisation au répertoire restent dans la recherche, avec un avertissement.

**La feuille d'une commune.** Elle montre d'abord les adresses de la commune, les plus proches du centre en tête, puis complète avec les plus proches ailleurs. Quand elle ne les montre pas toutes, elle le dit (« 6 adresses sur 80 »). Le mot ajouté, le logo et les lignes retirées restent dans la page : rien n'est envoyé ni enregistré.

**La vie privée.** La position donnée par « Autour de moi » reste dans le navigateur : elle n'est ni envoyée, ni gardée, ni mise dans l'adresse de la page. Rien n'est gardé sur l'appareil pour le hors réseau tant que l'atlas n'est pas installé.

**Les logos.** Ils appartiennent à leurs établissements et ne servent qu'à les reconnaître : l'atlas n'est ni édité ni approuvé par eux. Un établissement qui veut corriger ou faire retirer le sien peut écrire à contact@irreductix.fr : il sera retiré.

## Limites connues

- L'atlas ne connaît ni les horaires, ni les gardes, ni les délais de rendez-vous.
- L'annuaire ne dit pas qui prend de nouveaux patients, et quelques départs y restent un temps.
- Environ 2,5 % des professionnels ont une adresse introuvable : ils sont placés au centre de leur commune, et la liste le dit.
- L'absence de classe de qualité ou de description de l'accès ne veut rien dire de l'établissement : l'information n'est pas publiée, ou n'a pas pu être rattachée.
- La feuille d'une commune reprend les annuaires tels quels : la relire avant de la distribuer.
- Les distances sont à vol d'oiseau, depuis le centre de la commune. La recherche s'arrête à 150 km.
- La liste des lieux pratiquant l'IVG est incomplète : tous ne sont pas déclarés.
- Environ 200 établissements n'ont aucune position dans le répertoire : ils n'apparaissent pas sur la carte.
- Quand le répertoire ne donne que des coordonnées planes, la latitude et la longitude sont calculées ; la fiche le signale.
- La Polynésie française et la Nouvelle-Calédonie ne figurent pas dans FINESS.
- Les noms sont écrits en capitales sans accents dans le répertoire. L'atlas remet les accents des mots courants ; il ne les devine pas dans les noms de personnes.
- Tous les établissements n'ont pas leur logo : ils sont là pour 389 organismes, surtout des hôpitaux publics, soit environ 7 500 fiches.
- Les indicateurs retenus sont un choix parmi ceux de la Haute Autorité de santé. Une note ne résume pas un établissement.

## Faire tourner l'atlas chez soi

Il faut Node.js 22 ou plus récent. Aucune dépendance à installer.

```sh
npx referentiels-sante finess --mensuel --activites --sans-jsonl --sans-historique --sortie sources/finess
curl -L -o sources/valeurs.csv https://minio.data.has-sante.fr/bqss/prod/valeurs.csv
node scripts/telecharger-ehpad.mjs sources/ehpad
curl -o sources/communes.json "https://geo.api.gouv.fr/communes?fields=nom,codesPostaux,codeDepartement,centre,population&zone=metro,drom,com&format=json"
curl -o sources/arrondissements.json "https://geo.api.gouv.fr/communes?type=arrondissement-municipal&fields=nom,codesPostaux,codeDepartement,centre,population&format=json"
curl -o sources/anciennes.json "https://geo.api.gouv.fr/communes_associees_deleguees?fields=nom,code,chefLieu&format=json"
node scripts/telecharger.mjs sources
node scripts/geocoder.mjs sources/ameli/ps.csv sources/positions.csv sources/communes.json,sources/arrondissements.json sources/anciennes.json
node --max-old-space-size=4000 scripts/construire.mjs --finess sources/finess --has sources/valeurs.csv --ehpad sources/ehpad --communes sources/communes.json,sources/arrondissements.json --anciennes sources/anciennes.json --ameli sources/ameli --positions sources/positions.csv --essms sources/essms.xlsx --acceslibre sources/acceslibre.csv --maternites sources/maternites.csv --avant site/donnees/services.json --sortie site/donnees --pages site
```

Le premier placement des adresses sur la carte est long ; ensuite, seules les nouvelles sont demandées. La construction prend deux à trois minutes et écrit `site/donnees/`, puis les pages des établissements et des départements. Il reste à servir le dossier `site/` avec n'importe quel serveur de fichiers, par exemple `npx serve site`. Seule l'option `--finess` est obligatoire : sans les autres, il manque les rubriques correspondantes.

Les tests :

```sh
npm test
```

## Comment c'est fait

```
scripts/construire.mjs   lit les sources et écrit les fichiers de données
src/finess.mjs           établissements, activités de soins, autorisations
src/has.mjs              certification, satisfaction, indicateurs, activité
src/besoins.mjs          ce que l'on peut chercher près de chez soi, et qui y répond
src/ehpad.mjs            prix des EHPAD
src/essms.mjs            évaluations du social et du médico-social
src/communes.mjs         la commune officielle derrière la ville écrite dans une adresse
src/cabinets.mjs         professionnels en cabinet, téléphones manquants
src/acceslibre.mjs       accessibilité
src/mouvements.mjs       ouvertures et fermetures
src/maternites.mjs       maternités arrêtées
src/flux.mjs             flux Atom des ouvertures et fermetures
src/noms.mjs             noms et adresses lisibles
src/pages.mjs            pages des établissements et des départements, plan du site
src/logos.mjs            logo de chaque établissement, d'après src/logos.json
src/familles.mjs         familles d'établissements affichées sur la carte
site/                    la page : index.html, atlas.js, outils.js, style.css
site/fiche.js            la fiche et la comparaison, communes à la carte et aux pages
site/feuille.html        la feuille d'une commune ; composer.js choisit et écrit ses lignes
site/module.html         la même liste, à poser sur un autre site
site/qr.js               le code QR
site/logo.js             le logo de la mairie, rogné dans la page
site/hors-reseau.js      ce que garde l'application installée
site/logos/              les images des logos
site/vendor/leaflet/     la bibliothèque de cartographie Leaflet (licence BSD)
tests/                   tests de la construction et des fonctions de la page
```

Les données sont découpées pour que le navigateur ne charge que ce qu'il regarde :

- `france.json` : les départements, leur emprise et leurs compteurs ;
- `departements/<code>.json` : les établissements d'un département, chargé quand il entre dans la vue ;
- `fiches/<code>/<finess>.json` : le détail d'un établissement, chargé à l'ouverture de sa fiche ;
- `cabinets/<métier>/<code>.json` : les professionnels d'un métier dans un département ;
- `maternites.json` : les maternités arrêtées et leurs remplaçantes les plus proches ;
- `recherche.json` : les établissements de soins de toute la France, chargé à la première recherche ;
- `index/<xx>.json` et `communes/<xx>.json` : les autres établissements et les communes, rangés par leurs deux premières lettres.

Le site est reconstruit et publié par GitHub Actions à chaque modification et le 3 de chaque mois.

## Participer

Une donnée mal présentée, une rubrique qui manque, un indicateur à ajouter : ouvrez un ticket ou écrivez à contact@irreductix.fr. Les besoins proposés (`src/besoins.mjs`), les familles d'établissements (`src/familles.mjs`) et le choix des indicateurs (`src/has.mjs`) sont les endroits les plus simples pour commencer.

Pour ajouter un logo : l'image dans `site/logos/`, et une ligne dans `src/logos.json` avec le numéro FINESS de l'entité juridique et la source : le site officiel, ou la page Wikimedia Commons avec l'auteur et la licence. Un logo blanc demande aussi une couleur de fond (`fond`). Les tests refusent un logo sans source.

## Licence

Code sous licence MIT. Les données restent celles de leurs producteurs, sous leurs licences. Les logos de `site/logos/` ne sont pas couverts par la licence MIT : ils appartiennent à leurs établissements, et ceux qui viennent de Wikimedia Commons gardent la licence indiquée dans `src/logos.json`.

Un outil libre du collectif [Irréductix](https://irreductix.fr).
