---
service: networks
title: 'Wi-Fi faible dans une maison en pierre ou en béton au Liban'
description: 'Une dalle de béton laisse 3 % du signal Wi-Fi ou moins, un mur de pierre pas davantage. Ce qui aide : une borne à chacun des autres étages, sur câble.'
heading: 'Pourquoi le Wi-Fi passe-t-il mal dans une maison en pierre ou en béton, et que faire ?'
answer: 'La pierre et le béton absorbent les ondes du Wi-Fi. Une dalle de béton de 20 cm laisse 3 % du signal ou moins. Un routeur plus puissant n’y change presque rien, car le téléphone répond à travers les mêmes murs. Ce qui aide : un petit émetteur (borne Wi-Fi) à chacun des autres étages, avec son propre câble. Un répéteur, ou un mesh sans câble, coûte la moitié du débit environ à chaque saut.'
figures:
  floors:
    component: Floors
    alt: 'La même maison en pierre de trois niveaux, dessinée deux fois en coupe. Dans la première, un routeur au rez-de-chaussée. Son signal remplit ce niveau, il en reste un peu à l’étage au-dessus et rien au dernier étage. Dans la seconde, un câble va du routeur à une borne Wi-Fi sous le plafond de chaque étage, et le signal est bon partout.'
    caption: 'Un seul routeur couvre son étage. Avec un câble et une borne pour chacun des autres étages, le signal est bon partout.'
    words:
      alone: 'Le routeur seul'
      reaches: 'Un câble vers chaque étage'
      router: 'Routeur'
      cable: 'Câble'
      point: 'Borne Wi-Fi'
sources:
  - name: 'University of Southern California for Magis Networks, Propagation Losses Through Common Building Materials: 2.4 GHz vs 5 GHz'
    url: https://www.am1.us/wp-content/uploads/Documents/E10589_Propagation_Losses_2_and_5GHz.pdf
    date: 2002-08-01
    language: en
  - name: 'ITU, Report ITU-R P.2346-6, Compilation of measurement data relating to building entry loss (table 26)'
    url: https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-P.2346-6-2026-PDF-E.pdf
    date: 2026-06-01
    language: en
  - name: 'ITU, Recommendation ITU-R P.2040-4, Effects of building materials and structures on radio-wave propagation (table 3)'
    url: https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.2040-4-202509-I!!PDF-E.pdf
    date: 2025-09-01
    language: en
  - name: 'NIST, Electromagnetic Signal Attenuation in Construction Materials (NISTIR 6055)'
    url: https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir6055.pdf
    date: 1997-10-01
    language: en
  - name: 'TP-Link Omada, What Performance Can You Expect in a Mesh Network'
    url: https://support.omadanetworks.com/en/document/13323/
    date: 2026-08-21
    language: en
  - name: 'Apple Platform Deployment, Wi-Fi roaming support in Apple devices'
    url: https://support.apple.com/guide/deployment/wi-fi-roaming-support-dep98f116c0f/web
    date: 2024-09-25
    language: en
  - name: 'TP-Link, How to Improve Your Wi-Fi Signal and Wireless Range'
    url: https://www.tp-link.com/us/support/faq/468/
    date: 2026-04-17
    language: en
  - name: 'Fluke Networks, CCA Wire: What Is Copper Clad Aluminum Cable?'
    url: https://flukenetworks.com/findit/6002212
    date: 2026-12-25
    language: en
  - name: 'Prysmian, Energy consumption of telecommunication access networks'
    url: https://www.prysmian.com/staticres/energy-consumption-whitepaper/26/
    date: 2026-12-25
    language: en
  - name: 'MTV Lebanon, Fiber-Optic work underway in 9 areas, to expand to 16 more by end-2026'
    url: https://www.mtv.com.lb/en/news/1748765
    date: 2026-10-16
    language: en
  - name: 'Telecommunications Regulatory Authority (TRA), FAQs, Starlink Satellite Internet Services in Lebanon'
    url: https://www.tra.gov.lb/FAQs-Starlink
    date: 2026-09-23
    language: en
---

## Ce que les murs et les dalles font au signal

Chaque mur absorbe une partie des ondes et en renvoie une autre. Les valeurs du parpaing et du plâtre [1] et du mur de pierre [2] ont été mesurées. Celles du béton sont calculées d’après une table de l’UIT, l’agence des Nations unies pour les télécommunications [3].

| Entre le routeur et le téléphone | Reste à 2,4 GHz | Reste à 5 GHz |
|---|---|---|
| Cloison en plâtre | Environ 90 % | Environ 90 % |
| Mur en parpaings creux, 20 cm | Environ 20 % | Environ 9 % |
| Dalle de béton, 20 cm | 3 % ou moins | 0,3 % ou moins |
| Vieux mur de pierre avec remplissage, 40 cm | Non mesuré | Moins de 0,2 % |

: En ligne droite, à travers un mur sec. De biais ou à travers un mur humide, il reste moins.

