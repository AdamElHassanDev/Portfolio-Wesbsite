---
service: solar
title: 'Onduleur hybride au Liban : soleil, État et générateur'
description: 'Soleil, batterie, État, et le générateur en dernier : comment l’onduleur hybride change de source, pourquoi la lumière vacille, quel réglage choisir.'
heading: 'Que fait un onduleur hybride entre le soleil, l’électricité de l’État et le générateur ?'
answer: 'Un onduleur hybride choisit à chaque instant la source qui alimente la maison. Avec le réglage le plus économique, le soleil passe d’abord, puis la batterie, puis l’électricité de l’État, et le générateur en dernier. Le passage dure environ 10 à 20 millièmes de seconde : la plupart des appareils continuent de fonctionner. Certains onduleurs sortent d’usine avec l’État et le générateur en premier. Faites vérifier ce réglage, car votre facture de générateur en dépend.'
figures:
  day:
    component: Day
    alt: 'Une journée représentée sur quatre lignes, de haut en bas le soleil, la batterie, l’électricité de l’État et le générateur. Un trait épais suit la source qui alimente la maison : du matin à l’après-midi le soleil, qui remplit aussi la batterie, puis la batterie jusque tard dans la nuit, ensuite l’électricité de l’État pendant un court moment, enfin le générateur jusqu’au retour du soleil.'
    caption: 'Exemple d’une journée où le soleil passe en premier et le générateur en dernier. Le trait épais suit la source qui alimente la maison.'
    words:
      sun: 'Soleil'
      battery: 'Batterie'
      state: 'État (EDL)'
      generator: 'Générateur'
      feeds: 'Vers la maison'
sources:
  - name: 'Voltronic Power, manuel d’une série d’onduleurs hybrides de 3 et 5 kVA (en anglais)'
    url: https://voltronicpower.com/content/download/Manual/AxpertVMII-PF1_manual.pdf
    date: 2026-12-25
  - name: 'Deye, manuel d’une série d’onduleurs hybrides de 3 à 6 kW (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2026/04/28/BManualSUN-3-6K-SG04LP1-EU-SM220260427en.pdf
    date: 2026-04-27
  - name: 'Victron Energy, manuel d’un onduleur chargeur, chapitre sur la configuration (en anglais)'
    url: https://www.victronenergy.com/media/pg/MultiPlus-II_230V/en/configuration.html
    date: 2026-12-25
  - name: 'Deye, fiche technique d’une série triphasée de 5 à 12 kW (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2026/09/15/BDatasheetSUN-5-12K-SG04LP3-EU-AM2-LV20260911en.pdf
    date: 2026-09-11
---

## Un appareil pour quatre sources

Les panneaux et la batterie fournissent du courant continu. Vos appareils ont besoin de courant alternatif, à 220 volts. L’onduleur hybride (inverter) transforme l’un en l’autre, charge la batterie et reçoit aussi le courant de l’État et du générateur. L’onduleur « on-grid », simplement raccordé au réseau, est différent : il a besoin de l’électricité de l’État et s’arrête pendant une coupure, même à midi.

## Qui passe en premier

{{day}}

| Réglage | Qui alimente la maison | Ce que cela change |
|---|---|---|
| Utility first (réseau d’abord) | L’État ou le générateur, dès que l’un des deux est là. Le soleil et la batterie, seulement pendant une coupure | La batterie reste pleine, la facture de générateur reste élevée |
| Solar first (soleil d’abord) | Le soleil pendant la journée. La nuit, l’État ou le générateur, si l’un des deux est là | La batterie est réservée aux coupures |
| SBU (solaire, batterie, réseau) | Le soleil, puis la batterie. L’État ou le générateur seulement quand elle descend au niveau que vous fixez | La facture de générateur la plus basse |

: Noms affichés à l’écran d’un modèle dont « utility first » est le réglage d’usine [1]. D’autres marques emploient d’autres mots, et certaines permettent de choisir heure par heure [2].

Si la facture de générateur n’a presque pas baissé malgré vos panneaux, regardez d’abord ce réglage.

## Ce que l’on voit et entend au passage

On entend le clic d’un relais, c’est-à-dire d’un interrupteur placé dans l’onduleur. Le passage dure environ 10 à 20 millièmes de seconde [1]. Une lampe peut clignoter une fois, et la plupart des appareils continuent comme si de rien n’était. Comme l’onduleur continue d’alimenter la maison avec le soleil et la batterie, les fils restent sous tension pendant les coupures : ne touchez jamais une lampe ou une prise démontée, même quand « le courant est coupé ». Si un ordinateur redémarre à chaque passage, demandez la plage d’entrée prévue pour les ordinateurs : l’onduleur bascule alors plus vite [1].

Quand l’électricité de l’État revient, l’onduleur l’observe d’abord, pendant 60 secondes selon un manuel, et ne s’y raccorde qu’ensuite [2]. Certains modèles émettent un signal sonore quand le courant extérieur disparaît. Ce signal peut être désactivé. Si un numéro et un voyant rouge apparaissent aussi, voyez [ce que signifient les codes d’erreur](/fr/guides/inverter-not-working/).

