---
service: solar
title: 'Hybrid inverter in Lebanon: sun, state power, generator'
description: 'Sun first, then battery, state power, generator last. How a hybrid inverter changes over, why lights flicker, and which setting lowers the generator bill.'
heading: 'What does a hybrid inverter do when state power, generator and sun take turns?'
answer: 'A hybrid inverter chooses at every moment who feeds your house. With the setting that saves most, the sun comes first, then the battery, then state power, and the generator last. A change takes about 10 to 20 thousandths of a second, so most devices keep running. Some inverters leave the factory with state power and generator first. Have this setting checked, because your generator bill depends on it.'
figures:
  day:
    component: Day
    alt: 'One day in four rows, from the top sun, battery, state power and generator. A thick line lies on the one that feeds the house: from morning to afternoon the sun, which also fills the battery, then the battery until late at night, then for a short time state power, and then the generator until the sun is back.'
    caption: 'An example of one day with the sun first and the generator last. The thick line lies on the source that feeds the house.'
    words:
      sun: 'Sun'
      battery: 'Battery'
      state: 'State power'
      generator: 'Generator'
      feeds: 'Feeds the house'
sources:
  - name: 'Voltronic Power, manual of a hybrid inverter series with 3 and 5 kVA'
    url: https://voltronicpower.com/content/download/Manual/AxpertVMII-PF1_manual.pdf
    date: 2026-12-25
  - name: 'Deye, manual of a hybrid inverter series with 3 to 6 kW'
    url: https://www.deyeinverter.com/deyeinverter/2026/04/28/BManualSUN-3-6K-SG04LP1-EU-SM220260427en.pdf
    date: 2026-04-27
  - name: 'Victron Energy, manual of an inverter with charger, chapter on configuration'
    url: https://www.victronenergy.com/media/pg/MultiPlus-II_230V/en/configuration.html
    date: 2026-12-25
  - name: 'Deye, data sheet of a three-phase series with 5 to 12 kW'
    url: https://www.deyeinverter.com/deyeinverter/2026/09/15/BDatasheetSUN-5-12K-SG04LP3-EU-AM2-LV20260911en.pdf
    date: 2026-09-11
---

## One device for four sources

Panels and batteries give direct current. Your devices need alternating current at 220 volts. A hybrid inverter converts one into the other, charges the battery, and also connects state power and the generator. An on-grid inverter is different: it needs state power and switches off in a power cut, even at noon.

## Who comes first

{{day}}

| Setting | Who feeds the house | What it means |
|---|---|---|
| Utility first | State power or generator whenever one is there. Sun and battery only in a power cut | The battery stays full, the generator bill stays high |
| Solar first | The sun by day. After dark state power or generator, if one is there | The battery is kept for power cuts |
| SBU (solar, battery, utility) | The sun, then the battery. State power or generator only when the battery is down to a level you set | The lowest generator bill |

: The names on the screen of one model, where “utility first” is the factory setting [1]. Other makes use other words, and some let you choose hour by hour [2].

If the generator bill has hardly fallen despite your panels, look at this setting first.

## What you see and hear at a change

You hear the click of a relay, a switch inside the inverter. The change takes about 10 to 20 thousandths of a second [1]. A lamp may blink once, and most devices notice nothing. Because the inverter feeds the house from the sun and the battery, the wires stay live in a power cut too: never touch an open lamp or socket, even when “the power is out”. If a computer restarts every time, ask for the input range for computers. It changes over faster [1].

When state power returns, the inverter first watches it, in one manual for 60 seconds, and only then connects [2]. Some models beep when the power from outside fails. That sound can be switched off. If a number and a red light appear as well, see [what the inverter’s error codes mean](/guides/inverter-not-working/).

## Why the lights sometimes flicker

| What you see | Likely cause | What to do |
|---|---|---|
| One short blink | The change from one source to the next | Nothing |
| Flickering again and again while the generator runs | Its power is unstable, and the inverter keeps changing back and forth [3] | Tell the operator, have the input range checked |
| Light dims briefly when a pump or an air conditioner starts | An ordinary motor draws several times its normal current when it starts | Nothing, if it is weak and short |
| Lamps suddenly far too bright, or some bright and others dim | The neutral wire may be loose | Switch off all breakers and call an electrician at once |

## Why some generators do not fit

An inverter accepts outside power only within limits. One model takes 170 to 280 volts in the range for computers, 90 to 280 volts in the range for simple appliances, and 40 to 65 Hz [1]. Another manual shows 185 to 265 volts and 48 to 51.5 Hz for the grid input [2]. The frequency (Hz) follows the engine’s speed. So a generator that runs a little too fast suits one inverter and is refused by the other. Then the house stays on the battery while the generator runs.

The other reason is the battery. The first of these models charges it from outside with up to 30 A, unless somebody sets less [1]. A 48 V battery charges at about 54 V, so that is 30 × 54, about 1,600 W. A subscription of 5 A gives only 1,100 W, so its breaker trips. With 10 A for the battery it is about 540 W, and half the subscription remains for the house. See [why the breaker keeps tripping](/guides/breaker-keeps-tripping/).

## How to set “sun first”

1. Do it with the installer, and first photograph every page of the settings.
2. Choose SBU, or the setting in your menu that puts state power and generator last.
3. Set the level at which outside power takes over, for example 30% with a lithium battery and 50% with a lead-acid one. In winter a little more is wise, so that something is left for a power cut.
4. Charge from outside only as strongly as your subscription allows, or only from the sun.
5. Compare the generator meter in the week before and the week after.

Leave the battery type and the voltages in the same menu alone. A wrong charging voltage can ruin the battery.

Some inverters have a separate input for the generator [2]. Others have one for both. They cannot tell cheap state power from the expensive generator, and what you set applies to both.

## Can it start a generator by itself?

Some models can, if the generator is your own and can be started by a signal from outside. You set a battery level, for example 30%. When the battery has fallen that far, the inverter gives the signal, and the generator starts and charges the battery [2]. Before you buy, ask for two things that have to fit together: a start contact on the inverter (“dry contact”) and the input for it on the generator.

With a subscription this does not work, because the operator decides when the generator runs.

## What it can carry

The rated power is what it delivers for hours: 5 kW are about 23 A at 220 V. When a motor starts, the inverter gives more for a moment, many models about twice as much for five to ten seconds [1][2]. After that it switches off. In great heat it delivers less, in one model from 45 °C [4]. What inverters from 3 to 12 kW cost is in the guide [Inverter price in Lebanon](/guides/inverter-price-lebanon/).

Most homes have one phase. With three phases, look at each one: in the same model a single phase carries at most half the rated power [4], so 6 kW with a 12 kW inverter. A single-phase inverter does not run a three-phase pump. See [pumps and solar power](/guides/water-pump-three-phase-solar/).

## Without a battery

Some models also work without one [1]. Then the sun lowers the bill by day, together with state power or generator. If neither is there, every cloud and every starting motor can switch the house off, and at night it is dark. For power cuts you need a battery. [How many panels and which battery](/guides/how-many-solar-panels/) shows the size.
