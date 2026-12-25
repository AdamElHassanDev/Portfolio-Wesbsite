---
service: networks
title: 'Wi-Fi faible dans une maison en pierre ou en béton au Liban'
description: 'Une dalle de béton laisse passer 3 % du signal Wi-Fi au plus, un mur de pierre aussi peu. Il faut une borne à chaque autre étage, reliée par câble.'
heading: 'Pourquoi le Wi-Fi passe-t-il mal dans une maison en pierre ou en béton, et que faire ?'
answer: 'La pierre et le béton absorbent le Wi-Fi. Une dalle de béton de 20 cm laisse passer 3 % du signal au plus. Un routeur plus puissant n’y change presque rien, car le téléphone répond à travers les mêmes murs. Chaque autre étage a besoin d’une borne Wi-Fi (petit émetteur), reliée au routeur par son propre câble. Un répéteur, ou un mesh sans câble, coûte environ la moitié du débit à chaque relais.'
figures:
  floors:
    component: Floors
    alt: 'Une maison en pierre de trois niveaux, dessinée deux fois en coupe. Sur le premier dessin, un routeur est posé au rez-de-chaussée. Son signal remplit ce niveau, il en reste un peu à l’étage au-dessus et rien au dernier étage. Sur le second, un câble va du routeur à une borne Wi-Fi sous le plafond de chaque étage, et le signal est fort partout.'
    caption: 'Un routeur seul ne couvre que son étage. À chacun des autres étages, une borne reliée par son propre câble donne un signal fort.'
    words:
      alone: 'Le routeur seul'
      reaches: 'Un câble vers chaque étage'
      router: 'Routeur'
      cable: 'Câble'
      point: 'Borne Wi-Fi'
sources:
  - name: 'University of Southern California pour Magis Networks, Propagation Losses Through Common Building Materials: 2.4 GHz vs 5 GHz'
    url: https://www.am1.us/wp-content/uploads/Documents/E10589_Propagation_Losses_2_and_5GHz.pdf
    date: 2002-08-01
    language: en
  - name: 'UIT (ITU), Report ITU-R P.2346-6, Compilation of measurement data relating to building entry loss (tableau 26)'
    url: https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-P.2346-6-2026-PDF-E.pdf
    date: 2026-06-01
    language: en
  - name: 'UIT (ITU), Recommendation ITU-R P.2040-4, Effects of building materials and structures on radio-wave propagation (tableau 3)'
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

Chaque mur absorbe une partie des ondes et en renvoie une autre. Les valeurs des blocs de béton creux et des plaques de plâtre [1], comme celles du mur de pierre [2], ont été mesurées. Celles du béton sont calculées d’après un tableau de l’UIT, l’agence des Nations unies pour les télécommunications [3].

| Entre le routeur et le téléphone | Signal restant à 2,4 GHz | Signal restant à 5 GHz |
|---|---|---|
| Cloison en plâtre, une plaque de chaque côté | Environ 80 % | Environ 80 % |
| Mur en blocs de béton creux, 20 cm | Environ 20 % | Environ 9 % |
| Dalle de béton, 20 cm | 3 % au plus | 0,3 % au plus |
| Vieux mur de pierre à remplissage en vrac, 40 cm | Non mesuré | Moins de 0,2 % |

: En ligne droite, à travers un mur sec. De biais ou à travers un mur humide, il en reste moins.

En laboratoire, le béton a laissé passer encore moins, avec ou sans armature d’acier [4]. Le Wi-Fi se contente de peu : derrière une seule dalle, il peut rester acceptable. Derrière la deuxième, il n’en reste rien d’utile, car 3 % de 3 %, c’est moins d’un millième.

La bande de 2,4 GHz porte plus loin, mais elle est plus lente et les voisins l’utilisent aussi. La bande de 5 GHz est rapide dans la même pièce et s’arrête au premier mur épais. C’est pourquoi un routeur neuf et cher déçoit souvent dans une vieille maison.

## Trouver le point faible en dix minutes

1. Coupez les données mobiles du téléphone. Sinon, vous risquez de mesurer le mauvais réseau.
2. À deux mètres du routeur, lancez un test de débit dans le navigateur et notez la vitesse de téléchargement.
3. Refaites le test dans chaque pièce où vous avez besoin d’internet, porte fermée.

| Votre résultat | Où se perd le débit | Que faire |
|---|---|---|
| Rapide près du routeur, lent dans une pièce | Dans les murs et les dalles | Une borne Wi-Fi dans cette pièce ou tout près |
| Lent juste à côté du routeur | Dans le routeur ou sur la ligne | Le même test avec un ordinateur relié par câble |
| Rapide le matin, lent chaque soir | Dans le réseau de votre fournisseur | Lui seul peut y remédier |