## Pourquoi la lumière vacille parfois

| Ce que vous voyez | Cause probable | Que faire |
|---|---|---|
| Un seul clignotement | Le passage d’une source à l’autre | Rien |
| La lumière vacille sans cesse quand le générateur tourne | Son courant est instable, et l’onduleur va et vient entre deux sources [3] | Prévenir le propriétaire du générateur, faire vérifier la plage d’entrée |
| La lumière baisse un instant quand une pompe ou un climatiseur démarre | Un moteur ordinaire prend au démarrage plusieurs fois son courant normal | Rien, si la baisse est faible et brève |
| Des lampes soudain beaucoup trop vives, ou les unes vives et les autres faibles | Le fil neutre est peut-être desserré | Couper tous les disjoncteurs et appeler aussitôt un électricien |

## Pourquoi certains générateurs ne conviennent pas

Un onduleur n’accepte le courant extérieur que dans certaines limites. Un modèle accepte 170 à 280 volts dans la plage pour ordinateurs, 90 à 280 volts dans celle pour appareils simples, et 40 à 65 Hz [1]. Un autre manuel indique 185 à 265 volts et 48 à 51,5 Hz pour l’entrée du réseau [2]. La fréquence (Hz) suit la vitesse du moteur du générateur. Un générateur qui tourne un peu trop vite est donc accepté par un onduleur et refusé par l’autre. La maison reste alors sur la batterie pendant que le générateur tourne.

L’autre raison est la batterie. Le premier de ces modèles la charge depuis l’extérieur avec 30 A au plus, à moins que quelqu’un n’ait réglé moins [1]. Une batterie de 48 V se charge à environ 54 V, ce qui fait 30 × 54, soit environ 1 600 W. Un abonnement de 5 A n’en fournit que 1 100, et son disjoncteur saute. Avec 10 A pour la batterie, il faut environ 540 W, et la moitié de l’abonnement reste pour la maison. Voyez [pourquoi le disjoncteur saute](/fr/guides/breaker-keeps-tripping/).

## Régler « le soleil d’abord »

1. Faites-le avec l’installateur, et photographiez d’abord chaque page des réglages.
2. Choisissez SBU, ou le réglage de votre menu qui met l’État et le générateur en dernier.
3. Fixez le niveau de batterie où le courant extérieur prend le relais, par exemple 30 % avec une batterie au lithium et 50 % avec une batterie au plomb. En hiver, mieux vaut un peu plus, pour garder une réserve en cas de coupure.
4. Limitez la charge depuis l’extérieur à ce que permet votre abonnement, ou chargez seulement avec le soleil.
5. Comparez ce qu’indique le compteur du générateur pour la semaine d’avant et la semaine d’après.

Ne touchez ni au type de batterie ni aux tensions du même menu. Une mauvaise tension de charge peut détruire la batterie.

Certains onduleurs ont une entrée réservée au générateur [2]. D’autres n’en ont qu’une pour les deux. Ils ne distinguent pas l’électricité de l’État, bon marché, de celle du générateur, qui est chère, et votre réglage vaut pour l’une et l’autre.

## Peut-il démarrer un générateur tout seul ?

Certains modèles le font, si le générateur est à vous et peut être démarré par un signal extérieur. Vous fixez un niveau de batterie, par exemple 30 %. Quand la batterie descend à ce niveau, l’onduleur envoie le signal, et le générateur démarre et charge la batterie [2]. Avant l’achat, demandez deux choses qui doivent aller ensemble : un contact de démarrage sur l’onduleur (« contact sec ») et l’entrée correspondante sur le générateur.

Avec un abonnement, cela ne marche pas : c’est le propriétaire du générateur qui décide quand il tourne.

## Ce qu’il peut alimenter

La puissance nominale est celle qu’il fournit pendant des heures : 5 kW font environ 23 A à 220 V. Au démarrage d’un moteur, l’onduleur donne un instant davantage : pour beaucoup de modèles, environ le double pendant cinq à dix secondes [1][2]. Ensuite, il s’arrête. Par forte chaleur, il donne moins : à partir de 45 °C pour l’un des modèles [4]. Les prix des onduleurs de 3 à 12 kW sont dans le guide [Prix d’un onduleur au Liban](/fr/guides/inverter-price-lebanon/).

La plupart des maisons sont en monophasé. En triphasé, regardez chaque phase : sur le même modèle, une phase seule fournit au plus la moitié de la puissance nominale [4], soit 6 kW avec un onduleur de 12 kW. Un onduleur monophasé ne fait pas tourner une pompe triphasée. Voyez le guide sur les [pompes solaires](/fr/guides/water-pump-three-phase-solar/).

## Sans batterie

Certains modèles fonctionnent aussi sans batterie [1]. Le soleil allège alors la facture pendant la journée, et l’État ou le générateur fournit le reste. Si aucun des deux n’est là, le moindre nuage ou un moteur qui démarre peut éteindre toute la maison, et la nuit, il n’y a pas de courant. Pour les coupures, il faut une batterie. Pour la taille, voyez [combien de panneaux et quelle batterie](/fr/guides/how-many-solar-panels/).
