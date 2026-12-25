---
service: electrical
title: 'How many amperes do I need in Lebanon: 5, 10 or 15?'
description: 'With 5 A a flat runs refrigerator, lamps, television and internet. 10 A adds one large appliance at a time, 15 A two. With a table in watts and amperes.'
heading: 'How many amperes does a home or a shop need: 5, 10 or 15?'
answer: 'In Lebanon, a generator subscription of 5 amperes gives 1,100 watts: refrigerator, lamps, television and internet run together, and little else. 10 amperes add one large appliance at a time, such as an air conditioner, a pump or an iron. With 15 amperes two of them can run together. What counts is what runs at the same moment, not what you own. A shop with several refrigerators usually needs 10 or 15.'
figures:
  amperes:
    component: Amperes
    alt: 'Bar chart with lines for subscriptions of 5, 10 and 15 A. What is always on takes 1.5 A. On top of that come one at a time an air conditioner with 5.5 A, a water pump with 5.5, a water heater with 7, an iron with 7, an oven with 9.5, a washing machine that heats its water with 9.5 and a kettle with 10. All of them pass 5 A. Oven, washing machine and kettle pass 10 A too.'
    caption: 'Every bar is one appliance on top of what is always on, that is refrigerator, television, lamps and internet. If the bar passes a line, the next larger subscription is needed.'
    words:
      subscription: 'Subscription'
      unit: 'A'
      always: 'Always on'
      cooling: 'Air conditioner'
      pump: 'Water pump'
      heater: 'Water heater'
      iron: 'Iron'
      oven: 'Oven'
      washing: 'Washing machine'
      kettle: 'Kettle'
sources:
  - name: 'Schneider Electric, Electrical installation guide 2016 (table C1, chapters G, H and N)'
    url: https://download.se.com/doc/Electrical_Installation_Guide_2016/Electrical%20Installation%20Guide%202016.pdf
    date: 2016-01-01
  - name: 'Government of South Australia, Lighting'
    url: https://www.sa.gov.au/topics/energy-and-environment/using-saving-energy/lighting
    date: 2024-04-03
  - name: 'Virginia Tech, Estimating Appliance and Home Electronic Energy Use'
    url: https://pubs.ext.vt.edu/2901/2901-9014/2901-9014.html
    date: 2020-01-01
  - name: 'LG, data of an inverter air conditioner with 12,000 BTU for 220 V'
    url: https://www.lg.com/eg_en/split-air-conditioners/lg-S4-W12JA3AA
    date: 2026-12-25
  - name: 'DAB, data sheet of a water pump with 1 hp'
    url: https://cdn.shopify.com/s/files/1/2623/1694/files/DAB-K30-70M_Spec_Sheet.pdf
    date: 2020-07-13
  - name: 'Ariston, data sheet of water heaters with 50 to 100 liters (in Italian)'
    url: https://negozio.radionovelli.it/files/site_catalog_art/408496/epsdoc/mmo_92294713_1622097948_7898_31023.pdf
    date: 2018-10-18
  - name: 'Government of South Australia, Saving energy in the kitchen'
    url: https://www.sa.gov.au/topics/energy-and-environment/using-saving-energy/using-and-buying-appliances/fridges%2C-freezers-and-kitchen
    date: 2024-05-16
  - name: 'Centre for Sustainable Energy, How much electricity am I using?'
    url: https://www.cse.org.uk/advice/how-much-electricity-am-i-using/
    date: 2026-07-01
  - name: 'World Bank, Distributed Power Generation for Lebanon'
    url: https://documents1.worldbank.org/curated/en/353531589865018948/pdf/Distributed-Power-Generation-for-Lebanon-Market-Assessment-and-Policy-Pathways.pdf
    date: 2020-05-01
  - name: 'Safir Al-Chamal, the generator tariff of the Ministry of Energy for October 2026 (in Arabic)'
    url: https://www.safiralchamal.com/2026/10/30/736952/
    date: 2026-10-30
  - name: 'Zenodo, Survey on household electricity demand patterns in Lebanon (data, our own count)'
    url: https://doi.org/10.5281/zenodo.16906657
    date: 2025-08-19
  - name: 'DAB, data sheet of a water pump with half a horsepower'
    url: https://cdn.shopify.com/s/files/1/2623/1694/files/DAB-K20-41M_Spec_Sheet.pdf
    date: 2020-07-13
---

## From watts to amperes

Amperes, or amps, say how much current flows at this moment. At 220 volts, the voltage of homes in Lebanon [1], one ampere carries 220 watts. So divide the watts on the plate of an appliance by 220. A generator subscription of 5 A gives 1,100 W, one of 10 A gives 2,200 W and one of 15 A gives 3,300 W.

{{amperes}}