En laboratoire, le béton a laissé encore moins, avec ou sans acier [4]. Le Wi-Fi se contente d’un petit reste : après une seule dalle, il peut être acceptable. Après la deuxième, il ne reste rien d’utile, car 3 % de 3 % font moins d’un millième.

La bande de 2,4 GHz porte plus loin, mais elle est plus lente et les voisins l’utilisent aussi. La bande de 5 GHz est rapide dans la même pièce et s’arrête au premier mur épais. C’est pourquoi un routeur neuf et cher déçoit souvent dans une vieille maison.

## Trouver le point faible en dix minutes

1. Coupez les données mobiles du téléphone. Sinon, vous risquez de mesurer un autre réseau.
2. À deux mètres du routeur, lancez un test de débit dans le navigateur et notez la vitesse de téléchargement.
3. Refaites le test dans chaque pièce où vous avez besoin d’internet, porte fermée.

| Résultat | Où le débit se perd | Ce qui aide |
|---|---|---|
| Rapide près du routeur, lent dans une pièce | Dans les murs et les dalles | Une borne Wi-Fi dans cette pièce ou tout près |
| Lent juste à côté du routeur | Dans le routeur ou sur la ligne | Le même test avec un ordinateur sur câble |
| Bon le matin, lent chaque soir | Dans le réseau du fournisseur | Lui seul peut y remédier |

Si une application affiche la force du signal, −60 dBm ou mieux convient pour une maison [5]. À −70 dBm, un iPhone commence à chercher une autre borne [6].

## Où placer le routeur

Il se trouve en général là où la ligne entre dans la maison, souvent dans un coin près du tableau électrique. Sa place est au centre, en hauteur et à découvert [7], pas dans un placard. Dans une maison de trois niveaux, choisissez celui du milieu : le signal n’a alors qu’une dalle à traverser dans chaque sens. Il ne faut pour cela qu’un câble plus long. Commencez donc par là.

## Répéteur, mesh ou borne Wi-Fi

| Appareil | Comment internet lui parvient | Ce que cela coûte en débit |
|---|---|---|
| Répéteur | Par radio, depuis le routeur | Environ la moitié |
| Mesh sans câble | Par radio, d’un appareil à l’autre | Environ la moitié à chaque saut, deux sauts au plus |
| Borne Wi-Fi (point d’accès) | Par câble, depuis le routeur | Rien |

: Règle approximative d’un fabricant pour chaque saut par radio [5].

Un répéteur suffit pour une pièce et pour des messages. Placez-le à mi-chemin entre le routeur et cette pièce [7] : là où il n’y a pas de signal, il n’a rien à répéter.

Mesh veut seulement dire que plusieurs appareils forment un même réseau. Reliés par câble, ils valent des bornes Wi-Fi. Sans câble, c’est une chaîne de répéteurs.

## Un câble vers chaque étage

{{floors}}

Chaque borne a son propre câble depuis le routeur, et non depuis la borne du dessous. La norme permet jusqu’à 100 mètres, plus qu’il n’en faut dans une maison. Le passage existe souvent déjà : la gaine d’une ancienne ligne de téléphone ou d’antenne, la cage d’escalier, ou le mur extérieur, avec un câble prévu pour le soleil et la pluie. Les gaines des fils électriques ne sont pas faites pour cela.

Les câbles bon marché sont souvent en aluminium sous une fine couche de cuivre. Ils ne respectent pas la norme des câbles réseau [8] : demandez du cuivre pur. Si des murs sont ouverts pour des travaux, faites poser une gaine vide vers chaque étage.

## Invités et clients

Un réseau invité a son propre nom et son propre mot de passe. Les visiteurs ont accès à internet, mais pas à vos caméras, à votre imprimante ni à la caisse. La plupart des routeurs le permettent, il suffit de l’activer.

## Quand le courant est coupé

Le routeur et le boîtier de la fibre consomment ensemble environ 14 W [9], soit environ 0,3 kWh en 24 heures. Sur un circuit alimenté par l’[onduleur](/fr/guides/hybrid-inverter/), ils restent allumés. Sans onduleur, une petite batterie pour routeur rend service. Un modèle de 37 Wh, vendu comme 10 000 mAh, tient environ deux heures : 37 Wh, moins un cinquième de pertes, divisés par 14 W. Sa tension doit être celle de l’alimentation du routeur, souvent 12 V. Une autre tension peut détruire le routeur.

Les bornes Wi-Fi peuvent recevoir leur courant par le câble réseau (PoE). Une seule batterie près du routeur peut alors alimenter tous les étages, tant que votre fournisseur a lui aussi du courant.

## Quand la ligne elle-même est lente

Si un ordinateur relié par câble au routeur est lent lui aussi, aucune borne n’y changera rien. Le DSL perd de la vitesse avec la distance jusqu’au central téléphonique, la fibre non. En octobre 2026, les travaux de la fibre avaient commencé dans neuf zones du pays, et 16 autres étaient prévues avant la fin de l’année [10]. Pour une maison, Starlink n’est pas encore une solution : le régulateur ne l’autorise qu’aux entreprises et aux institutions [11].
