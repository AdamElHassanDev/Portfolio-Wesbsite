---
service: solar
title: 'Onduleur en panne au Liban : codes d’erreur et réparation'
description: 'Le code 09 signale une pièce défectueuse chez une marque, un court-circuit chez une autre. Ce que vous pouvez vérifier, et ce qu’il ne faut jamais toucher.'
heading: 'Onduleur en panne : que vérifier avant d’appeler, et quand faut-il le faire réparer ?'
answer: 'Photographiez l’écran : le numéro indique la cause. Souvent, la batterie est vide ou la consommation trop forte : éteignez les gros appareils. N’ouvrez jamais l’onduleur et ne touchez pas aux câbles de la batterie et des panneaux, dangereux même quand tout est éteint. Si la panne revient après un redémarrage avec une batterie chargée, il faut réparer : envoyez à un électricien des photos de l’écran et de l’étiquette.'
figures:
  wall:
    photo: corner
    caption: 'Une photo comme celle-ci aide beaucoup l’électricien : à gauche les disjoncteurs, au milieu l’onduleur et son écran, à droite la batterie et ses voyants.'
sources:
  - name: 'Défense civile libanaise, numéro d’urgence (en anglais et en arabe)'
    url: https://www.civildefense.gov.lb/
    date: 2026-12-25
  - name: 'HSE, autorité britannique de la sécurité au travail, utiliser les batteries sans danger (en anglais)'
    url: https://www.hse.gov.uk/pubns/indg139.pdf
    date: 2011-07-01
  - name: 'Voltronic Power, manuel d’une série d’onduleurs hybrides de 3 et 5 kVA (en anglais)'
    url: https://voltronicpower.com/content/download/Manual/AxpertVMII-PF1_manual.pdf
    date: 2026-12-25
  - name: 'Growatt, manuel des onduleurs SPF 3500 ES et SPF 5000 ES (en anglais)'
    url: https://en.growatt.com/upload/file/SPF_3500-5000_ES_User_Manual_EN_202109.pdf
    date: 2021-09-07
  - name: 'Felicity Solar, guide utilisateur de l’onduleur IVEM6048-II'
    url: https://doc.felicitysolar.com/Manual-lang/2.FR/FR-Manual_IVEM6048-II%20Guide%20utilisateur%20-%20Fran%C3%A7ais.pdf
    date: 2025-09-04
  - name: 'Deye, manuel d’une série d’onduleurs hybrides de 3 à 6 kW (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2026/04/28/BManualSUN-3-6K-SG04LP1-EU-SM220260427en.pdf
    date: 2026-04-27
  - name: 'Deye, manuel d’une série d’onduleurs hybrides triphasés de 5 à 12 kW (en anglais)'
    url: https://www.deyeinverter.com/deyeinverter/2022/04/12/manual-sun-(5-12)k-sg04lp3-au-deye-1.pdf
    date: 2022-03-16
  - name: 'Voltronic Power, ce que l’entreprise dit d’elle-même (en anglais)'
    url: https://voltronicpower.com/
    date: 2026-12-25
  - name: 'pv magazine, enquête de la Haute école spécialisée bernoise sur les pannes d’onduleurs domestiques (en anglais)'
    url: https://www.pv-magazine.com/2023/02/08/survey-shows-34-3-failure-rate-for-residential-inverters-over-15-years/
    date: 2023-02-08
---

## D’abord, dans cet ordre

1. **Odeur, fumée, eau.** Si cela sent le brûlé ou si l’onduleur est mouillé, ne touchez à rien et appelez un électricien. Si quelque chose fume ou brûle, ou si la batterie gonfle ou dégage une odeur, faites sortir tout le monde et appelez la Défense civile au 125 [1].
2. **Lumière.** Servez-vous de la lampe du téléphone, jamais d’une bougie. Les batteries au plomb peuvent dégager de l’hydrogène, et une flamme suffit pour provoquer une explosion [2].
3. **Écran.** Photographiez-le avec le numéro affiché. Le voyant rouge clignote-t-il, ou reste-t-il allumé ? Si l’onduleur bipe, filmez-le pendant dix secondes.
4. **Gros appareils.** Éteignez le climatiseur, le chauffe-eau, le four, la bouilloire et la pompe.
5. **Un seul redémarrage.** Si rien ne sent le brûlé et que rien n’est mouillé, éteignez puis rallumez une fois l’onduleur avec son propre bouton. Si la panne revient, laissez-le éteint. Quand la batterie est vide, redémarrer ne sert à rien : laissez l’onduleur allumé, pour que le soleil, l’électricité de l’État ou le générateur la recharge.

Si l’installateur vous a montré un bypass, le commutateur qui alimente la maison sans l’onduleur, utilisez-le jusqu’à la réparation.

## Ce qu’il ne faut jamais toucher

Éteindre l’onduleur ne supprime pas le danger : les quatre fabricants cités ici le disent [3][4][5][6]. La batterie reste sous tension et, à la lumière du jour, les panneaux fournissent une tension qui peut tuer [6].

- N’ouvrez pas le boîtier, même pour le nettoyer ou chercher un fusible. N’enfoncez rien dans le ventilateur.
- Ne touchez à aucun câble de l’onduleur, de la batterie ou des panneaux.
- Laissez les disjoncteurs de la batterie et des panneaux comme ils sont.

## Ce que signifie le numéro