| Appliance | Watts | Amperes |
|---|---:|---:|
| Refrigerator while it runs | 150 | 0.7 |
| Television | 120 | 0.5 |
| Five LED lamps [2] | 50 | 0.2 |
| Internet box | 10 | 0.05 |
| Washing machine with cold water [3] | 500 | 2 |
| Vacuum cleaner | 900 | 4 |
| Microwave | 1,000 | 4.5 |
| Air conditioner, 12,000 BTU [4] | 1,100 | 5.5 |
| Water pump, 1 hp [5] | 1,100 | 5.5 |
| Iron | 1,500 | 7 |
| Water heater [6] | 1,500 | 7 |
| Hair dryer | 2,000 | 9 |
| Oven | 2,100 | 9.5 |
| Washing machine while it heats | 2,100 | 9.5 |
| Kettle [7] | 2,200 | 10 |

: Usual values. Where no source stands beside them, they come from a British energy charity [8]. Yours stand on the plate of each appliance. Motors take a little more than watts ÷ 220, and this air conditioner up to 7 A in great heat.

The first four lines are what is always on: 330 W, which is 1.5 A.

## What runs together

| Subscription | Always on, plus | Too much |
|---|---|---|
| 5 A | A washing machine with cold water, or a fan and a computer | Iron, oven, kettle, water heater, a pump of 1 hp, usually the air conditioner too |
| 10 A | One of these: air conditioner, pump, iron, water heater | Two of them at once, or an oven for an hour |
| 15 A | Two of these, or an oven | Iron and water heater together, or oven and air conditioner |

In a World Bank study of 2020, generator owners said that about 60% of their customers have 5 A, 25% 10 A and 15% 15 A [9]. With a meter, the step from 5 to 10 A adds 300,000 LBP a month to the fixed part of the official tariff, about 3.30 dollars [10]. The kWh cost the same. What it costs today, from the state and from the generator: [electricity price and bill](/guides/electricity-bill-lebanon/).

## Why the breaker trips although the sum fits

At the start a motor draws five to seven times its normal current [1]. For a refrigerator that is little. A pump of 5.5 A reaches 28 to 38 A for a moment, and a common breaker of 5 A trips at once somewhere between 25 and 50 A [1].

A small excess is different. A breaker holds it for a while, and the larger the excess, the sooner it trips. That is why a kettle often works on 10 A: three minutes at 11.5 A pass. An hour of baking at 11 A may not, least of all in summer, when the breaker itself is hot [1].

A larger breaker is never the answer, because the cable behind it stays the same. More about this in [why the breaker keeps tripping](/guides/breaker-keeps-tripping/).

## How to make 5 amperes go further

In twelve hours 5 A can deliver 5 × 220 × 12 ÷ 1,000 = 13.2 kWh. Homes in a Lebanese survey took about 5 kWh a day from the generator, the middle value of 165 homes [11]. So the electricity is there. Only too much of it is wanted at one moment.

- **One after the other.** The wash with cold water, the vacuum cleaner, a small pump: never two of them at once.
- **Heat with state power.** The water heater, the iron and the wash at 60 °C can wait for it. An electrician can put the water heater on a circuit that only state power feeds.
- **Fill the tank with state power.** A pump of 1 hp is too much for 5 A. A small one of half a horsepower takes about 3 A [12] and can also run on the generator when no other large appliance is on. An electrician can make its start gentler.
- **LED lamps.** Five old bulbs of 60 W take 300 W, five LED lamps about 50 W [2].
- **Hold back the air conditioner.** Some inverter models have a setting for less power. At half power 12,000 BTU take about 3 A, and that fits 5 A.
- **A battery with a hybrid inverter.** It charges when little is running and adds what is missing when much is. It must be set to draw no more than the subscription gives: [how a hybrid inverter works](/guides/hybrid-inverter/).

## An example for a shop

Three refrigerators with glass doors of 350 W each, a freezer of 150 W, ten LED lamps of 10 W, internet and cash register with 50 W: together 1,350 W, about 6 A. On a hot day all these motors run at the same time. The air conditioner adds 5.5 A, as in the table above. That makes 11.5 A, so the shop needs 15 A. A large coffee machine of 3,000 W takes about 13.5 A by itself.

## When three-phase is the answer

Three-phase power comes on three live wires. It is made for large motors: deep wells, lifts, workshop machines, usually from about 3 hp. It also helps where one line is no longer enough. Then the load is spread over three. A subscription of 10 A on three phases gives 6,600 W in all, but each single-phase appliance still has only the 10 A of its own line. Who needs it and what the subscription costs is in the guide [Three-phase electricity](/guides/three-phase-electricity-lebanon/). More in the guide to [pumps, workshops and solar](/guides/water-pump-three-phase-solar/).

## Measure instead of guessing

Many breaker boxes have a small display with red digits: the volts and, below them, the amperes in use. Switch on what usually runs in the evening and read the amperes. That is better than any table.
