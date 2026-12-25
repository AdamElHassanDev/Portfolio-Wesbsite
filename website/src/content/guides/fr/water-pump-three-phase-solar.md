---
service: electrical
title: 'Pompe solaire au Liban : forage et triphasé'
description: 'Une pompe triphasée tourne sans batterie : un variateur la démarre en douceur, un réservoir garde l’eau. Ce qui décide, et ce qu’il faut à un atelier.'
heading: 'Peut-on alimenter une pompe à eau ou un atelier en triphasé avec des panneaux solaires ?'
answer: 'Oui. Une pompe triphasée peut même se passer de batterie : les panneaux solaires alimentent un variateur de vitesse, qui démarre le moteur en douceur et suit le soleil, et un réservoir garde l’eau pour la nuit. La taille dépend d’une étude du puits, de l’eau nécessaire chaque jour et de la hauteur. Un atelier a besoin d’un onduleur hybride triphasé, capable de supporter le démarrage de son plus gros moteur.'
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
  - name: 'Franklin Electric, manuel des moteurs immergés (en anglais)'
    url: https://dwee.nebraska.gov/sites/default/files/water/2026_60Hz_AIM_Manual_Submersible_Systems.pdf
    date: 2026-06-26
  - name: 'Schneider Electric, Electrical installation guide 2016, figure N63 (en anglais)'
    url: https://download.se.com/doc/Electrical_Installation_Guide_2016/Electrical%20Installation%20Guide%202016.pdf
    date: 2016-01-01
  - name: 'INVT, manuel d’une série de variateurs pour pompes solaires (en anglais)'
    url: https://www.invt.com/uploads/file1/20200413/Goodrive100-PV%20Series%20Solar%20Pumping%20Inverters_V1.6.pdf
    date: 2019-07-03
  - name: 'Ministère de l’Énergie et de l’Eau, demande pour un puits de plus de 150 m (en arabe)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99856-20161212051422.pdf
    date: 2016-12-12
  - name: 'Ministère de l’Énergie et de l’Eau, déclaration d’un puits (en arabe)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99853-20161212050150.pdf
    date: 2016-12-12
  - name: 'Deye, fiche technique d’une série d’onduleurs triphasés (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2026/09/15/BDatasheetSUN-5-12K-SG04LP3-EU-AM2-LV20260911en.pdf
    date: 2026-09-11
---

## Reconnaître le triphasé

Le triphasé arrive par trois fils sous tension au lieu d’un. Il est fait pour les gros moteurs. On le reconnaît de l’extérieur :

- La plaque du moteur indique 3~ et 380 ou 400 V.
- Son disjoncteur a trois ou quatre manettes reliées entre elles.
- La prise est épaisse et ronde, souvent rouge, avec quatre ou cinq broches.

## Stocker de l’eau plutôt que de l’électricité

{{pump}}

Pour un puits profond, il faudrait une grande batterie, et elle s’use. Le guide des Nations unies sur le pompage solaire au Liban conseille donc un réservoir ou un bassin qui suffit pour quelques jours [1]. La pompe travaille tant que le soleil brille, et l’eau descend toute seule là où vous en avez besoin, même la nuit.

À la station d’eau de Kobayat, au Akkar, des panneaux solaires aident à pomper vers le réservoir l’eau de plus de 20 localités [2].

## Ce que fait le variateur

Les panneaux donnent du courant continu. Le variateur le transforme en triphasé et fait tourner le moteur plus ou moins vite, selon le soleil. Il adoucit aussi le démarrage. Un moteur immergé démarré en direct prend un instant plusieurs fois son courant normal [3].

| Démarrage du moteur | Courant au démarrage |
|---|---|
| En direct | Le plus fort, plusieurs fois le courant normal |
| Étoile-triangle | Bien plus faible |
| Démarreur progressif | Plus faible, selon son réglage |
| Variateur | Le plus faible, à peine plus qu’en marche |

: D’après le guide d’un fabricant [4].

Pour un moteur de 380 V, les panneaux doivent fournir plusieurs centaines de volts [5]. Cette tension peut tuer, et elle est présente dès que la lumière touche les panneaux, même si tout est éteint. L’installation et la réparation sont réservées aux professionnels.

