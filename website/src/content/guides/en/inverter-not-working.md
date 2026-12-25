---
service: solar
title: 'Solar inverter error codes and repair in Lebanon'
description: 'Code 09 is a failed part on one make and a short circuit on another. What you may check yourself, what never to touch, and when the inverter needs repair.'
heading: 'My inverter shows an error code or switches off: what can I check, and when does it need repair?'
answer: 'Photograph the display: its number names the cause. Switch off the large devices: often the battery is empty or too much is running. Never open the inverter or touch the cables of battery and panels. They carry dangerous direct current even when everything is off. If the fault comes back after one restart although the battery is charged, it is a case for repair. Then send an electrician photos of display and label.'
figures:
  wall:
    photo: corner
    caption: 'A photo like this shows an electrician a lot: the breakers on the left, the inverter with its display in the middle, the battery with its lights on the right.'
sources:
  - name: 'Lebanese Civil Defense, emergency number'
    url: https://www.civildefense.gov.lb/
    date: 2026-12-25
  - name: 'HSE, the British authority for safety at work, Using electric storage batteries safely'
    url: https://www.hse.gov.uk/pubns/indg139.pdf
    date: 2011-07-01
  - name: 'Voltronic Power, manual of a hybrid inverter series with 3 and 5 kVA'
    url: https://voltronicpower.com/content/download/Manual/AxpertVMII-PF1_manual.pdf
    date: 2026-12-25
  - name: 'Growatt, manual of the inverters SPF 3500 ES and SPF 5000 ES'
    url: https://en.growatt.com/upload/file/SPF_3500-5000_ES_User_Manual_EN_202109.pdf
    date: 2021-09-07
  - name: 'Felicity Solar, user guide of the inverter IVEM6048-II'
    url: https://doc.felicitysolar.com/manual/Inverter/IVEM6048-II/IVEM6048-II%20User%20Guide%20-EN.pdf
    date: 2025-08-12
  - name: 'Deye, manual of a hybrid inverter series with 3 to 6 kW'
    url: https://www.deyeinverter.com/deyeinverter/2026/04/28/BManualSUN-3-6K-SG04LP1-EU-SM220260427en.pdf
    date: 2026-04-27
  - name: 'Deye, manual of a three-phase hybrid inverter series with 5 to 12 kW'
    url: https://www.deyeinverter.com/deyeinverter/2022/04/12/manual-sun-(5-12)k-sg04lp3-au-deye-1.pdf
    date: 2022-03-16
  - name: 'Voltronic Power, what the company says about itself'
    url: https://voltronicpower.com/
    date: 2026-12-25
  - name: 'pv magazine, survey of the Bern University of Applied Sciences on failures of home inverters'
    url: https://www.pv-magazine.com/2023/02/08/survey-shows-34-3-failure-rate-for-residential-inverters-over-15-years/
    date: 2023-02-08
---

## First, in this order

1. **Smell, smoke, water.** If it smells burnt or the inverter is wet, touch nothing and call an electrician. If anything smokes or burns, or the battery swells or smells, take everybody outside and call Civil Defense on 125 [1].
2. **Light.** Use the lamp of your phone, never a candle. Lead-acid batteries can give off hydrogen, and one flame is enough for an explosion [2].
3. **Display.** Photograph it with its number. Does the red light flash, or is it steady? Film the beeping for ten seconds.
4. **Large devices.** Switch off the air conditioner, water heater, oven, kettle and pump.
5. **One restart.** If nothing smells burnt and nothing is wet, switch the inverter off and on once with its own button. If the fault comes back, leave it off. With an empty battery a restart does not help: leave the inverter on, so that sun, state power or the generator can charge it.

If the installer has shown you a bypass, a switch that feeds the house without the inverter, use it until the repair.

## What you never touch

Switching the inverter off does not make it safe: all four makers named below say so [3][4][5][6]. The battery stays live, and in daylight the panels deliver a voltage that can kill [6].

- Do not open the case, not even to clean it or to look for a fuse. Push nothing into the fan.
- Do not touch any cable at the inverter, the battery or the panels.
- Leave the breakers of battery and panels as they are.

