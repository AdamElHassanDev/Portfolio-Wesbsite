---
service: solar
title: 'Batterie lithium ou plomb pour le solaire au Liban ?'
description: 'Le lithium donne environ 90 % de sa capacité et dure environ 10 ans ou plus, le plomb la moitié et 2 à 5 ans. Ce qui les use, et que vérifier.'
heading: 'Batterie au lithium ou au plomb pour le solaire au Liban, et combien de temps dure-t-elle ?'
answer: 'Là où le courant est coupé chaque jour, la batterie au lithium (LiFePO4) est le meilleur choix. Environ 90 % de sa capacité est utilisable et, avec une charge par jour, elle dure environ 10 ans, souvent plus. Une batterie au plomb ne devrait être vidée qu’à moitié, et elle dure alors environ 2 à 5 ans. Elle convient encore à une petite réserve qui sert rarement. La chaleur use les deux plus vite.'
figures:
  battery:
    photo: battery
    caption: 'Une batterie au lithium à côté de son onduleur. Le petit boîtier entre les deux contient le disjoncteur de la batterie.'
sources:
  - name: 'Victron Energy, Lithium-ion vs. Lead-acid Batteries'
    url: https://www.victronenergy.com/knowledge-articles/2015/3/30/batteries-lithium-ion-vs-agm
    date: 2015-03-30
    language: en
  - name: 'Pacific Northwest National Laboratory (ministère américain de l’Énergie), Analysis of Small-Scale Storage Options'
    url: https://www.pnnl.gov/main/publications/external/technical_reports/PNNL-33634.pdf
    date: 2022-10-01
    language: en
  - name: 'Victron Energy, fiche technique de batteries au lithium fer phosphate (en anglais)'
    url: https://www.victronenergy.com/upload/documents/Datasheet-12,8-&-25,6-Volt-lithium-iron-phosphate-batteries-Smart-EN.pdf
    date: 2026-12-25
  - name: 'Victron Energy, fiche technique de batteries au gel et AGM (en anglais)'
    url: https://www.victronenergy.com/upload/documents/Datasheet-GEL-and-AGM-Batteries-EN.pdf
    date: 2026-12-25
  - name: 'HSE, autorité britannique de la sécurité au travail, utiliser les batteries sans danger (en anglais)'
    url: https://www.hse.gov.uk/pubns/indg139.pdf
    date: 2011-07-01
  - name: 'Nature Energy, Multi-year field measurements of home storage systems (Figgener et autres)'
    url: https://doi.org/10.1038/s41560-024-01620-9
    date: 2024-09-16
    language: en
  - name: 'Zenodo, enquête sur la consommation d’électricité des foyers au Liban (données en anglais, notre propre décompte)'
    url: https://doi.org/10.5281/zenodo.16906657
    date: 2025-08-19
  - name: 'An-Nahar, les batteries au lithium dans les maisons (en arabe)'
    url: https://www.annahar.com/lebanon/society/267976/%D8%A8%D8%B7%D8%A7%D8%B1%D9%8A%D8%A7%D8%AA-%D8%A7%D9%84%D9%84%D9%8A%D8%AB%D9%8A%D9%88%D9%85-%D9%82%D9%86%D8%A7%D8%A8%D9%84-%D9%85%D9%88%D9%82%D9%88%D8%AA%D8%A9-%D9%81%D9%8A-%D8%A7%D9%84%D9%85%D9%86%D8%A7%D8%B2%D9%84
    date: 2026-01-08
  - name: 'Gouvernement britannique, Domestic battery energy storage systems: a review of safety risks'
    url: https://www.gov.uk/government/publications/domestic-battery-energy-storage-systems
    date: 2020-10-02
    language: en
  - name: 'Défense civile libanaise, numéro d’urgence (en anglais et en arabe)'
    url: https://www.civildefense.gov.lb/
    date: 2026-12-25
  - name: 'Battery University, BU-302: Series and Parallel Battery Configurations'
    url: https://www.batteryuniversity.com/article/bu-302-series-and-parallel-battery-configurations/
    date: 2021-10-25
    language: en
  - name: 'IEC 62619:2022, exigences de sécurité pour les batteries au lithium fixes (en anglais)'
    url: https://webstore.iec.ch/en/publication/64073
    date: 2022-05-24
  - name: 'Arab Reform Initiative, Lebanon’s Solar Rollout'
    url: https://www.arab-reform.net/publication/lebanons-solar-rollout-in-what-ways-has-it-been-an-unjust-energy-transition/
    date: 2024-06-12
    language: en
---

## La comparaison en un tableau

Les batteries au gel et AGM sont aussi des batteries au plomb, mais leur acide ne coule pas [4].

| Ce qui compte | Lithium (LiFePO4) | Plomb |
|---|---|---|
| Part utilisable de la capacité | Environ 90 % [1] | Environ 50 % [1] |
| Durée de vie avec une charge par jour | Environ 10 ans, souvent plus | Environ 2 à 5 ans |
| Perte entre la charge et l’usage | Environ 7 % [2] | Environ 15 % [2] |
| Pour environ 5 kWh par nuit | Une batterie, environ 40 kg [3] | Quatre blocs de 12 V et 220 Ah, environ 260 kg [4] |
| À moitié vide pendant des jours | Sans dommage [3] | S’use avant l’heure [3] |
| Au-dessous de 0 °C | Ne doit pas être chargé [2] | Beaucoup plus faible [4] |
| Gaz pendant la charge | Aucun | De l’hydrogène, surtout avec les batteries à acide liquide [5] |

## D’où viennent ces chiffres