Si une application affiche la force du signal, −60 dBm ou mieux est une bonne valeur pour une maison [5]. À −70 dBm, un iPhone commence à chercher une autre borne [6].

## Où placer le routeur

Il se trouve en général là où la ligne entre dans la maison, souvent dans un coin près du tableau électrique. Sa place est au centre de la maison, en hauteur et à découvert [7], pas dans un placard. Dans une maison de trois niveaux, installez-le à celui du milieu : le signal n’a alors qu’une dalle à traverser dans chaque sens. Il suffit pour cela d’un câble plus long. Commencez donc par là.

## Répéteur, mesh ou borne Wi-Fi ?

| Appareil | Comment il reçoit internet | Débit perdu |
|---|---|---|
| Répéteur | Par radio, depuis le routeur | Environ la moitié |
| Mesh sans câble | Par radio, d’un appareil à l’autre | Environ la moitié à chaque relais, deux relais au plus |
| Borne Wi-Fi (point d’accès) | Par câble, depuis le routeur | Aucun |

: Règle approximative d’un fabricant, pour chaque relais par radio [5].

Un répéteur suffit pour une seule pièce et pour des messages. Placez-le à mi-chemin entre le routeur et cette pièce [7] : là où il n’y a pas de signal, il n’a rien à répéter.

Mesh (réseau maillé) veut seulement dire que plusieurs appareils forment un même réseau. Reliés par câble, ils valent des bornes Wi-Fi. Sans câble, ils ne sont qu’une chaîne de répéteurs. Voici [quel appareil convient à quel logement, et son prix au Liban](/fr/guides/best-wifi-router-lebanon/).

## Un câble vers chaque étage

{{floors}}

Chaque borne a son propre câble, tiré depuis le routeur et non depuis la borne du dessous. La norme admet jusqu’à 100 mètres, plus qu’il n’en faut dans une maison. Le passage existe souvent déjà : la gaine d’une ancienne ligne de téléphone ou d’antenne, la cage d’escalier, ou le mur extérieur, avec un câble prévu pour le soleil et la pluie. Les gaines des fils électriques ne sont pas faites pour cela.

Les câbles bon marché sont souvent en aluminium, recouvert d’une fine couche de cuivre. Ils ne respectent pas la norme des câbles réseau [8] : demandez du cuivre pur. Si vous ouvrez des murs pour des travaux, faites poser une gaine vide vers chaque étage. Le guide [prix d’une installation électrique](/fr/guides/electrical-wiring-cost-lebanon/) dit quoi prévoir d’autre tant que les murs sont ouverts.

## Invités et clients

Un réseau invité a son propre nom et son propre mot de passe. Les visiteurs ont accès à internet, mais ni à vos caméras, ni à votre imprimante, ni à la caisse. La plupart des routeurs le permettent, il suffit de l’activer.

## Internet pendant une coupure de courant

Le routeur et le boîtier de la fibre demandent ensemble environ 14 W [9], soit à peu près 0,3 kWh en 24 heures. Sur un circuit alimenté par l’[onduleur](/fr/guides/hybrid-inverter/), ils restent allumés. Sans onduleur, une petite batterie de secours pour le routeur rend service. Un modèle de 37 Wh, annoncé à 10 000 mAh, tient environ deux heures : 37 Wh, moins un cinquième de pertes, divisés par 14 W. Sa tension doit être celle qui est inscrite sur le bloc d’alimentation du routeur, souvent 12 V. Une autre tension peut détruire le routeur.

Les bornes Wi-Fi peuvent recevoir leur courant par le câble réseau (PoE). Une seule batterie près du routeur suffit alors pour tous les étages, à condition que votre fournisseur ait lui aussi du courant.

## Quand la ligne elle-même est lente

Si un ordinateur relié par câble au routeur est lent lui aussi, aucune borne n’y changera rien. Le DSL devient plus lent à mesure que l’on s’éloigne du central téléphonique, la fibre non. En octobre 2026, les travaux de la fibre avaient commencé dans neuf zones du pays, et 16 autres étaient prévues avant la fin de l’année [10]. Voici [comment vérifier votre adresse et ce que coûte la fibre](/fr/guides/fiber-internet-lebanon/). Pour une maison, Starlink n’est pas encore une solution : l’autorité de régulation ne l’autorise qu’aux entreprises et aux institutions [11]. Voici [qui peut s’y abonner, et à quel prix](/fr/guides/starlink-lebanon/).
