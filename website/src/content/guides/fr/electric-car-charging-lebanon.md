---
service: electrical
title: 'Recharger une voiture électrique chez soi au Liban'
description: 'Il faut à la voiture sa propre ligne, une mise à la terre et un différentiel. Combien de temps dure la recharge, et que demander avant d’acheter une borne.'
heading: 'Comment recharger une voiture électrique à la maison au Liban ?'
answer: 'Il faut à la voiture sa propre ligne depuis le tableau électrique, avec mise à la terre et interrupteur différentiel. La recharge ne commence en général qu’à 6 ampères : un abonnement de 5 ne suffit pas. Avec 10 ampères, 100 km demandent environ neuf heures. Ce que votre maison peut donner à la voiture dépend d’une étude. Envoyez-nous sur WhatsApp des photos du tableau et des factures, et le modèle de la voiture.'
sources:
  - name: 'Ressources naturelles Canada, consommation des voitures neuves (données, notre propre décompte)'
    url: https://ouvert.canada.ca/data/fr/dataset/98f1a129-f628-4ce4-b24d-6f16bf24dd64
    date: 2026-12-23
  - name: 'Agence américaine de l’environnement, comment sont mesurées consommation et autonomie (en anglais)'
    url: https://www.epa.gov/greenvehicles/fuel-economy-and-ev-range-testing
    date: 2026-07-01
  - name: 'ADAC, pertes de charge mesurées sur cinq voitures électriques (en allemand)'
    url: https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/laden/ladeverluste-elektroauto-studie/
    date: 2026-08-06
  - name: 'Victron Energy, manuel d’une borne de recharge murale'
    url: https://www.victronenergy.com/media/pg/EV_Charging_Station/fr/index-fr.html
    date: 2026-12-25
  - name: 'WorkSafe New Zealand, recharger sa voiture à la maison en sécurité (en anglais)'
    url: https://www.worksafe.govt.nz/managing-health-and-safety/consumers/safe-living-with-electricity/safely-charging-your-electric-vehicle-at-home/
    date: 2018-09-14
  - name: 'WorkSafe New Zealand, fiche sur les prises pour voitures électriques (en anglais)'
    url: https://www.worksafe.govt.nz/dmsdocument/3966-buying-and-using-the-right-plug-at-home-and-work-for-electric-vehicles-fact-sheet/
    date: 2018-08-24
  - name: 'Legrand, comment installer une prise de recharge pour voiture électrique'
    url: https://www.legrand.fr/questions-frequentes/comment-effectuer-linstallation-de-ma-prise-de-recharge-pour-voiture-electrique
    date: 2026-12-25
  - name: 'Legrand, cahier des charges des bornes de recharge, câbles et disjoncteurs compris'
    url: https://assets.legrand.com/pim/DOCUMENT/legrand-cctp-irve-3.0.pdf
    date: 2026-12-25
  - name: 'Observatoire européen des carburants alternatifs, systèmes de recharge et prises (en anglais)'
    url: https://alternative-fuels-observatory.ec.europa.eu/general-information/recharging-systems
    date: 2026-12-25
---

## Combien de temps pour 100 km

En règle générale, la recharge ne commence qu’à 6 A, et certaines voitures en demandent plus [4]. Un abonnement de 5 A ne suffit donc pas. Ce qui compte, c’est ce que la maison laisse à la voiture, et non l’abonnement entier.

| Courant pour la voiture | 100 km en |
|---|---:|
| 6 A | 15 heures |
| 10 A | 9 heures |
| 16 A | 6 heures |
| 32 A | 3 heures |

: Pour une voiture qui prend 20 kWh aux 100 km. Sur 208 versions de petits SUV électriques dans les données officielles du Canada, la moitié consomme moins et l’autre moitié plus [1]. Ces essais comptent l’électricité à la prise, avec les pertes habituelles de la recharge [2].

Une nuit de dix heures donne 66 km avec 6 A et 110 km avec 10 A. Si vous roulez moins que cela dans la journée, inutile d’aller plus vite.

L’électricité de l’État n’est là que quelques heures. En quatre heures, 10 A donnent 44 km et 32 A 140 km. C’est là qu’une borne de recharge (wallbox) est utile : un chargeur fixé au mur, sur une ligne puissante, si votre abonnement à l’électricité de l’État le permet. Un courant faible gaspille aussi davantage, et la recharge dure alors un peu plus que dans le tableau : dans un essai sur cinq voitures, 13 à 24 % de l’électricité n’est jamais arrivée à la batterie sur une prise ordinaire à 10 A, contre 5 à 7 % sur une borne de 11 kW [3].

