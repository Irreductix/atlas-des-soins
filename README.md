# L'atlas des soins

<p align="center"><img src="docs/logo.png" alt="L'atlas des soins : trouver un établissement de santé et savoir ce qu'il fait" width="720"></p>

<p align="center">
<a href="https://atlas-des-soins.irreductix.fr/"><img src="https://img.shields.io/badge/Ouvrir-l'atlas_des_soins-7bdca5?style=for-the-badge&labelColor=0c0d0f" alt="Ouvrir l'atlas des soins"></a>
<a href="https://atlas-des-soins.irreductix.fr/#a-propos"><img src="https://img.shields.io/badge/Sources-FINESS%2C_HAS_et_IGN-f5f0e1?style=for-the-badge&labelColor=0c0d0f" alt="Sources : FINESS, HAS et IGN"></a>
<a href="https://irreductix.fr/"><img src="https://img.shields.io/badge/Irr%C3%A9ductix-le_collectif-0c0d0f?style=for-the-badge&labelColor=ffae24" alt="Irréductix"></a>
</p>

**Trouver un établissement de santé, social ou médico-social près de chez soi, et savoir ce qu'il fait : coordonnées, soins, prix des EHPAD, certification, avis des patients. Toute la France, une fiche pour chacun.**

Tout vient de données publiques. Le site est fait de fichiers statiques : pas de serveur, pas de compte, pas de cookie.

<a href="https://atlas-des-soins.irreductix.fr/"><img src="docs/carte.png" alt="Les maternités autour de Rennes : la liste des plus proches à gauche, avec distance, téléphone et itinéraire, et leurs numéros sur la carte"></a>

## Ce qu'on y trouve

