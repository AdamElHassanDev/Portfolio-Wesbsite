---
service: networks
title: 'Weak Wi-Fi in a stone or concrete house in Lebanon'
description: 'A concrete floor leaves 3 % of a Wi-Fi signal or less, and an old stone wall is no better. What helps is an access point on each further floor, on a cable.'
heading: 'Why is Wi-Fi weak in a stone or concrete house, and what really helps?'
answer: 'Stone and concrete swallow radio waves. A concrete floor of 20 cm leaves 3 % of the signal or less. A stronger router changes little, because the phone has to answer through the same walls. What helps is a small Wi-Fi transmitter (access point) on each of the other floors, with its own cable to the router. A repeater, or a mesh without cables, costs about half the speed at every step.'
figures:
  floors:
    component: Floors
    alt: 'The same stone house with three floors twice, cut open. In the first one a router stands on the ground floor. Its signal fills that floor, a little of it is left on the floor above, and nothing on the top floor. In the second one a cable leads from the router to an access point under the ceiling of each upper floor, and the signal is strong everywhere.'
    caption: 'One router serves its own floor. An access point on each of the other floors, with a cable of its own, brings the full signal there.'
    words:
      alone: 'A router alone'
      reaches: 'With a cable to each floor'
      router: 'Router'
      cable: 'Cable'
      point: 'Access point'
sources:
  - name: 'University of Southern California for Magis Networks, Propagation Losses Through Common Building Materials: 2.4 GHz vs 5 GHz'
    url: https://www.am1.us/wp-content/uploads/Documents/E10589_Propagation_Losses_2_and_5GHz.pdf
    date: 2002-08-01
  - name: 'ITU, Report ITU-R P.2346-6, Compilation of measurement data relating to building entry loss (table 26)'
    url: https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-P.2346-6-2026-PDF-E.pdf
    date: 2026-06-01
  - name: 'ITU, Recommendation ITU-R P.2040-4, Effects of building materials and structures on radio-wave propagation (table 3)'
    url: https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.2040-4-202509-I!!PDF-E.pdf
    date: 2025-09-01
  - name: 'NIST, Electromagnetic Signal Attenuation in Construction Materials (NISTIR 6055)'
    url: https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir6055.pdf
    date: 1997-10-01
  - name: 'TP-Link Omada, What Performance Can You Expect in a Mesh Network'
    url: https://support.omadanetworks.com/en/document/13323/
    date: 2026-08-21
  - name: 'Apple Platform Deployment, Wi-Fi roaming support in Apple devices'
    url: https://support.apple.com/guide/deployment/wi-fi-roaming-support-dep98f116c0f/web
    date: 2024-09-25
  - name: 'TP-Link, How to Improve Your Wi-Fi Signal and Wireless Range'
    url: https://www.tp-link.com/us/support/faq/468/
    date: 2026-04-17
  - name: 'Fluke Networks, CCA Wire: What Is Copper Clad Aluminum Cable?'
    url: https://flukenetworks.com/findit/6002212
    date: 2026-12-25
  - name: 'Prysmian, Energy consumption of telecommunication access networks'
    url: https://www.prysmian.com/staticres/energy-consumption-whitepaper/26/
    date: 2026-12-25
  - name: 'MTV Lebanon, Fiber-Optic work underway in 9 areas, to expand to 16 more by end-2026'
    url: https://www.mtv.com.lb/en/news/1748765
    date: 2026-10-16
  - name: 'Telecommunications Regulatory Authority (TRA), FAQs, Starlink Satellite Internet Services in Lebanon'
    url: https://www.tra.gov.lb/FAQs-Starlink
    date: 2026-09-23
---

## What walls and floors do to the signal

Every wall swallows one part of the radio waves and throws another part back. The values for blocks and gypsum boards [1] and for the stone wall [2] were measured. Those for concrete are calculated from a table of the ITU, the United Nations agency for telecommunications [3].

| Between router and phone | Left at 2.4 GHz | Left at 5 GHz |
|---|---|---|
| Gypsum partition, a board on each side | About 80 % | About 80 % |
| Hollow block wall, 20 cm | About 20 % | About 9 % |
| Concrete floor, 20 cm | 3 % or less | 0.3 % or less |
| Old stone wall, 40 cm, loose fill inside | Not measured | Less than 0.2 % |

