---
service: electrical
title: 'Solar water pump in Lebanon: three-phase pumps, workshops'
description: 'A three-phase pump runs on panels without a battery: a drive starts it gently, a tank keeps the water. With an example, and what a workshop needs.'
heading: 'Can a water pump or a workshop with three-phase power run on solar?'
answer: 'Yes. A three-phase pump can even run without a battery: the panels feed a drive, the drive starts the motor gently and follows the sun, and a tank keeps the water for the night. How many panels it takes depends on the water you need each day and on the height. A workshop needs a three-phase hybrid inverter that can carry the start of its largest motor.'
figures:
  pump:
    component: Pump
    alt: 'Section through a hill. On the ground stand solar panels, beside them the drive. A cable leads from it into a deep well to a submersible pump, which hangs far below the water level, with a level sensor above it. A pipe runs from the pump up the hill and enters a tank from the top. The tank stands higher than the house, so the water runs down to the house by itself.'
    caption: 'By day the sun lifts the water into the tank. From there it reaches house and garden by itself, without electricity and without a battery.'
    words:
      panels: 'Panels'
      drive: 'Drive'
      sensor: 'Level sensor'
      pump: 'Submersible|pump'
      tank: 'Tank'
      use: 'Runs down|by itself,|also at night'
sources:
  - name: 'UNDP, Solar-Powered Pumping in Lebanon'
    url: https://susana.org/_resources/documents/default/3-4149-7-1617094622.pdf
    date: 2015-05-19
  - name: 'United Nations in Lebanon, solar power for the water station of Qobayat in Akkar'
    url: https://lebanon.un.org/sites/default/files/2023-02/English_UNHCR%20Press%20Release15%20February.pdf
    date: 2023-02-15
  - name: 'Daud and Mahmoud, Solar powered induction motor-driven water pump operating on a desert well, Renewable Energy 30'
    url: https://staff-old.najah.edu/sites/default/files/Solar_Powered_Induction_Motor-Driven_Water_Pump_Operating_On_A_Desert_Well,_Simulation_And_Field_Tests.pdf
    date: 2004-11-23
  - name: 'Franklin Electric, manual for submersible motors'
    url: https://dwee.nebraska.gov/sites/default/files/water/2026_60Hz_AIM_Manual_Submersible_Systems.pdf
    date: 2026-06-26
  - name: 'Schneider Electric, Electrical installation guide 2016 (figure N63)'
    url: https://download.se.com/doc/Electrical_Installation_Guide_2016/Electrical%20Installation%20Guide%202016.pdf
    date: 2016-01-01
  - name: 'INVT, manual of a series of drives for solar pumps'
    url: https://www.invt.com/uploads/file1/20200413/Goodrive100-PV%20Series%20Solar%20Pumping%20Inverters_V1.6.pdf
    date: 2019-07-03
  - name: 'PVWatts, yield of solar panels, calculated for Halba'
    url: https://pvwatts.nlr.gov/
    date: 2026-12-25
  - name: 'Ministry of Energy and Water, application for a well deeper than 150 m (in Arabic)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99856-20161212051422.pdf
    date: 2016-12-12
  - name: 'Ministry of Energy and Water, notification of a well (in Arabic)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99853-20161212050150.pdf
    date: 2016-12-12
  - name: 'Deye, data sheet of a three-phase series with 5 to 12 kW'
    url: https://www.deyeinverter.com/deyeinverter/2026/09/15/BDatasheetSUN-5-12K-SG04LP3-EU-AM2-LV20260911en.pdf
    date: 2026-09-11
---

## How to recognize three-phase power

Three-phase power comes on three live wires instead of one. It is made for large motors. You can recognize it from outside:

- The plate on the motor says 3~ and 380 or 400 V.
- The breaker for it has three or four levers joined together.
- The plug is thick and round, often red, with four or five pins.

## Store water instead of electricity

{{pump}}

A battery for a deep well has to be large, and it wears out. The United Nations guide to solar pumping in Lebanon therefore advises a tank or a pond, on average for three days [1]. The pump works while the sun shines, and the water runs down to where you need it, at night too.

