---
service: solar
title: 'Combien de panneaux solaires pour 5, 10 ou 15 A au Liban ?'
description: 'Environ 4 panneaux de 600 W pour un appartement à 5 A, 8 pour une maison à 10 A, 12 à 14 pour une grande maison à 15 A. Avec un calculateur.'
heading: 'Combien de panneaux solaires, quel onduleur et quelle batterie pour 5, 10 ou 15 ampères ?'
answer: 'Au Liban, un appartement abonné au générateur (5 ampères) demande environ 4 panneaux de 600 W, un onduleur de 3,6 kW et une batterie au lithium de 5 kWh. Une maison à 10 ampères demande 8 panneaux, 5 kW et 10 kWh. Une grande maison à 15 ampères demande 12 à 14 panneaux, 10 kW et 20 kWh. Un petit commerce avec trois vitrines réfrigérées demande 10 à 12 panneaux, 5 kW et 10 kWh.'
figures:
  calculator:
    component: Sizer
sources:
  - name: 'National Laboratory of the Rockies (ancien NREL), PVWatts avec les données de satellites NSRDB (en anglais)'
    url: https://pvwatts.nlr.gov/
    date: 2026-12-25
  - name: 'Voltronic Power, manuel d’une série d’onduleurs hybrides de 3 et 5 kVA (en anglais)'
    url: https://voltronicpower.com/content/download/Manual/AxpertVMII-PF1_manual.pdf
    date: 2026-12-25
  - name: 'Deye, manuel d’une série d’onduleurs hybrides de 3 à 6 kW (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2026/04/28/BManualSUN-3-6K-SG04LP1-EU-SM220260427en.pdf
    date: 2026-04-27
  - name: 'Zenodo, enquête sur la consommation d’électricité des foyers au Liban (données en anglais, notre propre décompte)'
    url: https://doi.org/10.5281/zenodo.16906657
    date: 2025-08-19
---

## Pour votre maison

Les ampères d’un abonnement indiquent ce qui peut marcher au même instant. Les panneaux et la batterie, eux, se choisissent d’après l’énergie d’une journée et d’une nuit entières, en kilowattheures (kWh). Deux maisons avec le même abonnement peuvent donc demander des installations différentes. Dans ces exemples, la maison a un climatiseur et la grande maison trois. Sans son climatiseur, la maison à 10 A a besoin de 6 à 8 panneaux. Avec un chauffe-eau électrique en plus du climatiseur, il en faut 10 à 12.

{{calculator}}

## Le même calcul au crayon

Prenons la maison à 10 A, à Tripoli, au Liban-Nord. Elle a un réfrigérateur, un congélateur, une machine à laver, une pompe à eau et un climatiseur de 12 000 BTU.

1. **Additionnez une journée d’hiver.** L’éclairage, la télévision, internet et les petits appareils consomment 3,5 kWh, le réfrigérateur et le congélateur 3, une lessive 0,8, la pompe 1, quatre heures de chauffage avec le climatiseur 2,4 et l’onduleur lui-même 1. Cela fait 11,7 kWh.
2. **Ajoutez les pertes.** Environ 7,3 de ces kWh servent quand il n’y a pas de soleil et passent par la batterie. À la charge et à la décharge, 0,8 kWh se perd, soit environ un dixième : la batterie elle-même perd environ 7 %, l’onduleur le reste. On arrive à 12,5 kWh.
3. **Divisez par le soleil.** Un jour de décembre ou de janvier, 1 kW de panneaux donne environ 2,5 kWh à Tripoli [1]. 12,5 ÷ 2,5 = 5 kW.
4. **Divisez par la puissance d’un panneau.** Aujourd’hui, un panneau courant fait 600 W. 5 ÷ 0,6 = 8,3, donc 8 panneaux.
5. **Pour la batterie, prenez la nuit la plus chargée.** C’est une nuit chaude : éclairage et petits appareils 2,5 kWh, réfrigérateur et congélateur 1,8, onduleur 0,6, six heures de climatisation 3,6, en tout 8,5 kWh. Une batterie au lithium donne 90 % de sa capacité, et une petite partie se perd à la décharge. 8,5 ÷ 0,9 ÷ 0,95 = 9,9, donc 10 kWh.
6. **Pour l’onduleur, additionnez ce qui marche en même temps.** Petits appareils 0,6 kW, réfrigérateur et congélateur 0,3, climatiseur 1,1, machine à laver 2, pompe 1,1, en tout 5,1 kW. Un onduleur de 5 kW suffit si la pompe attend que la machine à laver ait chauffé son eau.