| Rubrique | Ce qu'elle montre |
|---|---|
| **Près de chez moi** | Choisir un besoin dans une liste (urgences, maternité, pharmacie, scanner, centre de santé, EHPAD, aide à domicile…), donner sa commune ou sa position : les plus proches s'affichent, avec la distance, le téléphone et l'itinéraire. |
| **La carte** | Environ 105 000 établissements en activité, Hexagone et outre-mer. De loin, un compteur par département ; de près, un point par établissement, coloré selon sa famille : hôpitaux publics, cliniques, psychiatrie, centres de santé, laboratoires, pharmacies, personnes âgées, handicap, social. |
| **La recherche** | N'importe quel établissement par son nom, sa commune, son code postal ou son numéro FINESS, dans toute la France. |
| **La fiche** | Adresse, téléphone, entité juridique, groupement hospitalier de territoire, activités de soins exercées, chaque autorisation avec ce qu'elle couvre et sa période, structures rattachées, établissements de soins voisins. |
| **L'activité et la qualité** | Pour les établissements de soins : lits, places et séjours, maternité, dernière décision de certification, notes de satisfaction des patients et indicateurs de qualité, comparés à la moyenne nationale. |
| **Les prix des EHPAD** | Prix par jour et par mois, tarif dépendance, et un classement des moins chers à moins de 30 km. |
| **La comparaison** | Deux ou trois établissements côte à côte, sur les mêmes lignes. Pas de note d'ensemble ni de classement. |
| **Une page par établissement de soins** | Lisible sans la carte ni script, et par les moteurs de recherche : [un exemple](https://atlas-des-soins.irreductix.fr/etablissement/140000209.html). Les autres fiches se partagent par l'adresse de la carte. |

<img src="docs/fiche.png" alt="La fiche d'un hôpital : logo et nom en tête, identité et activités de soins à gauche, lits, séjours et maternité à droite">

## D'où viennent les données

| Donnée | Source | Licence |
|---|---|---|
| Établissements, autorisations, positions | Répertoire FINESS, Agence du numérique en santé, converti chaque mois par [referentiels-sante](https://github.com/Irreductix/referentiels-sante) | Licence Ouverte 2.0 |
| Activité, certification, satisfaction, indicateurs | Base sur la qualité et la sécurité des soins, Haute Autorité de santé | Licence Ouverte 2.0 |
| Prix des EHPAD | [Prix déclarés à la CNSA](https://www.data.gouv.fr/datasets/prix-hebergement-et-tarifs-dependance-des-ehpad-donnees-brutes/), Caisse nationale de solidarité pour l'autonomie | Mis à disposition au titre de la loi pour une République numérique, sans licence nommée |
| Communes et codes postaux | [geo.api.gouv.fr](https://geo.api.gouv.fr/) | Licence Ouverte 2.0 |
| Logos | Sites officiels des établissements, et Wikimedia Commons quand une version libre y existe ; la source est indiquée au pied de chaque fiche et dans [src/logos.json](src/logos.json) | Propriété des établissements, ou licence libre indiquée |
| Fond de carte | Plan IGN, Institut national de l'information géographique et forestière | Licence Ouverte 2.0 |

L'atlas recopie ces sources sans les corriger. Une erreur vue sur une fiche vient presque toujours du répertoire : c'est à l'établissement ou à son agence régionale de santé de la faire rectifier.

**La certification.** La Haute Autorité de santé publie séparément les décisions rendues selon la version 2021 de ses exigences et selon la version 2025. La fiche montre la plus récente des deux et dit de quelle version elle relève.

**Les prix des EHPAD.** La CNSA les publie tels que les établissements les saisissent, une fois par an au moins. La dernière déclaration l'emporte. Les montants manifestement faux (moins de 20 € ou plus de 400 € par jour) sont écartés.

**La vie privée.** La position donnée par « Autour de moi » reste dans le navigateur : elle n'est ni envoyée, ni gardée, ni mise dans l'adresse de la page.

**Les logos.** Ils appartiennent à leurs établissements et ne servent qu'à les reconnaître : l'atlas n'est ni édité ni approuvé par eux. Un établissement qui veut corriger ou faire retirer le sien peut écrire à contact@irreductix.fr : il sera retiré.

## Limites connues

- L'atlas ne connaît ni les horaires, ni les gardes, ni les délais de rendez-vous.
- Les professionnels installés en cabinet ne sont pas dans FINESS : l'[annuaire de l'Assurance maladie](https://annuairesante.ameli.fr/) les donne.
- Les distances sont à vol d'oiseau, depuis le centre de la commune. La recherche s'arrête à 150 km.
- La liste des lieux pratiquant l'IVG est incomplète : tous ne sont pas déclarés.
- Environ 200 établissements n'ont aucune position dans le répertoire : ils n'apparaissent pas sur la carte.
- Quand le répertoire ne donne que des coordonnées planes, la latitude et la longitude sont calculées ; la fiche le signale.
- La Polynésie française et la Nouvelle-Calédonie ne figurent pas dans FINESS.
- Les noms sont écrits en capitales sans accents dans le répertoire ; l'atlas remet les minuscules mais pas les accents.
- Tous les établissements n'ont pas leur logo : ils sont là pour 389 organismes, surtout des hôpitaux publics, soit environ 7 500 fiches.
- Les indicateurs retenus sont un choix parmi ceux de la Haute Autorité de santé. Une note ne résume pas un établissement.

## Faire tourner l'atlas chez soi

Il faut Node.js 22 ou plus récent. Aucune dépendance à installer.

```sh
npx referentiels-sante finess --mensuel --activites --sans-jsonl --sans-historique --sortie sources/finess
curl -L -o sources/valeurs.csv https://minio.data.has-sante.fr/bqss/prod/valeurs.csv
node scripts/telecharger-ehpad.mjs sources/ehpad
curl -o sources/communes.json "https://geo.api.gouv.fr/communes?fields=nom,codesPostaux,codeDepartement,centre,population&zone=metro,drom,com&format=json"
node scripts/construire.mjs --finess sources/finess --has sources/valeurs.csv --ehpad sources/ehpad --communes sources/communes.json --sortie site/donnees --pages site
```

La construction prend une à deux minutes et écrit `site/donnees/`, puis les pages des établissements et des départements. Il reste à servir le dossier `site/` avec n'importe quel serveur de fichiers, par exemple `npx serve site`. Seule l'option `--finess` est obligatoire : sans les autres, il manque la rubrique d'activité et de qualité, les prix, la recherche par commune ou les pages.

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
src/pages.mjs            pages des établissements et des départements, plan du site
src/logos.mjs            logo de chaque établissement, d'après src/logos.json
src/familles.mjs         familles d'établissements affichées sur la carte
site/                    la page : index.html, atlas.js, outils.js, style.css
site/fiche.js            la fiche et la comparaison, communes à la carte et aux pages
site/logos/              les images des logos
site/vendor/leaflet/     la bibliothèque de cartographie Leaflet (licence BSD)
tests/                   tests de la construction et des fonctions de la page
```

Les données sont découpées pour que le navigateur ne charge que ce qu'il regarde :

- `france.json` : les départements, leur emprise et leurs compteurs ;
- `departements/<code>.json` : les établissements d'un département, chargé quand il entre dans la vue ;
- `fiches/<code>/<finess>.json` : le détail d'un établissement, chargé à l'ouverture de sa fiche ;
- `recherche.json` : les établissements de soins de toute la France, chargé à la première recherche ;
- `index/<xx>.json` et `communes/<xx>.json` : les autres établissements et les communes, rangés par leurs deux premières lettres.

Le site est reconstruit et publié par GitHub Actions à chaque modification et le 3 de chaque mois.

## Participer

Une donnée mal présentée, une rubrique qui manque, un indicateur à ajouter : ouvrez un ticket ou écrivez à contact@irreductix.fr. Les besoins proposés (`src/besoins.mjs`), les familles d'établissements (`src/familles.mjs`) et le choix des indicateurs (`src/has.mjs`) sont les endroits les plus simples pour commencer.

Pour ajouter un logo : l'image dans `site/logos/`, et une ligne dans `src/logos.json` avec le numéro FINESS de l'entité juridique et la source : le site officiel, ou la page Wikimedia Commons avec l'auteur et la licence. Un logo blanc demande aussi une couleur de fond (`fond`). Les tests refusent un logo sans source.

## Licence

Code sous licence MIT. Les données restent celles de leurs producteurs, sous leurs licences. Les logos de `site/logos/` ne sont pas couverts par la licence MIT : ils appartiennent à leurs établissements, et ceux qui viennent de Wikimedia Commons gardent la licence indiquée dans `src/logos.json`.

Un outil libre du collectif [Irréductix](https://irreductix.fr).