## Ce qui décide du courant pour la voiture

Nous étudions chaque cas, puis nous vous disons combien d’ampères la voiture peut avoir et ce que demande sa ligne. Cela dépend de plusieurs points :

- **L’abonnement** auprès de l’État et du générateur, et les heures où chacun des deux est là.
- **Ce qui marche en même temps** que la recharge, comme les climatiseurs, le four ou la pompe à eau. Ce que prennent ces appareils est dans le guide sur [les ampères à la maison](/fr/guides/how-many-amps/).
- **Le chemin du tableau électrique à la voiture,** et la présence d’une mise à la terre dans la maison.
- **La voiture :** combien de kilomètres vous faites par jour, et combien d’ampères elle accepte.

Envoyez-nous sur WhatsApp des photos du tableau électrique, des factures de l’État et du générateur, et de l’endroit où la voiture est garée. Ajoutez le modèle de la voiture.

## Ce que demande la ligne de la voiture

Une voiture demande beaucoup de courant pendant des heures, et de vieux fils peuvent alors surchauffer [5]. Rien que pour la sécurité, l’automobile-club allemand déconseille de recharger sur une prise ordinaire [3]. L’électricien doit prévoir :

- **Une ligne réservée à la voiture** depuis le tableau électrique, sans rien d’autre dessus. Un fabricant demande des fils d’au moins 2,5 mm² pour 16 A et 10 mm² pour 32 A [8].
- **Un disjoncteur et un interrupteur différentiel de 30 mA** pour la voiture seule. Les règles françaises exigent les deux pour chaque point de recharge [7]. Le manuel de la borne dit si le différentiel doit être de type A, F ou B.
- **Une mise à la terre.** Elle protège la personne qui touche la voiture en cas de défaut dans celle-ci ou dans le câble. Sans elle, une borne peut refuser de charger [4]. Les vieilles maisons n’en ont pas toujours : voyez [prise de terre et protection des appareils](/fr/guides/earthing-voltage-protection/).

Ne mettez jamais de rallonge, de multiprise ni d’adaptateur de voyage entre le chargeur et la prise. Cela peut provoquer un incendie [6]. Si une fiche ou une prise chauffe, arrêtez la recharge et appelez un électricien.

Nous n’avons trouvé aucune règle libanaise officielle sur la recharge à la maison (décembre 2026).

## Recharger avec le soleil

Le surplus solaire de votre toit est la recharge la moins chère : une fois l’installation payée, il ne coûte plus rien. Vient ensuite l’électricité de l’État, et le générateur est le plus cher. Ce qui reste à la voiture dépend du toit, de la saison et de ce que la maison consomme. En hiver, c’est beaucoup moins qu’en été. Si vous avez déjà une installation solaire, envoyez-nous aussi une photo de l’onduleur.

- **À midi.** La voiture doit alors être à la maison. Beaucoup de bornes se règlent sur certaines heures, et quelques-unes suivent le soleil toutes seules [4].
- **Pas avec la batterie de la maison.** La voiture peut la vider en une soirée, puis la maison reste dans le noir.
- **Dans les limites de l’onduleur.** Il alimente la maison et la voiture à la fois. Si les deux demandent plus qu’il ne peut donner, il s’arrête. Voyez [ce que fait un onduleur hybride](/fr/guides/hybrid-inverter/).

## Ce qu’il faut demander avant d’acheter une borne

1. **La prise est-elle la bonne ?** Les voitures destinées à l’Europe ont le type 2, celles destinées à l’Amérique du Nord et au Japon en général le type 1, celles destinées à la Chine la prise GB/T [9].
2. **Monophasé ou triphasé ?** Une borne de 11 kW a besoin du [triphasé](/fr/guides/three-phase-electricity-lebanon/), avec 16 A par phase. En monophasé, elle ne donne que 16 × 220 = 3 520 W.
3. **Peut-on régler les ampères, à partir de 6 A ?** Le mieux est qu’elle les réduise d’elle-même quand la maison a besoin de plus.
4. **Que fait-elle quand le générateur prend le relais ?** Si elle continue à 32 A, le disjoncteur de l’abonnement saute. Un électricien peut aussi la mettre sur un circuit que seule l’électricité de l’État alimente.
5. **Quel différentiel lui faut-il, et qu’est-ce qui est déjà intégré ?**
6. **Sur quel compteur ?** Dans un parking commun, la ligne doit partir du vôtre.