Sur les onduleurs Axpert de Voltronic, les Growatt et les Felicity, un voyant rouge qui clignote est une alerte : l’appareil fonctionne encore. S’il reste allumé, c’est une panne [3][4][5]. Un Deye affiche au milieu de son écran un F suivi de deux chiffres [6].

| Alerte, le voyant clignote | Famille Axpert, Growatt SPF | Felicity IVEM | Bips par seconde |
|---|---|---|---|
| Batterie faible | 04 | 03 | 1 |
| Surcharge | 07 | 02 | 2 |
| Ventilateur bloqué | 01 | 01 | 3 |

: Un bip par seconde peut aussi annoncer autre chose : c’est le numéro qui compte [3][4][5].

| Panne, le voyant reste allumé | Famille Axpert, Growatt SPF | Felicity IVEM | Deye |
|---|---|---|---|
| Batterie vide | 04 | aucun | F56 |
| Surcharge | 07 | 10 | F18/F34 |
| Surchauffe | 02 | 18 à 21 | F64 |
| Ventilateur bloqué | 01 | 17 | aucun |
| Court-circuit en sortie | 05 | 09 | aucun |
| Bus : tension trop haute | 08 | 01 | F55 |
| Bus : échec au démarrage | 09 | 03 | F07 |

: D’après les manuels [3][4][5][6]. F07 et F55 viennent du manuel d’un Deye triphasé [7]. D’autres séries et d’autres marques peuvent avoir d’autres numéros.

Ne lisez que la colonne de votre marque : le code 09 désigne une pièce défectueuse sur un Axpert, mais un court-circuit sur un Felicity. Voltronic n’a pas sa propre marque [8] : ses Axpert se vendent sous beaucoup de noms. Votre onduleur est de cette famille si son manuel donne 01 pour le ventilateur et 07 pour la surcharge.

## Que faire

- **Batterie vide, surcharge.** Ne laissez allumés que la lumière et internet. Le guide [Pourquoi le disjoncteur saute](/fr/guides/breaker-keeps-tripping/) explique quand le courant revient de lui-même.
- **Surchauffe, ventilateur bloqué.** Laissez l’onduleur éteint pendant dix minutes [6] et dégagez ce qui l’entoure : les fabricants demandent 20 à 50 cm libres sur les côtés, et 50 cm au-dessus et au-dessous [3][6]. Si le ventilateur est arrêté ou plein de poussière, c’est à l’électricien de s’en occuper.
- **Court-circuit en sortie.** Un appareil ou un câble de la maison est sans doute défectueux. Abaissez toutes les manettes du tableau, laissez l’onduleur éteint et appelez un électricien. Sur un Axpert, 05 peut aussi signaler une surchauffe interne [3].
- **Bus.** C’est le nom de la haute tension continue que l’onduleur crée à l’intérieur. Une surtension venue de l’extérieur [5], une batterie ou des panneaux qui donnent trop [7] ou une pièce défectueuse [3] peuvent la faire monter trop haut. Si elle ne s’établit pas, les manuels mettent en cause des pièces internes [3][4][5]. Si un redémarrage ne suffit pas, appelez un électricien.
- **F35, F42, F47 ou F48 sur un Deye.** En général, l’onduleur n’est pas en cause. F35 veut dire qu’aucun courant n’arrive de l’extérieur, ce qui est normal pendant une coupure. Les autres signalent que le courant arrive avec une tension ou une fréquence anormale [6], par exemple avec un [générateur qui ne convient pas](/fr/guides/hybrid-inverter/).
- **Écran noir.** Appuyez d’abord sur une touche : parfois, seul l’éclairage de l’écran est éteint. S’il reste noir, la batterie est complètement vide ou un fusible interne a fondu [3]. Appelez un électricien.

## Qui appeler, et avec quelles photos

D’abord l’installateur, qui connaît le câblage. S’il ne répond pas, un électricien qui répare les onduleurs. Envoyez :

1. L’écran avec son numéro, et la vidéo si l’onduleur bipe.
2. L’étiquette du boîtier, avec le modèle et le numéro de série.
3. Le mur entier, pour que l’on voie quelle manette est abaissée.
4. Une phrase : depuis quand, ce qui était allumé, et s’il y avait de l’orage ou si le courant venait de revenir.

{{wall}}

## Réparer ou remplacer

- **La garantie d’abord.** Cherchez la facture et adressez-vous au vendeur avant que quelqu’un n’ouvre le boîtier. Deye ne couvre pas les dégâts causés par une tentative de réparation [6].
- **Réparer.** Le ventilateur et le fusible interne se remplacent [3]. Pour le reste, demandez le prix, si l’on trouve encore des pièces pour ce modèle, et quelle garantie couvre la réparation.
- **Remplacer.** Un simple repère : si la réparation coûte plus de la moitié du prix d’un [onduleur neuf](/fr/guides/inverter-price-lebanon/), mieux vaut le neuf.
- **La durée de vie.** Dans une enquête suisse sur d’autres marques, environ un tiers des onduleurs domestiques ont eu une première panne en 15 ans, plus tôt quand ils étaient placés à l’extérieur [9].

Si la [batterie](/fr/guides/lithium-or-lead-acid/) est vide tous les soirs, un onduleur neuf n’y changera pas grand-chose : elle est sans doute usée ou trop petite, ou un réglage est mauvais. Si les pannes suivent les orages, voyez le guide sur la [protection contre les surtensions](/fr/guides/earthing-voltage-protection/).

Nous réparons aussi des onduleurs et des [installations solaires](/fr/solar/) posés par d’autres.