Ce sont des ordres de grandeur. Vos factures sont plus précises : additionnez les kWh de janvier, État et générateur, divisez par 31, ajoutez 1 pour l’onduleur et prenez ce résultat à la place de celui de l’étape 1.

Quand la pompe démarre, elle prend un instant 28 à 38 A. Un [onduleur hybride](/fr/guides/hybrid-inverter/) de 5 kW donne 23 A. Beaucoup de modèles fournissent environ le double pendant cinq à dix secondes [2][3]. Cela suffit si peu d’autres appareils marchent à ce moment-là.

Les maisons réelles n’en sont pas loin. Dans une enquête de 2025, la valeur médiane de 581 foyers équipés est de 7 panneaux, et d’environ 12 kWh pour les batteries au lithium [4].

## Ce que cette installation ne peut pas alimenter

- **Un chauffe-eau électrique.** Pour que 80 litres d’eau gagnent 45 °C, il faut 80 × 45 × 1,163 ÷ 1 000 = 4,2 kWh, et le chauffe-eau en perd encore un peu. C’est pourquoi il faut alors 10 à 12 panneaux. Faites-le chauffer à midi, pas la nuit.
- **Un four à toute heure.** Il demande 2 à 2,5 kW d’un coup. Servez-vous-en le jour, et pas pendant que la machine à laver chauffe son eau.
- **La climatisation toute la nuit dans toutes les pièces.** Un climatiseur consomme environ 0,6 kWh en une heure, donc 4,8 kWh en huit heures. À lui seul, il vide une batterie de 5 kWh. Voyez le guide sur [la climatisation et le solaire](/fr/guides/air-conditioner-on-solar/).
- **Des radiateurs électriques.** Un seul consomme autant que trois climatiseurs en mode chauffage.

## Les semaines sombres

D’après les mêmes données [1], cette maison manque de soleil environ 60 jours dans une année typique, la plupart de novembre à mars. Si l’électricité de l’État arrive quatre heures par jour et charge aussi la batterie, il en reste environ 20.

Une batterie plus grande n’aide guère pendant ces semaines, car il ne reste pas de courant pour la remplir. Ce qui aide, c’est un [petit abonnement au générateur](/fr/guides/solar-or-generator/). En montagne, la neige s’y ajoute : [soleil, neige, vent et sel](/fr/guides/sun-snow-salt-north-lebanon/).

## La place sur le toit

Un panneau de 600 W mesure environ 2,38 × 1,13 m, soit 2,7 m². Huit panneaux occupent 22 m² sur une seule structure surélevée. En rangées sur un toit plat, il faut environ le double, pour qu’en décembre aucune rangée ne fasse de l’ombre à la suivante. Ne comptez que les endroits au soleil de neuf heures à quinze heures. En hiver, les réservoirs d’eau, la cage d’escalier et la maison voisine projettent de longues ombres.

Les règles pour les toits ne sont pas encore fixées. Le guide sur [les règles du solaire](/fr/guides/solar-roof-rules-lebanon/) dit où elles en sont.

## Avant d’acheter

Le résultat est une première estimation. Il faut encore examiner sur place l’ombre, le toit, le plus gros moteur, le tableau électrique et l’endroit prévu pour la [batterie](/fr/guides/lithium-or-lead-acid/). Préparez les factures de janvier et d’août. Pour ce que doit contenir un devis, voyez le guide pour [choisir un installateur](/fr/guides/choose-solar-installer/).
