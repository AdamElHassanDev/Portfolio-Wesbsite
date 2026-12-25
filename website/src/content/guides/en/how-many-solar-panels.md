---
service: solar
title: 'How many solar panels for 5, 10 or 15 amperes in Lebanon?'
description: 'A flat with 5 A needs about 4 panels of 600 W, a house with 10 A about 8, a large house with 15 A 12 to 14. With a calculator, and the sum step by step.'
heading: 'How many solar panels, which inverter and which battery for 5, 10 or 15 amperes?'
answer: 'In Lebanon, a flat with a generator subscription of 5 amperes needs about 4 panels of 600 W, a 3.6 kW inverter and a 5 kWh lithium battery. A house with 10 amperes needs 8 panels, 5 kW and 10 kWh. A large house with 15 amperes needs 12 to 14 panels, 10 kW and 20 kWh. A small shop with three glass-door refrigerators needs 10 to 12 panels, 5 kW and 10 kWh.'
figures:
  calculator:
    component: Sizer
sources:
  - name: 'National Laboratory of the Rockies (formerly NREL), PVWatts with the satellite data of the NSRDB'
    url: https://pvwatts.nlr.gov/
    date: 2026-12-25
  - name: 'Voltronic Power, manual of a hybrid inverter series with 3 and 5 kVA'
    url: https://voltronicpower.com/content/download/Manual/AxpertVMII-PF1_manual.pdf
    date: 2026-12-25
  - name: 'Deye, manual of a hybrid inverter series with 3 to 6 kW'
    url: https://www.deyeinverter.com/deyeinverter/2026/04/28/BManualSUN-3-6K-SG04LP1-EU-SM220260427en.pdf
    date: 2026-04-27
  - name: 'Zenodo, Survey on household electricity demand patterns in Lebanon (data, our own count)'
    url: https://doi.org/10.5281/zenodo.16906657
    date: 2025-08-19
---

## For your own home

The amperes of a subscription say how much may run at one moment. Panels and battery are chosen by the energy of a whole day and a whole night, in kilowatt-hours (kWh). So two homes with the same subscription can need different systems. In these examples the house has one air conditioner and the large house three. Without its air conditioner, the house with 10 A needs 6 to 8 panels. With an electric water heater as well as the air conditioner it needs 10 to 12.

{{calculator}}

## The same with a pencil

The example is the house with 10 A in Tripoli, North Lebanon. It has a refrigerator, a freezer, a washing machine, a water pump and one air conditioner of 12,000 BTU.

1. **Add up a winter day.** Light, television, internet and small things take 3.5 kWh, refrigerator and freezer 3, one wash 0.8, the pump 1, four hours of heating with the air conditioner 2.4, and the inverter itself 1. Together that is 11.7 kWh.
2. **Add the losses.** About 7.3 of these kWh are used without sun and go through the battery. On the way in and out 0.8 kWh are lost, about a tenth: the battery itself loses about 7%, the inverter the rest. That makes 12.5 kWh.
3. **Divide by the sun.** On a day in December or January, 1 kW of panels gives about 2.5 kWh in Tripoli [1]. 12.5 ÷ 2.5 = 5 kW.
4. **Divide by the panel.** A common one today has 600 W. 5 ÷ 0.6 = 8.3, so 8 panels.
5. **Take the hardest night for the battery.** That is a hot one: light and small things 2.5 kWh, refrigerator and freezer 1.8, the inverter 0.6, six hours of air conditioning 3.6, together 8.5 kWh. Of a lithium battery 90% can be used, and a little is lost on the way out. 8.5 ÷ 0.9 ÷ 0.95 = 9.9, so 10 kWh.
6. **For the inverter, add what runs at once.** Small things 0.6 kW, refrigerator and freezer 0.3, air conditioner 1.1, washing machine 2, pump 1.1, together 5.1 kW. An inverter of 5 kW is enough if the pump waits until the washing machine has heated its water.

These are rules of thumb. Your bills know better: add the kWh of January from state power and generator, divide by 31, add 1 for the inverter, and use the result in place of step 1.

When the pump starts, it draws 28 to 38 A for a moment. A [hybrid inverter](/guides/hybrid-inverter/) of 5 kW gives 23 A, and many models about twice as much for five to ten seconds [2][3]. That is enough if little else is running at that moment.

Real homes are not far from this. In a survey of 2025, the middle one of 581 homes with solar had 7 panels, and the middle lithium battery held about 12 kWh [4].

## What it does not carry

- **An electric water heater.** To make 80 liters warmer by 45 °C takes 80 × 45 × 1.163 ÷ 1,000 = 4.2 kWh, and the tank loses a little more. That is why the house then needs 10 to 12 panels. Let it heat at noon and not at night.
- **An oven at any hour.** It takes 2 to 2.5 kW at once. Bake by day, and not while the washing machine heats.
- **Air conditioning all night in every room.** One unit takes about 0.6 kWh in an hour, so 4.8 kWh in eight hours. That alone empties a 5 kWh battery. More in the guide [Air conditioner on solar](/guides/air-conditioner-on-solar/).
- **Electric heaters.** One of them uses as much as three air conditioners that heat.

## The dark weeks

Counted with the same sun data [1], this house does not have enough sun on about 60 days of a typical year, most of them from November to March. If state power comes for four hours a day and charges the battery too, about 20 are left.

A larger battery hardly helps then, because nothing is left over to fill it. What helps is a [small generator subscription](/guides/solar-or-generator/). In the mountains there is snow as well: [sun, snow, wind and salt](/guides/sun-snow-salt-north-lebanon/).

## Space on the roof

A panel of 600 W measures about 2.38 × 1.13 m, that is 2.7 m². Eight of them take 22 m² on one raised frame. In rows on a flat roof it is about twice as much, so that no row stands in the shade of the next one in December. Count only the places that have sun from nine to three o’clock. Water tanks, the stairwell and the neighbor’s house cast long shadows in winter.

The rules for roofs are not settled yet. Where they stand is in the guide to [solar rules](/guides/solar-roof-rules-lebanon/).

## Before you buy

The result is a first estimate. At the house somebody has to look at the shade, the roof, the largest motor, the breaker box and the place for the [battery](/guides/lithium-or-lead-acid/). Keep the bills of January and August ready. What belongs in a quote is in the guide to [choosing an installer](/guides/choose-solar-installer/).
