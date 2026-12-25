---
service: solar
title: 'Climatisation solaire au Liban : combien de panneaux ?'
description: 'Avec un climatiseur de 12 000 BTU, une maison demande environ 8 panneaux et 10 kWh de batterie. Tableaux de 9 000 à 24 000 BTU, le jour et la nuit.'
heading: 'Peut-on alimenter un climatiseur au solaire, et combien de panneaux et de batteries faut-il ?'
answer: 'Oui, de préférence avec un climatiseur inverter. Un appareil de 12 000 BTU prend 1 000 à 1 100 W à pleine puissance et consomme en moyenne environ 0,6 kWh par heure. Au Liban, une maison qui s’en sert le jour, six heures la nuit et pour chauffer en hiver demande en tout environ 8 panneaux de 600 W et une batterie de 10 kWh. Avec 24 000 BTU, il faut 10 panneaux et 15 kWh.'
sources:
  - name: 'Mitsubishi Electric, manuel d’entretien de climatiseurs inverter de 2,5 à 7,1 kW, soit environ 9 000 à 24 000 BTU (en anglais)'
    url: https://library.mitsubishielectric.co.uk/pdf/download_full/5120
    date: 2026-12-25
  - name: 'LG, données d’un climatiseur inverter de 9 000 BTU (en anglais)'
    url: https://www.lg.com/my/residential-air-conditioners/single-split-air-conditioners/bs-q096j3a0/
    date: 2026-12-25
  - name: 'LG, données d’un climatiseur inverter de 12 000 BTU (en anglais)'
    url: https://www.lg.com/eg_en/residential-air-conditioners/s4-w12ja3aa/
    date: 2026-12-25
  - name: 'LG, données d’un climatiseur inverter de 18 000 BTU (en anglais)'
    url: https://www.lg.com/eg_en/residential-air-conditioners/s4-w18kl3aa/
    date: 2026-12-25
  - name: 'LG, données d’un climatiseur inverter de 24 000 BTU (en anglais)'
    url: https://www.lg.com/eg_en/residential-air-conditioners/s4-q24ke3a2/
    date: 2026-12-25
  - name: 'National Laboratory of the Rockies (ancien NREL), PVWatts avec les données satellite de la NSRDB (en anglais)'
    url: https://pvwatts.nlr.gov/
    date: 2026-12-25
  - name: 'LG, données d’un climatiseur sans inverter de 18 000 BTU (en anglais)'
    url: https://www.lg.com/my/residential-air-conditioners/single-split-air-conditioners/bs-c186cya0/
    date: 2026-12-25
  - name: 'Schneider Electric, Electrical installation guide 2016 (en anglais)'
    url: https://download.se.com/doc/Electrical_Installation_Guide_2016/Electrical%20Installation%20Guide%202016.pdf
    date: 2016-01-01
  - name: 'Voltronic Power, manuel d’onduleurs hybrides de 3 et 5 kVA (en anglais)'
    url: https://voltronicpower.com/content/download/Manual/AxpertVMII-PF1_manual.pdf
    date: 2026-12-25
  - name: 'Deye, manuel d’onduleurs hybrides de 3 à 6 kW (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2026/04/28/BManualSUN-3-6K-SG04LP1-EU-SM220260427en.pdf
    date: 2026-04-27
  - name: 'LG, données d’un climatiseur sans inverter de 12 000 BTU (en anglais)'
    url: https://www.lg.com/my/residential-air-conditioners/single-split-air-conditioners/bs-c126hya0/
    date: 2026-12-25
  - name: 'Energy Transitions, comparaison d’un climatiseur inverter et d’un modèle sans inverter en Arabie saoudite, Almogbel et autres (en anglais)'
    url: https://doi.org/10.1007/s41825-020-00033-y
    date: 2020-12-01
  - name: 'Gouvernement d’Australie-Méridionale, rafraîchir la maison (en anglais)'
    url: https://www.sa.gov.au/topics/energy-and-environment/using-saving-energy/cooling
    date: 2023-12-15