Un laboratoire du ministère américain de l’Énergie a fait la moyenne des données de nombreux fabricants, pour des batteries qui donnent chaque fois 80 % de leur capacité [2]. Une charge par jour, cela en fait 365 par an.

| Batterie | Charges | Années à une charge par jour |
|---|---:|---:|
| Lithium (LiFePO4) | 6 050 | 16,6 |
| Plomb, acide liquide | 1 133 | 3,1 |
| Plomb, gel | 989 | 2,7 |
| Plomb, AGM | 457 | 1,3 |

: Le nombre d’années est celui des charges divisé par 365.

Une batterie au plomb qui ne donne chaque fois que la moitié de sa capacité supporte environ une fois et demie ce nombre de charges [4]. On arrive ainsi à environ 2 à 5 ans.

Le lithium vieillit aussi avec le temps, même sans servir. Le laboratoire compte environ 15 ans [2]. Dans 21 foyers en Allemagne, des batteries au lithium ont perdu chaque année deux à trois points de pourcentage de leur capacité [6]. Après dix ans, il en resterait environ 70 à 80 % : une batterie plus petite, pas une batterie morte.

Au Liban, une enquête de 2025 a relevé l’année de l’installation et celle des batteries. Sur 332 foyers équipés entre 2020 et 2022, 61 avaient déjà des batteries plus récentes, et 33 de ces 61 ont maintenant du lithium [7].

## Ce qui raccourcit leur vie

- **La chaleur.** Pour une batterie au gel qui reste seulement en réserve, une fiche technique indique 12 ans à 20 °C, 6 ans à 30 °C et 3 ans à 40 °C [4]. Le lithium vieillit lui aussi plus vite à la chaleur [2]. Une armoire en tôle au soleil d’août est le pire endroit pour les deux.
- **Le froid.** Au-dessous de 0 °C environ, le lithium ne doit pas être chargé [2]. Une bonne batterie refuse d’elle-même et attend qu’il fasse moins froid. Dans un village de montagne, il lui faut une pièce où il ne gèle pas.
- **Les semaines sombres.** Une batterie au plomb qui est rarement pleine perd définitivement de sa capacité [3]. Avec trop peu de panneaux, cela arrive chaque année en décembre.
- **Une taille trop juste.** La batterie se vide alors jusqu’à la limite toutes les nuits. Le guide sur [les panneaux, l’onduleur et la batterie](/fr/guides/how-many-solar-panels/) montre quelle taille choisir.

## Où la placer

{{battery}}

Un ingénieur du Conseil mondial de l’énergie au Liban résume la règle : hors du logement, dans un local électrique ou sur un balcon que la pluie d’hiver n’atteint pas [8]. Une norme américaine pour les maisons admet le garage, le débarras et l’extérieur à près d’un mètre des portes et des fenêtres, mais ni le séjour ni les chambres [9].

Choisissez un endroit sec, à l’ombre et aéré, loin des bouteilles de gaz et de tout carburant. Si vous avez le choix, ne la placez pas sur le seul chemin vers la sortie du logement.

Les batteries au plomb dégagent de l’hydrogène pendant la charge. Dans une pièce fermée, une étincelle suffit pour provoquer une explosion [5]. Il leur faut de l’air frais, et aucune flamme à proximité.

Si une batterie gonfle, dégage une odeur ou fume, n’y touchez pas. Faites sortir tout le monde et appelez la Défense civile au 125 [10].

## Anciennes et neuves ensemble

Ne mélangez pas des batteries au plomb d’âge, de type ou de taille différents. L’ensemble ne vaut pas mieux que la plus faible d’entre elles [11], et une neuve parmi des anciennes, c’est de l’argent perdu. Remplacez-les toutes en même temps, et laissez ce travail à un électricien : un outil qui touche les deux bornes provoque des brûlures, et la batterie peut exploser [5].

Une installation au lithium peut souvent être agrandie plus tard, mais seulement avec le même modèle de batterie. Demandez avant l’achat combien on peut en ajouter. Si vous passez du plomb au lithium, faites d’abord vérifier [l’onduleur](/fr/guides/hybrid-inverter/) : tous ne savent pas charger le lithium.

## Sur l’étiquette et dans les documents

- **L’énergie en kWh.** Volts × ampères-heures ÷ 1 000. 51,2 V × 100 Ah font 5,1 kWh, dont environ 4,6 utilisables. 12 V × 220 Ah font 2,6 kWh, dont 1,3 utilisable.
- **Les ampères-heures du plomb.** Ils valent d’habitude pour un usage lent, en 20 heures (C20). Vidée en cinq heures, la batterie donne 15 à 20 % de moins [4]. Un chiffre donné pour 100 heures (C100) est encore plus flatteur.
- **La norme de sécurité.** Pour le lithium, c’est la norme IEC 62619 [12]. Demandez le rapport d’essai où figure exactement ce modèle.
- **L’âge.** La date de fabrication et le numéro de série, écrits aussi sur la facture.
- **La garantie par écrit.** Combien d’années, combien de charges ou de kWh, quelle capacité à la fin, et qui remplace la batterie au Liban. Le guide [Prix d’une batterie lithium au Liban](/fr/guides/lithium-battery-price-lebanon/) dit ce que vaut cette garantie au Liban, et combien coûtent les batteries.

## Quand elle est usée

Ne videz jamais l’acide d’une batterie au plomb, et n’abandonnez jamais la batterie au bord de la route. Au Liban, beaucoup arrivent chez les recycleurs sans leur acide, et une partie de cet acide a fini dans les égouts, le sol et les rivières [13]. Demandez avant l’achat qui reprendra l’ancienne batterie. Cela vaut aussi pour le lithium.
