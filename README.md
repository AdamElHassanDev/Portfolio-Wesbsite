![A house in the hills of North Lebanon at dusk. Its lights are on, and behind it stands the name ElHassan Services as a large lit sign.](.github/readme/opening.webp)

# ElHassan Services

**[elhassanservices.com](https://elhassanservices.com/)** is the website of ElHassan Services (خدمات الحسن), a company in North Lebanon for [solar](https://elhassanservices.com/solar/), [electrical work](https://elhassanservices.com/electrical/), [internet and Wi-Fi](https://elhassanservices.com/networks/) and [software](https://elhassanservices.com/software/), in Tripoli, Akkar and across the country.

It shows one house on one full day. The day plays by itself, and scrolling winds it forward or back. **Each service writes its own name.** The village around it lives, and some things answer a touch. Try the breakers.

<table>
  <tr>
    <td width="50%"><img src=".github/readme/solar.webp" alt="A terrace from above. The shadow on its floor reads Solar."></td>
    <td width="50%"><img src=".github/readme/electrical.webp" alt="Three thick cables on the side wall of the house write the word Electrical."></td>
  </tr>
  <tr>
    <td><strong>Solar</strong><br>In the morning a long, crooked shadow lies on the terrace. As the sun climbs, the shadow turns into the word.</td>
    <td><strong>Electrical</strong><br>A tangle of cables pulls itself straight, letter by letter. Then the current comes.</td>
  </tr>
  <tr>
    <td><img src=".github/readme/networks.webp" alt="The house at night from above. Rings of signal spread from the router and write the word Networks."></td>
    <td><img src=".github/readme/software.webp" alt="An apartment building at night. Its lit windows write the word Software."></td>
  </tr>
  <tr>
    <td><strong>Networks</strong><br>The router sends rings of signal over house and garden. Where they cross the letters, they swell.</td>
    <td><strong>Software</strong><br>The windows of a building write the word, and then whatever the visitor types.</td>
  </tr>
</table>

## How it is made

- **Drawn by code.** WebGL 2 without a 3D library and without a single downloaded model. The house with every stone, the trees, the cars, the cables and the letters are calculated in the browser. Only the soft light on the walls is worked out beforehand. It comes along as two small pictures.
- **Made for slow phone lines.** Text, photos and the WhatsApp button come first, the scene follows. The limits are 400 kB for the first view on a phone, 70 kB of scripts before the first touch and 300 kB for the 3D scene. Photo scans of grass, plaster, stone, earth and wood make its surfaces finer. They come last, and only over a good line.
- **Made for every screen and everybody.** From 320 to 3840 pixels, in a light and a dark theme, with a finger, a mouse, a keyboard or a screen reader. Without scripts, without a graphics card or with movement switched off, still pictures tell the same story.
- **Answers.** [Guides](https://elhassanservices.com/guides/) to what people in Lebanon ask about solar, electricity, internet and software, with their sources.
- **Three languages.** English, Arabic from right to left, and French.
- **No cookies and no tracking.**

![Three phones side by side: the opening in English, the cables in Arabic in the dark theme, and the rings of signal in French.](.github/readme/phones.webp)

## Run it

You need Node 22.23.4 or newer and pnpm 12.

```sh
pnpm --dir website install
pnpm --dir website dev
```

| Folder                                 | What is in it                                                                      |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| [`website/`](website/README.md)        | The site. Its own page explains the structure, the rules of the code and the tools. |
| [`identity/`](identity/logo/README.md) | The logo, the icons of the four services and the typefaces.                        |

Built with [Astro](https://astro.build), TypeScript, WebGL 2 and plain CSS.

## Rights

© 2026 ElHassan Services. The typefaces are IBM Plex Sans and IBM Plex Sans Arabic, under the [SIL Open Font License](website/src/assets/fonts/OFL.txt). The scans of the surfaces come from [Poly Haven](https://polyhaven.com) and are [free for everybody](website/src/assets/surfaces/sources.json). [hls.js](https://github.com/video-dev/hls.js) plays the films, under the Apache License 2.0.