At the water station of Qobayat in Akkar, 195 panels help to pump the water for more than 20 towns into the tank [2]. At a well in Jordan, 2.8 kW of panels lifted 54 m³ a day by 37 m, measured over a year [3].

## What the drive does

Panels deliver direct current. The drive turns it into three-phase power and lets the motor run faster or slower with the sun. It also makes the start gentle. A submersible motor of 3.7 kW takes 9.6 A while it runs, but 60 A at the moment it is switched on directly [4].

| How the motor starts | Current at the start |
|---|---|
| Directly | 5 to 10 times |
| Star-delta starter | 2 to 3 times |
| Soft starter | 3 to 5 times |
| Drive | 1.5 times |

: Compared with the current while it runs, from a manufacturer’s handbook [5].

For a 380 V motor the panels have to deliver about 550 V [6]. This voltage can kill, and it is there as soon as light falls on the panels, even if everything is switched off. Installing and repairing such a system is work for professionals only.

## How many panels: three steps

An example near Halba, with 60 m³ (60,000 liters) of water a day in summer:

1. **Water:** 60 m³ a day.
2. **Height:** from the water level in the well while the pump runs up to the inlet of the tank. Here that is 85 + 15 m, and 10 m more for the friction in the pipe: 110 m.
3. **Power:** lifting 1 m³ by 1 m takes 2.725 Wh [3], so 60 × 110 × 2.725 Wh, about 18 kWh. Pump, motor and drive lose about half, small or worn ones more. That makes 36 kWh of electricity. From May to September 1 kW of panels delivers about 5.1 kWh a day there [7], and 36 ÷ 5.1 = 7 kW.

In weak light the pump turns, but no water reaches the top. We therefore also calculated the example hour by hour for a typical year. It takes 8 kW, or 14 panels of 580 W. In December and January they lift less than half as much, 26 to 28 m³ a day.

## The well decides first

In the example the motor has 5.5 kW, and the well must give 10 m³ an hour for most of the day. Have it tested before you buy panels. If you pump more than flows in, the well runs dry [1], and without water the pump is soon destroyed: the water cools the motor and lubricates the pump. A sensor in the well stops it in time, and a second one stops it when the tank is full. Good solar drives have connections for both [6].

A new well needs papers from the Ministry of Energy and Water: a permit if it is expected to go deeper than 150 m [8], otherwise a notification [9]. The rules for panels are not settled yet, see the guide to [solar rules](/guides/solar-roof-rules-lebanon/).

## The long cable

A thin cable takes power away from the motor. Over 150 m and at the 14 A of the example, a cable of 4 mm² loses 17 V, one of 6 mm² 11.5 V. If the motor is more than 50 m away, the drive also needs a filter at its output, or the insulation of the motor can suffer [6].

## A workshop with machines

A workshop has to work under clouds too. It needs a three-phase [hybrid inverter](/guides/hybrid-inverter/) with a battery, which also takes state power and the generator.

- **The largest start counts.** A common 12 kW inverter gives 24 kW for ten seconds [10]. A 3.7 kW motor that is switched on directly asks for almost 40 kVA for a moment. That is too much, and the inverter switches off. With a drive the motor can run, and also with a soft starter that is set low enough.
- **Each phase counts by itself.** One phase carries at most half of the rated power [10]. Lamps, sockets and small machines have to be spread over all three. An example, and the right subscription for each motor, is in the guide [Three-phase electricity](/guides/three-phase-electricity-lebanon/).
- **The hour counts.** If the large machines run around noon and one after the other, the battery can be smaller.

A small machine may not need a three-phase line at all: if its plate says 220/380 V, some drives up to 2.2 kW make the three phases out of one [6].

## When it does not work

- The well gives too little water, or nobody knows how much.
- The pump has to run at night, and there is no room for a tank.
- There is too much water to lift from too deep. 100 m³ a day from 300 m take more than 30 kW of panels.
- A mountain or trees shade the panels for much of the day.

In dark weeks many pump drives can also run on the generator, through a switch that never lets both in at once [6].
