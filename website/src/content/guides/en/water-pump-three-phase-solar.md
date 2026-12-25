---
service: electrical
title: 'Solar water pump in Lebanon: wells and three-phase'
description: 'A three-phase pump runs on panels without a battery: a drive starts it gently, a tank keeps the water. What decides the size, and what a workshop needs.'
heading: 'Can a water pump or a workshop with three-phase power run on solar?'
answer: 'Yes. A three-phase pump can even run without a battery: the panels feed a drive, the drive starts the motor gently and follows the sun, and a tank keeps the water for the night. How large the system has to be depends on a study of the well, the water you need each day and the height. A workshop needs a three-phase hybrid inverter that can carry the start of its largest motor.'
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
  - name: 'Franklin Electric, manual for submersible motors'
    url: https://dwee.nebraska.gov/sites/default/files/water/2026_60Hz_AIM_Manual_Submersible_Systems.pdf
    date: 2026-06-26
  - name: 'Schneider Electric, Electrical installation guide 2016 (figure N63)'
    url: https://download.se.com/doc/Electrical_Installation_Guide_2016/Electrical%20Installation%20Guide%202016.pdf
    date: 2016-01-01
  - name: 'INVT, manual of a series of drives for solar pumps'
    url: https://www.invt.com/uploads/file1/20200413/Goodrive100-PV%20Series%20Solar%20Pumping%20Inverters_V1.6.pdf
    date: 2019-07-03
  - name: 'Ministry of Energy and Water, application for a well deeper than 150 m (in Arabic)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99856-20161212051422.pdf
    date: 2016-12-12
  - name: 'Ministry of Energy and Water, notification of a well (in Arabic)'
    url: https://energyandwater.gov.lb/mediafiles/articles/doc-99853-20161212050150.pdf
    date: 2016-12-12
  - name: 'Deye, data sheet of a series of three-phase inverters'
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

A battery for a deep well has to be large, and it wears out. The United Nations guide to solar pumping in Lebanon therefore advises a tank or a pond that lasts for a few days [1]. The pump works while the sun shines, and the water runs down to where you need it, at night too.

At the water station of Qobayat in Akkar, solar panels help to pump the water for more than 20 towns into the tank [2].

## What the drive does

Panels deliver direct current. The drive turns it into three-phase power and lets the motor run faster or slower with the sun. It also makes the start gentle. A submersible motor that is switched on directly takes several times its normal current for a moment [3].

| How the motor starts | Current at the start |
|---|---|
| Directly | The highest, many times the normal current |
| Star-delta starter | Much lower |
| Soft starter | Lower, depending on how it is set |
| Drive | The lowest, little more than while it runs |

: From a manufacturer’s handbook [4].

For a 380 V motor the panels have to deliver several hundred volts [5]. This voltage can kill, and it is there as soon as light falls on the panels, even if everything is switched off. Installing and repairing such a system is work for professionals only.

## What decides the size

No number fits every well. We study every case and then tell you which panels and which drive it takes. This is what decides:

1. **The water.** How much you need each day in the driest months.
2. **The height.** From the water level in the well while the pump runs up to the inlet of the tank. The friction in the pipe comes on top.
3. **The pump.** A small or worn one needs more electricity for the same water.
4. **The sun.** In weak light the pump turns, but no water reaches the top. In December and January the panels lift much less than in summer.

## The well decides first

The well must give enough water for most of the day. Have it tested before you buy panels. If you pump more than flows in, the well runs dry [1], and without water the pump is soon destroyed: the water cools the motor and lubricates the pump. A sensor in the well stops it in time, and a second one stops it when the tank is full. Good solar drives have connections for both [5].

A new well needs papers from the Ministry of Energy and Water: a permit if it is expected to go deeper than 150 m [6], otherwise a notification [7]. The rules for panels are not settled yet, see the guide to [solar rules](/guides/solar-roof-rules-lebanon/).

## The long cable

A thin cable takes power away from the motor. The longer the way to the pump, the thicker the cable has to be. If the motor is more than 50 m away, the drive also needs a filter at its output, or the insulation of the motor can suffer [5].

## A workshop with machines

A workshop has to work under clouds too. It needs a three-phase [hybrid inverter](/guides/hybrid-inverter/) with a battery, which also takes state power and the generator.

- **The largest start counts.** An inverter gives more than its rated power only for a few seconds [8]. A large motor that is switched on directly can ask for more than that, and the inverter switches off. With a drive the motor can run, and also with a soft starter that is set low enough.
- **Each phase counts by itself.** One phase carries only a part of the rated power [8]. Lamps, sockets and small machines have to be spread over all three. More about this is in the guide [Three-phase electricity](/guides/three-phase-electricity-lebanon/).
- **The hour counts.** If the large machines run around noon and one after the other, the battery can be smaller.

A small machine may not need a three-phase line at all: if its plate says 220/380 V, some small drives make the three phases out of one [5].

## When it does not work

- The well gives too little water, or nobody knows how much.
- The pump has to run at night, and there is no room for a tank.
- There is too much water to lift from too deep, and too little room for panels.
- A mountain or trees shade the panels for much of the day.

In dark weeks many pump drives can also run on the generator, through a switch that never lets both in at once [5].

## What to send us

On WhatsApp, as far as you have it:

- For a pump: a photo of its plate, the depth of the well and what it gives, the water you need each day, and where the tank stands or could stand.
- For a workshop: a list of the machines with a photo of each plate, and what runs at the same time.
- For both: photos of the place for the panels and of the closed breaker board, and the bills of the state and of the generator.