## Ce qui décide de la taille

Aucun chiffre ne convient à tous les puits. Nous étudions chaque cas, puis nous vous disons quels panneaux et quel variateur il faut. Voici ce qui décide :

1. **L’eau.** Ce qu’il vous faut chaque jour pendant les mois les plus secs.
2. **La hauteur.** Du niveau de l’eau dans le puits, pompe en marche, jusqu’à l’entrée du réservoir. Le frottement dans le tuyau s’y ajoute.
3. **La pompe.** Petite ou usée, elle demande plus d’électricité pour la même eau.
4. **Le soleil.** Quand la lumière est faible, la pompe tourne, mais l’eau n’arrive pas jusqu’en haut. En décembre et en janvier, les panneaux font monter beaucoup moins d’eau qu’en été.

## Tout dépend d’abord du puits

Le puits doit donner assez d’eau pendant une bonne partie de la journée. Faites-le tester avant d’acheter des panneaux. Si vous pompez plus d’eau qu’il n’en arrive, il se vide [1]. Sans eau, la pompe est vite détruite, car c’est l’eau qui refroidit le moteur et lubrifie la pompe. Un capteur dans le puits l’arrête à temps, un autre l’arrête quand le réservoir est plein. Les bons variateurs solaires ont une entrée pour chacun des deux [5].

Un nouveau puits demande une démarche auprès du ministère de l’Énergie et de l’Eau : une autorisation si l’on prévoit plus de 150 m de profondeur [6], sinon une déclaration [7]. Les règles pour les panneaux ne sont pas encore fixées : voyez le guide sur les [règles du solaire](/fr/guides/solar-roof-rules-lebanon/).

## La longueur du câble

Un câble trop fin prive le moteur d’une partie de sa puissance. Plus la pompe est loin, plus le câble doit être épais. Si le moteur est à plus de 50 m, le variateur a aussi besoin d’un filtre à sa sortie, sinon l’isolation du moteur peut s’abîmer [5].

## Un atelier avec des machines

Un atelier doit pouvoir travailler même par temps couvert. Il lui faut un [onduleur hybride](/fr/guides/hybrid-inverter/) triphasé avec une batterie, qui utilise aussi l’électricité de l’État et celle du générateur.

- **Le plus gros démarrage.** Un onduleur ne dépasse sa puissance nominale que pendant quelques secondes [8]. Un gros moteur démarré en direct peut demander davantage, et l’onduleur s’arrête. Avec un variateur, le moteur peut tourner, et aussi avec un démarreur progressif réglé assez bas.
- **Chaque phase à part.** Une phase ne fournit qu’une partie de la puissance nominale [8]. Il faut donc répartir les lampes, les prises et les petites machines sur les trois. Pour en savoir plus, voyez le guide [Triphasé ou monophasé](/fr/guides/three-phase-electricity-lebanon/).
- **L’heure.** Si les grosses machines tournent vers midi, l’une après l’autre, la batterie peut être plus petite.

Une petite machine peut parfois se passer de ligne triphasée : si sa plaque indique 220/380 V, certains petits variateurs créent les trois phases à partir d’une seule [5].

## Quand cela ne marche pas

- Le puits donne trop peu d’eau, ou personne ne sait combien.
- La pompe doit tourner la nuit et il n’y a pas de place pour un réservoir.
- Il y a trop d’eau à monter de trop profond, et trop peu de place pour les panneaux.
- Une montagne ou des arbres font de l’ombre sur les panneaux une grande partie de la journée.

Pendant les semaines sombres, beaucoup de variateurs de pompe peuvent aussi fonctionner avec le générateur, grâce à un commutateur qui ne laisse jamais passer les deux sources à la fois [5].

## Ce qu’il faut nous envoyer

Sur WhatsApp, selon ce que vous avez :

- Pour une pompe : une photo de sa plaque, la profondeur du puits et ce qu’il donne, l’eau nécessaire chaque jour, et l’endroit où le réservoir se trouve ou pourrait se trouver.
- Pour un atelier : la liste des machines avec une photo de chaque plaque, et ce qui marche en même temps.
- Pour les deux : des photos de l’endroit prévu pour les panneaux et du tableau électrique fermé, et les factures de l’État et du générateur.
