---
service: electrical
title: 'Pompe solaire au Liban : forage, pompe triphasée, atelier'
description: 'Une pompe triphasée tourne avec des panneaux, sans batterie : un variateur la démarre en douceur, un réservoir garde l’eau. Avec un exemple calculé.'
heading: 'Peut-on alimenter une pompe à eau ou un atelier en triphasé avec des panneaux solaires ?'
answer: 'Oui. Une pompe triphasée peut même se passer de batterie : les panneaux solaires alimentent un variateur de vitesse, qui démarre le moteur en douceur et suit le soleil, et un réservoir garde l’eau pour la nuit. Le nombre de panneaux dépend de l’eau nécessaire chaque jour et de la hauteur à franchir. Un atelier a besoin d’un onduleur hybride triphasé, capable de supporter le démarrage de son plus gros moteur.'
figures:
  pump:
    component: Pump
    alt: 'Une colline vue en coupe. Des panneaux solaires sont posés au sol, avec le variateur à côté. Un câble en part et descend dans un puits profond jusqu’à une pompe immergée, suspendue bien au-dessous du niveau de l’eau, avec un capteur de niveau au-dessus d’elle. De la pompe, un tuyau monte le long de la colline et entre par le haut dans un réservoir. Le réservoir est plus haut que la maison : l’eau descend donc toute seule jusqu’à elle.'
    caption: 'Le jour, le soleil fait monter l’eau dans le réservoir. De là, elle descend toute seule vers la maison et le jardin, sans électricité ni batterie.'
    words:
      panels: 'Panneaux'
      drive: 'Variateur'
      sensor: 'Capteur|de niveau'
      pump: 'Pompe|immergée'
      tank: 'Réservoir'
      use: 'L’eau descend|seule, même|la nuit'
sources:
  - name: 'PNUD, guide du pompage solaire au Liban (en anglais)'
    url: https://susana.org/_resources/documents/default/3-4149-7-1617094622.pdf
    date: 2015-05-19
  - name: 'Nations unies au Liban, énergie solaire pour la station d’eau de Kobayat, au Akkar (en anglais)'
    url: https://lebanon.un.org/sites/default/files/2023-02/English_UNHCR%20Press%20Release15%20February.pdf
    date: 2023-02-15
  - name: 'Daud et Mahmoud, Solar powered induction motor-driven water pump operating on a desert well, Renewable Energy 30'
    url: https://staff-old.najah.edu/sites/default/files/Solar_Powered_Induction_Motor-Driven_Water_Pump_Operating_On_A_Desert_Well,_Simulation_And_Field_Tests.pdf
    date: 2004-11-23
    language: en
  - name: 'Franklin Electric, manuel des moteurs immergés (en anglais)'
    url: https://dwee.nebraska.gov/sites/default/files/water/2026_60Hz_AIM_Manual_Submersible_Systems.pdf
    date: 2026-06-26
  - name: 'Schneider Electric, Electrical installation guide 2016, figure N63 (en anglais)'
    url: https://download.se.com/doc/Electrical_Installation_Guide_2016/Electrical%20Installation%20Guide%202016.pdf
    date: 2016-01-01
  - name: 'INVT, manuel d’une série de variateurs pour pompes solaires (en anglais)'
    url: https://www.invt.com/uploads/file1/20200413/Goodrive100-PV%20Series%20Solar%20Pumping%20Inverters_V1.6.pdf
    date: 2019-07-03
  - name: 'PVWatts, production de panneaux solaires, calculée pour Halba (en anglais)'
    url: https://pvwatts.nlr.gov/
    date: 2026-12-25
  - name: 'Ministère de l’Énergie et de l’Eau, demande pour un puits de plus de 150 m (en arabe)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99856-20161212051422.pdf
    date: 2016-12-12
  - name: 'Ministère de l’Énergie et de l’Eau, déclaration d’un puits (en arabe)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99853-20161212050150.pdf
    date: 2016-12-12
  - name: 'Deye, fiche technique d’une série triphasée de 5 à 12 kW (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2026/09/15/BDatasheetSUN-5-12K-SG04LP3-EU-AM2-LV20260911en.pdf
    date: 2026-09-11
---

## Reconnaître le triphasé

Le triphasé arrive par trois fils sous tension au lieu d’un. Il est fait pour les gros moteurs. On le reconnaît de l’extérieur :

- La plaque du moteur indique 3~ et 380 ou 400 V.
- Son disjoncteur a trois ou quatre manettes reliées entre elles.
- La prise est épaisse et ronde, souvent rouge, avec quatre ou cinq broches.

## Stocker de l’eau plutôt que de l’électricité

{{pump}}

Pour un puits profond, il faudrait une grande batterie, et elle s’use. Le guide des Nations unies sur le pompage solaire au Liban conseille donc un réservoir ou un bassin, prévu en moyenne pour trois jours [1]. La pompe travaille tant que le soleil brille, et l’eau descend toute seule là où vous en avez besoin, même la nuit.

À la station d’eau de Kobayat, au Akkar, 195 panneaux aident à pomper vers le réservoir l’eau de plus de 20 localités [2]. Sur un puits en Jordanie, 2,8 kW de panneaux ont fait monter 54 m³ d’eau par jour à 37 m de hauteur, selon des mesures faites pendant un an [3].

## Ce que fait le variateur