---

## Ce que demande chaque taille de climatiseur

| Climatiseur | Pleine puissance | Au démarrage | Heure moyenne |
|---|---:|---:|---:|
| 9 000 BTU | 600–810 W | 4 A | 0,45 kWh |
| 12 000 BTU | 990–1 060 W | 5 A | 0,6 kWh |
| 18 000 BTU | 1 550–1 630 W | 7 A | 0,9 kWh |
| 24 000 BTU | 2 010–2 080 W | 9 A | 1,2 kWh |

: Climatiseurs inverter de deux fabricants, d’après leurs propres données [1][2][3][4][5]. Par forte chaleur, ils peuvent prendre environ un quart de plus. L’heure moyenne est notre ordre de grandeur.

Les BTU mesurent le froid, pas l’électricité : 12 000 BTU font 3,5 kW de froid, et l’appareil prend pour cela environ 1 kW d’électricité.

Un climatiseur inverter démarre en douceur, sans prendre plus de courant qu’en marche [1]. Il ne tourne à pleine puissance que le temps de rafraîchir la pièce, puis il ralentit. Pour une heure moyenne, nous comptons donc un peu plus de la moitié : 0,6 kWh pour 12 000 BTU, comme dans notre [calculateur](/fr/guides/how-many-solar-panels/).

## Le jour et la nuit

| Climatiseur | Après-midi, 4 heures | Nuit, 6 heures | Panneaux pour les deux |
|---|---:|---:|---:|
| 9 000 BTU | 1,8 kWh | 2,7 kWh | 2 |
| 12 000 BTU | 2,4 kWh | 3,6 kWh | 2 |
| 18 000 BTU | 3,6 kWh | 5,4 kWh | 3 |
| 24 000 BTU | 4,8 kWh | 7,2 kWh | 4 |

: Panneaux de 600 W qui ne serviraient qu’au climatiseur. En été, chacun donne environ 3,2 kWh par jour à Tripoli [6]. Ce qui passe par la batterie perd environ un dixième.

Le jour, l’électricité va directement du toit au climatiseur. La nuit, elle vient de la batterie, et une batterie au lithium de 5 kWh n’en donne qu’environ 4,4. Après six heures de climatisation avec 12 000 BTU, il reste peu pour le réfrigérateur et les lampes.

## Ce qu’il faut pour toute la maison

Voici la maison à 10 A de notre guide sur [le nombre de panneaux](/fr/guides/how-many-solar-panels/), avec un réfrigérateur, un congélateur, une machine à laver et une pompe à eau. Le climatiseur rafraîchit quatre heures le jour et six la nuit. Un jour d’hiver, il chauffe quatre heures.

| Climatiseur | Panneaux de 600 W | Batterie | Onduleur |
|---|---:|---:|---:|
| Aucun | 6–8 | 10 kWh | 5 kW |
| 9 000 ou 12 000 BTU | 8 | 10 kWh | 5 kW |
| 18 000 BTU | 8–10 | 15 kWh | 6 kW |
| 24 000 BTU, ou deux de 12 000 | 10 | 15 kWh | 6 kW |

: Résultats de notre calculateur, pour Tripoli. Avec quatre heures d’électricité de l’État par jour, le plus petit nombre de panneaux suffit. Sans elle, comptez le plus grand.

Seul le chauffage demande des panneaux en plus. Pour rafraîchir, les 6 à 8 dont la maison a besoin en décembre suffisent, car ils donnent deux fois plus en été [6].

La batterie, elle, doit tenir pendant la nuit la plus chaude. Du soir au matin, la maison consomme 4,9 kWh sans climatiseur, 8,5 avec 12 000 BTU et 12 avec 24 000 BTU. Une batterie de 10 kWh lui en fournit environ 8,8, une de 15 kWh environ 13.