## What the number means

On Voltronic, Growatt and Felicity a flashing red light is a warning: the inverter still works. A steady one is a fault [3][4][5]. A Deye shows an F with two digits in the middle of its screen [6].

| Warning, the light flashes | Voltronic family, Growatt SPF | Felicity IVEM | Beeps a second |
|---|---|---|---|
| Battery low | 04 | 03 | 1 |
| Overload | 07 | 02 | 2 |
| Fan locked | 01 | 01 | 3 |

: One beep a second can also stand for other warnings: the number decides [3][4][5].

| Fault, the light is steady | Voltronic family, Growatt SPF | Felicity IVEM | Deye |
|---|---|---|---|
| Battery low | 04 | none | F56 |
| Overload | 07 | 10 | F18, F34 |
| Too hot | 02 | 18 to 21 | F64 |
| Fan locked | 01 | 17 | none |
| Output short circuit | 05 | 09 | none |
| Bus voltage too high | 08 | 01 | F55 |
| Bus soft start failed | 09 | 03 | F07 |

: From the manuals [3][4][5][6]. F07 and F55 are from a three-phase Deye [7]. Other series and other makes can count differently.

Read only the column of your own make: code 09 is a failed part on a Voltronic, but a short circuit on a Felicity. Voltronic has no brand of its own [8]: its Axpert inverters are sold under many names. Yours belongs to this family if its manual lists 01 for the fan and 07 for overload.

## What to do about it

- **Battery low, overload.** Keep only light and internet on. The guide [Why the breaker keeps tripping](/guides/breaker-keeps-tripping/) tells when the power comes back by itself.
- **Too hot, fan locked.** Leave the inverter off for ten minutes [6] and clear away what stands close to it: the makers want 20 to 50 cm free at the sides and 50 cm above and below [3][6]. A dusty fan or one that stands still is a job for the electrician.
- **Output short circuit.** A device or a cable in the house is probably faulty. Push down all breakers in the breaker box of the house, leave the inverter off and call an electrician. On a Voltronic, 05 can also mean heat inside [3].
- **Bus voltage too high, bus soft start failed.** The bus is the high direct voltage that the inverter builds up inside. A surge from outside [5], a battery or panels that deliver too much [7] or a failed part [3] can drive it too high. If it cannot be built up, the manuals name failed parts inside [3][4][5]. If one restart does not help, call an electrician.
- **F35, F42, F47 or F48 on a Deye.** Usually the inverter is not the cause. F35 means no power from outside, normal in a power cut. The others mean a wrong voltage or frequency from outside [6], for example from a [generator that does not fit](/guides/hybrid-inverter/).
- **Dark display.** Press one of its buttons first: sometimes only the light of the screen is off. If it stays dark, the battery is completely empty or a fuse inside has blown [3]. Call an electrician.

## Whom to call, and with which photos

First the installer, who knows the wiring. If nobody answers, an electrician who repairs inverters. Send:

1. The display with its number, and the film if it beeps.
2. The label on the case, with the model and the serial number.
3. The whole wall, so that one can see which breaker is down.
4. One sentence: since when, what was running, and whether there was a thunderstorm or the power had just come back.

{{wall}}

## Repair or replace

- **Warranty first.** Look for the invoice and ask the seller before anybody opens the case. Deye does not cover damage from attempts to repair [6].
- **Repair.** A fan or the fuse inside can be replaced [3]. For anything else, ask for the price, whether parts for this model can be had, and what warranty the repair has.
- **Replace.** A rule of thumb: if the repair costs more than half of a [new inverter](/guides/inverter-price-lebanon/), buy the new one.
- **Age.** In a Swiss survey of other makes, about a third of the home inverters had a first failure within 15 years, outdoors sooner [9].

If the battery is low every evening, a new inverter changes little. Then the [battery](/guides/lithium-or-lead-acid/) is probably worn out or too small, or a setting is wrong. If the faults follow thunderstorms, read about [surge protection](/guides/earthing-voltage-protection/).

We also repair inverters and [solar systems](/solar/) that somebody else installed.