Les panneaux donnent du courant continu. Le variateur le transforme en triphasé et fait tourner le moteur plus ou moins vite, selon le soleil. Il adoucit aussi le démarrage. Un moteur immergé de 3,7 kW demande 9,6 A en marche, mais 60 A à l’instant où on le démarre en direct [4].

| Démarrage du moteur | Courant au démarrage |
|---|---|
| En direct | 5 à 10 fois |
| Étoile-triangle | 2 à 3 fois |
| Démarreur progressif | 3 à 5 fois |
| Variateur | 1,5 fois |

: Par rapport au courant en marche, d’après le guide d’un fabricant [5].

Pour un moteur de 380 V, les panneaux doivent fournir environ 550 V [6]. Cette tension peut tuer, et elle est présente dès que la lumière touche les panneaux, même si tout est éteint. L’installation et la réparation sont réservées aux professionnels.

## Combien de panneaux : trois étapes

Un exemple près de Halba, avec 60 m³ (60 000 litres) d’eau par jour en été :

1. **L’eau :** 60 m³ par jour.
2. **La hauteur :** du niveau de l’eau dans le puits, pompe en marche, jusqu’à l’entrée du réservoir. Ici, 85 + 15 m, plus 10 m pour le frottement dans le tuyau, soit 110 m.
3. **La puissance :** élever 1 m³ de 1 m demande 2,725 Wh [3], ce qui donne 60 × 110 × 2,725 Wh, soit environ 18 kWh. La pompe, le moteur et le variateur perdent à peu près la moitié de l’électricité, davantage s’ils sont petits ou usés. Il en faut donc 36 kWh. De mai à septembre, 1 kW de panneaux y produit environ 5,1 kWh par jour [7], et 36 ÷ 5,1 = 7 kW.

Quand la lumière est faible, la pompe tourne, mais l’eau n’arrive pas jusqu’en haut. Nous avons donc aussi calculé l’exemple heure par heure, pour une année typique. Il faut 8 kW, soit 14 panneaux de 580 W. En décembre et en janvier, ils montent moins de la moitié de cette eau, 26 à 28 m³ par jour.

## Tout dépend d’abord du puits

Dans l’exemple, le moteur fait 5,5 kW et le puits doit donner 10 m³ par heure pendant une bonne partie de la journée. Faites tester le puits avant d’acheter des panneaux. Si vous pompez plus d’eau qu’il n’en arrive, il se vide [1]. Sans eau, la pompe est vite détruite, car c’est l’eau qui refroidit le moteur et lubrifie la pompe. Un capteur dans le puits l’arrête à temps, un autre l’arrête quand le réservoir est plein. Les bons variateurs solaires ont une entrée pour chacun des deux [6].

Un nouveau puits demande une démarche auprès du ministère de l’Énergie et de l’Eau : une autorisation si l’on prévoit plus de 150 m de profondeur [8], sinon une déclaration [9]. Les règles pour les panneaux ne sont pas encore fixées : voyez le guide sur les [règles du solaire](/fr/guides/solar-roof-rules-lebanon/).

## La longueur du câble

Un câble trop fin prive le moteur d’une partie de sa puissance. Sur 150 m, avec les 14 A de l’exemple, un câble de 4 mm² fait perdre 17 V, un câble de 6 mm² 11,5 V. Si le moteur est à plus de 50 m, le variateur a aussi besoin d’un filtre à sa sortie, sinon l’isolation du moteur peut s’abîmer [6].

## Un atelier avec des machines

Un atelier doit pouvoir travailler même par temps couvert. Il lui faut un [onduleur hybride](/fr/guides/hybrid-inverter/) triphasé avec une batterie, qui utilise aussi l’électricité de l’État et celle du générateur.

- **Le plus gros démarrage.** Un onduleur courant de 12 kW fournit 24 kW pendant dix secondes [10]. Un moteur de 3,7 kW démarré en direct demande, l’espace d’un instant, près de 40 kVA. C’est trop, et l’onduleur s’arrête. Avec un variateur, le moteur peut tourner, et aussi avec un démarreur progressif réglé assez bas.
- **Chaque phase à part.** Une phase fournit au plus la moitié de la puissance nominale [10]. Il faut donc répartir les lampes, les prises et les petites machines sur les trois. Un exemple et l’abonnement qui convient à chaque moteur : voyez le guide [Triphasé ou monophasé](/fr/guides/three-phase-electricity-lebanon/).
- **L’heure.** Si les grosses machines tournent vers midi, l’une après l’autre, la batterie peut être plus petite.

Une petite machine peut parfois se passer de ligne triphasée : si sa plaque indique 220/380 V, certains variateurs, jusqu’à 2,2 kW, créent les trois phases à partir d’une seule [6].

## Quand cela ne marche pas

- Le puits donne trop peu d’eau, ou personne ne sait combien.
- La pompe doit tourner la nuit et il n’y a pas de place pour un réservoir.
- Il y a trop d’eau à monter de trop profond : 100 m³ par jour depuis 300 m demandent plus de 30 kW de panneaux.
- Une montagne ou des arbres font de l’ombre sur les panneaux une grande partie de la journée.

Pendant les semaines sombres, beaucoup de variateurs de pompe peuvent aussi fonctionner avec le générateur, grâce à un commutateur qui ne laisse jamais passer les deux sources à la fois [6].