Un appartement à 5 A avec un seul réfrigérateur demande 4 panneaux, 5 kWh et un onduleur de 3,6 kW. Avec un climatiseur de 12 000 BTU la nuit, il lui faut 10 kWh, et 6 panneaux si l’appareil chauffe aussi en hiver. L’onduleur reste le même. Quand la batterie est vide, un [abonnement de 5 A](/fr/guides/how-many-amps/) ne suffit en général pas au climatiseur.

## Climatiseur inverter ou ancien modèle

Sur un climatiseur, « inverter » veut dire que le moteur change de vitesse. Cela n’a rien à voir avec l’onduleur de l’installation solaire, qu’on appelle aussi « inverter » au Liban.

| 18 000 BTU | Inverter | Ancien modèle, sans inverter |
|---|---|---|
| Pleine puissance | 1 630 W [4] | 1 600 W [7] |
| Au démarrage | 7 A [1] | 38 à 53 A |
| Quand la pièce est fraîche | Tourne lentement, à 240 W au minimum [4] | S’arrête et redémarre sans cesse |

: Démarrage de l’ancien modèle : son courant de 7,5 A [7] multiplié par cinq à sept, comme pour un moteur ordinaire [8].

Un onduleur de 5 kW donne 23 A. Beaucoup de modèles fournissent environ le double pendant cinq à dix secondes [9][10]. Un ancien climatiseur de 18 000 BTU peut donc couper le courant dans toute la maison quand il démarre. Un ancien modèle de 12 000 BTU prend 24 à 34 A [11][8]. Cela passe si peu d’autres appareils marchent à ce moment-là.

Dans un bureau en Arabie saoudite, deux climatiseurs de 18 000 BTU ont été comparés pendant 108 jours. Le modèle inverter a consommé jusqu’à 44 % de moins [12]. L’ancien peut donc prendre à la batterie presque deux fois plus dans la même nuit. Avant d’acheter une batterie plus grande pour lui, comparez [son prix](/fr/guides/lithium-battery-price-lebanon/) avec celui d’un climatiseur neuf.

## Pour que la batterie tienne jusqu’au matin

- **Rafraîchissez tant qu’il y a du soleil.** La batterie n’a alors pas à refroidir une pièce surchauffée. Fermez les volets et les rideaux avant que le soleil n’arrive sur les fenêtres [13].
- **Réglez le climatiseur entre 24 et 27 °C.** Plus la pièce est froide, plus il faut d’électricité [13].
- **Rafraîchissez une seule pièce, portes fermées.** Deux chambres avec 12 000 BTU chacune prennent 7,2 kWh en six heures.
- **Choisissez la bonne taille.** 9 000 BTU suffisent pour environ 20 m², 12 000 pour 30, 18 000 pour 40 et 24 000 pour 50 [13]. Juste sous un toit en béton sans isolation, il en faut plus. Un appareil trop petit tourne à pleine puissance toute la nuit.

## Les autres gros appareils

| Appareil | Puissance | Énergie |
|---|---:|---:|
| Chauffe-eau électrique, 80 litres | 1 500 W | 5 kWh par jour |
| Four | 2 100 W | 1,5 kWh par jour |
| Machine à laver qui chauffe son eau | 2 100 W | 0,8 kWh par lessive |
| Fer à repasser | 1 500 W | 0,75 kWh en une demi-heure |

: Ordres de grandeur, comme dans notre guide sur les ampères et dans notre calculateur.

À côté d’un climatiseur de 12 000 BTU, un onduleur de 5 kW peut alimenter un seul de ces appareils. Deux à la fois, c’est en général trop. Faites-les marcher l’un après l’autre vers midi, quand le soleil donne le plus.

## Avant d’acheter

Lisez sur la plaque du climatiseur les watts et le courant maximal en ampères. Demandez quelle puissance la batterie peut fournir à la fois : certaines batteries de 5 kWh ne donnent que 2,6 kW, trop peu pour un climatiseur et une machine à laver ensemble. Et dites à l’installateur combien d’heures le climatiseur doit marcher la nuit. Avec huit heures au lieu de six, la maison avec 12 000 BTU demande déjà 15 kWh.