: Straight through a dry wall. At an angle or through a damp wall, less is left.

Laboratory measurements in concrete gave even less, with steel inside or without [4]. Wi-Fi manages with a small remainder, so one concrete floor may still be bearable. After the second, nothing useful is left: 3 % of 3 % is less than a thousandth.

The 2.4 GHz band reaches farther, but it is slower, and the neighbors use it too. The 5 GHz band is fast in the same room and stops at the next heavy wall. That is why a new and expensive router often disappoints in an old house.

## Find the weak place in ten minutes

1. Switch off mobile data on your phone. Otherwise you may measure the wrong network.
2. Stand two meters from the router, run a speed test in the browser and write down the download speed.
3. Do the same in every room where you need the internet, with the door closed.

| What you find | Where the speed is lost | What helps |
|---|---|---|
| Fast beside the router, slow in a room | In walls and floors | An access point in or near that room |
| Slow right beside the router | In the router or on the line | The same test with a computer on a cable |
| Good in the morning, slow every evening | In the provider’s network | Only the provider can change that |

If an app shows you the signal strength, −60 dBm or better is good for a home [5]. At −70 dBm an iPhone begins to look for another access point [6].

## Where the router belongs

It usually stands where the line enters the house, often in a corner beside the breaker box. It belongs in the middle, high up and in the open [7], not in a cupboard. In a house with three floors take the middle one: then the signal has to cross only one ceiling in each direction. This needs no more than a longer cable, so do it first.

## Repeater, mesh or access point

| Device | How it gets the internet | What that costs in speed |
|---|---|---|
| Repeater | By radio from the router | About half |
| Mesh without cables | By radio, from device to device | About half at every step, two steps at most |
| Access point | By cable from the router | Nothing |

: A manufacturer’s rule of thumb for every step by radio [5].

A repeater is enough for one room and for messages. It belongs halfway between the router and that room [7]: where there is no signal, it has nothing to repeat.

Mesh only means that several devices form one network. Connected by cables they are as good as access points. Without cables they are a chain of repeaters. Here is [which of them fits which home, and what it costs in Lebanon](/guides/best-wifi-router-lebanon/).

## A cable to each floor

{{floors}}

Every access point gets its own cable from the router, not from the access point below it. The standard allows up to 100 meters, more than any house needs. Often the way exists already: the pipe of an old telephone or antenna line, the stairwell, or the outside wall, with a cable made for sun and rain. The pipes of the electrical wiring are not meant for it.

Cheap cables are often aluminum with a thin skin of copper. They do not meet the standard for network cables [8], so ask for pure copper. If walls are open for a renovation, have an empty pipe laid to every floor. What else to plan while the walls are open is in [the cost of wiring a home](/guides/electrical-wiring-cost-lebanon/).

## Guests and customers

A guest network has its own name and password. Visitors reach the internet, but not your cameras, your printer or the cash register. Most routers can do this, it only has to be switched on.

## When the power goes out

The router and the fiber box together need about 14 W [9], which is about 0.3 kWh in 24 hours. On a circuit that your [inverter](/guides/hybrid-inverter/) supplies, they simply stay on. Without an inverter, a small battery for routers helps. One with 37 Wh, sold as 10,000 mAh, lasts about two hours: 37 Wh, less a fifth for losses, divided by 14 W. Its voltage must be the one on the router’s power supply, often 12 V. A wrong one can destroy the router.

Access points can receive their electricity through the network cable (PoE). Then one battery at the router can supply all floors, as long as your provider has power too.

## When the line itself is slow

If a computer on a cable beside the router is slow as well, no access point will help. DSL loses speed with the distance from the telephone exchange, fiber does not. In October 2026 work on fiber had begun in nine areas of the country, and 16 more were planned by the end of the year [10]. Here is [how to check your address, and what fiber costs](/guides/fiber-internet-lebanon/). Starlink is no way out for a home yet: the regulator allows it only to companies and institutions [11]. Here is [who may order it, and what it costs](/guides/starlink-lebanon/).
