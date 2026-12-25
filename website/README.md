# The ElHassan Services website

A static site in English, Arabic and French, in a light and a dark theme. Built with Astro 7, strict TypeScript and plain CSS, hosted on the free plan of Cloudflare Pages.

## Run it

| Command         | What it does                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| `pnpm install`  | Installs the tools. Needs Node 22.23.4 or newer and pnpm 12.                                               |
| `pnpm dev`      | Shows the site while you edit it.                                                                          |
| `pnpm format`   | Brings every file into the form that `pnpm check` asks for.                                                |
| `pnpm check`    | Format, lint, types, unit tests, build and size limits in one go. Must pass before every commit.           |
| `pnpm e2e`      | Opens the built site in a real browser, as a phone and as a laptop: themes, slow lines, no 3D, no scripts. |
| `pnpm e2e:full` | The same for every page on 14 sizes of screen, from an old phone to a 4K monitor.                          |
| `pnpm preview`  | Serves the built site with the same headers as Cloudflare. `--rate 80` slows it down to 80 kB a second.    |

The tests need Google Chrome. What the tools need stands [below](#tools).

## Why it is built this way

- **Finished pages.** Every page is made once, when the site is built. Nothing runs on a server, so there is none to pay or to look after.
- **Page first, scene last.** The site is made for a phone on a poor line. Text, pictures and buttons come first, and everything after them may stay away.
- **Our own 3D code.** The whole scene may weigh 300 kB. A 3D library would take a good part of that for itself, and this scene needs little of what one can do.
- **Rules apart from the page.** The story, the things that answer a touch, the rules of the calculator and the books of the shop are functions that know nothing of a page. The same input always gives the same answer, so tests can try any moment of the day without a browser.

## Change something

| What                       | Where                                                            |
| -------------------------- | ---------------------------------------------------------------- |
| Phone, email, services     | `src/content/business.ts`                                        |
| Short texts and buttons    | `src/i18n/en.ts`, `ar.ts`, `fr.ts`                               |
| Pages about a service      | `src/content/services/<language>/<service>.yaml`                 |
| Guides                     | `src/content/guides/<language>/<guide>.md`, see below            |
| Pages about a district     | `src/content/places/<language>/<district>.md`, see below         |
| Where we work, privacy     | `src/content/pages/<language>/area.md` and `privacy.md`          |
| Colours, type, spacing     | `src/styles/tokens.css`                                          |
| Photos and films of jobs   | `src/content/jobs.ts`, see below                                 |
| Goods of the shop to try   | `src/content/shop.ts`, see "How the shop to try works"           |

A text that is missing in one language stops the build. There is no silent fallback to English.

### Add a guide

A guide answers one question that people really ask: first in a few sentences, then with the reasons, tables and sources. The name of its three files is also its address: `src/content/guides/en/wifi-stone-house.md`, `ar/wifi-stone-house.md` and `fr/wifi-stone-house.md` are `/guides/wifi-stone-house/` in three languages.

1. Copy the three files of a guide that is there, and write your own texts into them. Between the two `---` stand the question, its answer and the sources, each with the limits that `src/content.config.ts` names. Put these texts in 'single quotes'.
2. Add a line to the list in `src/content/guides.ts`, at the place that the guide should have among the others. It names the service whose page leads to it, and under `related` the guides that a reader may want next.
3. If the page about a service has a question that your guide answers, write `guide:` and the name of the guide below the answer, in all three languages. The question then leads to it.
4. Run `pnpm check`. It stops when something is missing or does not fit, and says what.

In the text, `[1]` leads to the first source. A line that begins with `: ` directly below a table is its caption. `{{name}}` on a line of its own is the place of a figure, which is described under `figures`: one of our photos by its name in `src/content/jobs.ts`, or a component from `src/components/figures`. Everything else happens by itself: the list at `/guides/`, the links from the service and from other guides, the first message on WhatsApp, the sitemap and what search engines read. The date on the page is that of the last commit of the text, so commit a text only when it has changed.

### Change or add a district

The pages such as `/area/batroun/` are written like guides, with `place: batroun` instead of a service. The list in `src/content/places.ts` names them, and beside each the districts nearby, to which its page leads. For a new one, add it there, write its three files, its name under `places.names` in `src/i18n`, and its line in the table of the three files `area.md`. `pnpm check` says what is missing.

### Add a photo of our work

1. Put the photo into the folder `Solar` beside `website`, as it comes from the camera. This folder is not in git, because cameras write into a photo where it was taken.
2. Write its entry into `src/content/jobs.ts`, at the place it should have in the row: a name, its services and its file. `frame` leaves out what stands at the edge, and `begins` says where a photo that is larger than its place shows the work best. Both can be left away.
3. Run `node tools/jobs.ts`. It makes the files for the site, without the place and the time that the camera wrote into the photo, and says which words are missing.
4. Write these words under `jobs.items` in `src/i18n/en.ts`, `ar.ts` and `fr.ts`: a caption that names the work, a short line of detail that says what was installed, and a description for people who do not see the photo.
5. Run `pnpm check`. It stops when something is missing, and when the photo and its neighbours do not fill the window well together. Then another place in the list helps.

To take a photo away, delete its entry and its words, then run `node tools/jobs.ts`.

A film stands in the same list, with `film` instead of `photo`, and needs the same words, and with `still` a description of its last picture, which people see where the film cannot play. So let a film end with the finished work. Its name comes from `src/content/films.ts`, and `node tools/films.ts --from <folder>` makes its files. Until then the page leaves it out.

## Where things are

```
public/           files that are copied as they are: headers, icons and robots.txt
media/            films as HLS and DASH, made by tools/films.ts, kept outside of git by tools/store.ts
src/
  content/        facts about the business, the longer pages, the guides, the districts, and the lists of jobs, films and goods
  i18n/           every short text, one file per language, all of the same type
  styles/         tokens.css (all colours and sizes), base.css, fonts.css, change.css, print.css, repainted.css, story.css for the home page, and work.css for the show of our work
  layouts/        the frame around every page
  components/     one job each; styles stand in the component they belong to
  pages/[...lang] one file per page, built once for each language
  scripts/        what runs in the browser, except the 3D scene; boot.js runs first
  sizer/          the calculator for solar: the sun of the towns, the rules, the words, and one script for its page
  story/          which picture belongs to which scroll position; pure functions, no page
  tricks/         things in the scene that answer a touch: each changes a finished picture of the story; no page
  world/          the 3D scene: shapes, letters, light and shaders; no page, no text
  assets/         fonts, photos, drawings, stills, baked light, surfaces
tools/            programs run by hand, listed below, and what they share
tests/            unit/ for functions, built/ for the files of a build, e2e/ for the site in a browser
```

No page waits for `world/`, `story/` and `tricks/`: `scripts/stage.ts` loads them when everything else is there. Where they do not arrive, the site shows its still pictures.

## How the home page works

The page is ordinary HTML: a header, one `<section data-chapter>` for the opening and for each service, then contact and photos. It is complete without scripts and without 3D.

- **Layers.** Each chapter holds a still picture and a text panel, both `position: sticky` in the same grid cell. The canvas lies fixed between them: above the stills, below the text. It fades in when the first 3D picture is ready, so nothing jumps.
- **Two modes.** `<html data-mode="live">` has tall chapters that move the story. `data-mode="still"` has short chapters with one still each. `scripts/boot.js` chooses before the first paint: still for reduced motion, data saver, very slow lines, old graphics, much enlarged letters, and whenever anything fails.
- **Two pictures of the opening.** At sunset its film begins, so that picture stands there until the scene goes on from it. Without the scene there is the night, when the sign shines. Only the one that is seen is loaded.
- **The day.** `scripts/stage.ts` turns the scroll position into a chapter and its progress from 0 to 1. `story/` turns that into a `Frame`, and `world/` draws it.
- **Life.** What moves by itself, from the pigeons to the cars, comes with a script of its own when the scene stands: `story/life/` says who does what, `world/life/` how they are built. It follows a clock instead of the scroll position, so the same second always shows the same picture, and after Pause everything comes to rest within a second. The `rank` of a shape says how much it matters: weak graphics cards leave out the small things first.
- **Playing.** The day plays by itself, because the script moves the page: `story/pace.ts` says at which second it reaches which picture. Links and the address work as on every page, and a reload begins the day again. Only Pause, or a tap on the picture, stops it: after scrolling, a link or a press on the line it goes on from there. Whoever holds a side of the picture runs ahead or back, and whoever comes back to the beginning sees its film again. It waits while somebody writes, chooses, or reads with the keyboard, and a text whose button is under the mouse stays until the mouse leaves. At its end the phone number stands for ten seconds, and then the page goes on to the photos. Whoever does anything meanwhile, or has come through a link to the number, keeps it. `components/Player.astro` has a line to pull it to any moment, Back, Pause or Play, and Next.
- **Things that answer.** The breakers, the windows of the block, the letters of the sign, the net and some things around the house answer a tap themselves (`tricks/`), and the day goes on meanwhile. A tap beside them stops it, and also one on the panels, which only let the light run over them. No text says so: over such a thing the mouse is a hand, and on a phone one thing in a chapter moves once by itself. After a while everything is as it was. `src/tricks/aim.ts` finds what lies under a finger.
- **A name in lights.** In the chapter about software every letter that somebody writes is lit at once, wherever the day stands, and stays in the browser. The keyboard of a phone hides the building. So when they are done, the lights write the name once more from its first letter, and the day goes on.
- **Flights.** Next winds through the day to the chapter that follows. To every other moment the camera flies directly: `story/journey.ts` takes it over whatever stands in between, and `story/meanwhile.ts` turns the hour here into the hour there. Another press on the way bends the flight to the new goal. Under a pulling finger the picture follows at once, and where a device is too slow for a flight, the old picture dissolves into the new one.
- **Smooth before sharp.** A weak graphics card gets programs that calculate the light for the corners of the shapes instead of for every pixel (`render/shaders/plain.ts`), and only what is in the picture. The colours of its sky are finished once for each picture (`render/dome.ts`), and its shadows are drawn in three shares, one with each picture. It works on a corner about as long as on a pixel, so the corners tell how many pixels there is time for: a simple moment gets more of them, and they go again before a hard one makes a picture late (`scripts/stage/pace.ts`). Only when even the fewest pixels are too many, it leaves out every second turn of the screen. All other cards begin with as many pixels as a short measurement at the start has found (`scripts/stage/quality.ts`), lose some when pictures come late, and get more when all are in time. Safari tells neither how long its card has worked nor when exactly the screen has turned (`scripts/stage/beat.ts`), so there only the pictures show what is too much, compared with what is usual on that device. To measure that, count the pictures on the canvas: `requestAnimationFrame` comes at every turn, also when nothing new is drawn.
- **Sharp when it stands still.** When nothing has moved for a quarter of a second, the picture is drawn once more with every pixel of the screen, and the soft one dissolves into it. The first picture that moves has its working size again (`scripts/stage/loop.ts`). A card that would need longer than half a second for it gets as many pixels as it can draw in that time.
- **Room for text.** The page measures which part of the screen its text leaves free, and the story keeps the word of every chapter inside that part. This is how one scene fits every screen. Before a sheet comes up, the picture has the whole stage. Phones leave out the list of a service, which stands on its page too. Only solar keeps one line of it.
- **Loading.** Text first, then a tiny picture out of focus, then the still, then the 3D scene. Each step is optional. In the letters of the device a line can break at another word than in ours. So every page but this one keeps its text back until ours are there, or until two seconds after its start (`scripts/boot.js`, `<html data-waits>`).
- **From page to page.** `styles/change.css` lets the picture and the text of one page turn into those of the next while the bars stand still. `scripts/boot.js` marks the page as long as that takes (`<html data-change>`). Browsers that do not know `@view-transition` open the next page as always.
- **Repainted pages.** While a Samsung phone is dark, its browser darkens every page and tells neither styles nor scripts. `scripts/boot.js` draws one white point there, which comes out grey, and marks the page (`<html data-repainted>`). `styles/repainted.css` then gives it the dark theme in colours that survive.

Once the scene stands and the browser has time, photo scans of grass, plaster, stone, earth and wood make its surfaces clearer, and a strong graphics card draws finer shadows and edges (`scripts/stage/sharpen.ts`). Slow lines and data savers go without, and a graphics card that is busy gets them when it has reached its finest picture. `assets/surfaces/sources.json` names the scans, and `tools/surfaces.ts` makes the pictures from them.

The house is clad in limestone. `world/scene/masonry.ts` lays its stones as a mason does: corners first, then the frames of windows and doors, then the stones between them, and no joint above a joint. The shader (`render/shaders/stone.ts`, and `stonePlain.ts` for weak graphics cards) reads this plan from a small picture made in the browser, so the walls are no download.

## How our work works

`components/Jobs.astro` stands on the home page and on the pages of the services. Without scripts it is a list of whole pictures with their words. It stays that list for everybody who wants less movement or less data, on very slow lines and in very small windows, and it comes back when a script of the show gets lost: `<html data-films="still">`.

- **The show.** For everybody else `scripts/work.ts` turns the list into a row of windows, as soon as somebody comes near it. `scripts/work/compose.ts` puts up to four neighbours together so that they fill a window of any shape from edge to edge, and hide as little of the pictures as possible.
- **The light.** One work after the other has the light, and all others wait in two thirds of it. A film plays once or twice, and a photo that is larger than its place passes by slowly. After the last work the first one comes again.
- **Taking over.** A swipe, Back, Next, the arrow keys, the line, a link such as `/#work-solar`, a caption that a search engine quotes or a press on a waiting picture bring the light to a work, and it goes on from there. Only Pause stops it, or a press on the picture in the light, and then every picture has its full light. It waits while a finger lies on it, while somebody looks at an enlarged photo, and while the mouse or the keyboard is on the question about this work.
- **One control.** `components/Strip.astro` with `scripts/stage/line.ts` is the same strip that leads through the day.

## How the shop to try works

`components/Shop.astro` stands on the page about software. Visitors send an order from the phone of a customer, make its invoice at the counter and see the shelves in the storeroom get emptier. Nothing is sent or kept anywhere. Without scripts, on paper and when its script gets lost, it is a picture of an order that has been through, with a sentence at each of the three places.

- **The books.** `scripts/shop/stock.ts` says what an order, an invoice and a delivery change: pure functions, no page.
- **The page.** `scripts/shop.ts` loads `scripts/shop/open.ts` as soon as somebody comes near. It shows what the books say, and lets the dot carry the order. The dot measures its way on the page, so it finds it in every window. Whoever is faster finds everything done.
- **The goods.** `content/shop.ts` has their prices and how many stand on the shelf. Their names stand under `shop` in `src/i18n`, and `tools/draw/pieces.ts` draws them: run `node tools/draw.ts shop` after a change. How wide a new one is stands in the styles of `Shop.astro`.

## How the calculator for solar works

`components/Sizer.astro` stands in the guide about the number of panels. Visitors say what kind of home it is, where it stands and what runs there, and see in the same moment how many panels, which inverter and which battery it needs. Nothing is kept, and nothing is sent until they send the result on WhatsApp. Without scripts they see four worked examples, made by the same functions.

- **The rules.** `sizer/use.ts` says what the things in a home use, and `sizer/size.ts` makes a system from it, the way an installer does. These are rules of thumb. When your offers are always larger or smaller than the answer, change the number there. Then `pnpm test` says which sentences of the page have to change with it.
- **The limits.** For more than a home or a small shop has (24 panels, or a battery of 40 kWh) and for a bill below 50 kWh a month there is no number, only the request to send the bills. These limits stand in `sizer/size.ts`, too.
- **The sun.** `sizer/sun.ts` has the months of 21 towns, where they come from, and why the mountains get the winter of the coast.
- **The words.** `sizer/say.ts` puts a result into sentences. They stand under `sizer` in `src/i18n`.
- **The page.** `sizer/page.ts` reads what somebody chooses. `sizer/picture.ts` says what of it stands in `components/House.astro`.

## Tools

Programs in `tools/` that are run by hand. Each says at its top how, for example `node tools/look.ts solar 0,0.5,1 --lang ar`.

| Tool          | What it does                                                              | Needs                                |
| ------------- | ------------------------------------------------------------------------- | ------------------------------------ |
| `look.ts`     | Takes pictures of any moment of the story, to look at a change.           | Google Chrome                        |
| `bake.ts`     | Calculates the soft light on the walls after a change of the shapes.      | Google Chrome, ImageMagick           |
| `stills.ts`   | Takes the still pictures of the home page after a change of the scene.    | Google Chrome, ImageMagick           |
| `share.ts`    | Draws the pictures that a chat shows with a link to the site.             | Google Chrome                        |
| `draw.ts`     | Makes the line drawings from the 3D model: services, guides, shop.        |                                      |
| `surfaces.ts` | Makes the fine surfaces of the scene from photo scans.                    | ImageMagick                          |
| `jobs.ts`     | Makes the photos of our work from the originals, without place and time.  |                                      |
| `films.ts`    | Makes the films of our work in several sizes, cut into pieces.            | ffmpeg                               |
| `store.ts`    | Fetches the films before a build. `--send` keeps new ones.                | tar; to send also gh                 |
| `fonts.py`    | Cuts the typefaces down to the letters that the site needs.               | Python: fontTools, uharfbuzz, brotli |
| `icons.ts`    | Makes the icons for browsers and phones from the logo.                    | Google Chrome                        |
| `read.ts`     | Shows the built pages as search engines and assistants read them.         |                                      |
| `budget.ts`   | Weighs the built site and looks for mistakes in it. Part of `pnpm check`. |                                      |
| `announce.ts` | Tells search engines about new and changed pages.                         |                                      |

## Rules of the code

- No visible text in components, no colours outside `tokens.css`, no code or style inside the page. The security policy in `public/_headers` allows none.
- Logical CSS properties only, so Arabic uses the same rules.
- Strict types, no `any`, no unused code or packages. Comments say why, not what.
- The scene has a fixed random seed. After a change of its shapes, run `node tools/bake.ts` and then `node tools/stills.ts`, and commit the new light and the new pictures.

## Put it online

The site is a free project of Cloudflare Pages, linked to this repository on GitHub: **every push to `main` is built there and goes online by itself.** The free plan has 500 builds a month, so collect small changes and push them together.

### After every change

1. Run `pnpm check` and `pnpm e2e`, then commit. The date of a page in the sitemap is the date of its last commit.
2. If there is a new film, run `node tools/store.ts --send`. Films are too large for git, so they are kept beside it, in the release `films` on GitHub. Every build fetches them from there, and stops when one is missing.
3. Push, then run `pnpm live --wait`. It waits until Cloudflare has finished and compares every address on the internet with this computer.
4. If a text has changed, run `node tools/announce.ts --send`, so search engines hear of it at once.

### When something is wrong

- **The build failed:** the version before stays online. The reason stands in Workers & Pages > elhassanservices > Deployments > View details.
- **Back to the version before:** the same list, three dots beside an older version, Rollback to this deployment.

### How it was set up

Only needed again for a new account or another domain.

1. **Link the project.** Open [dash.cloudflare.com](https://dash.cloudflare.com), then Workers & Pages > Create application > Pages > Connect to Git, and choose the repository. Project name `elhassanservices`, production branch `main`, framework preset Astro, build command `pnpm build`, build output directory `dist`, root directory `website`. Under Environment variables add `PNPM_VERSION` with the number from `packageManager` in `package.json`. At the end there is an address that ends with `.pages.dev`; search engines are told to ignore it.
2. **Connect the domain.** In the project open Custom domains > Set up a custom domain. Type `elhassanservices.com`, select Continue and confirm the new DNS record. Do the same with `www.elhassanservices.com`. Do not change anything else under DNS: the MX and TXT records there bring the email.
3. **Set the switches.** Open the domain `elhassanservices.com` in the dashboard and go through this list:

   | Where                            | What                                                                           |
   | -------------------------------- | ------------------------------------------------------------------------------ |
   | SSL/TLS > Edge Certificates      | Always Use HTTPS: on                                                           |
   | Rules > Overview                 | Create rule > Redirect Rule, template "Redirect from WWW to root", then Deploy |
   | Security > Settings              | Email Address Obfuscation: off. Bot fight mode: off                            |
   | Security > Settings, Bot traffic | AI Crawler and Agent access policies: allow all. Bot Preference Sync: off      |
   | Speed > Settings                 | Speed Brain: off. Rocket Loader: off                                           |
   | Caching > Configuration          | Browser Cache TTL: Respect Existing Headers                                    |
   | Analytics & logs > Web Analytics | Manage site > Disable. It is on from the first day                             |

   What is off here would put code of Cloudflare into our pages or lines into our robots.txt, set a cookie although the privacy page promises none, or make pages slower. One small script against bots stays in every page on the free plan, whatever the switches say. Our security policy does not let it run, and `pnpm live` does not count it.

4. **Check.** Run `pnpm live`. It says which switch is still wrong. A new domain may need some minutes before it answers.
5. **Be found.** Run `node tools/announce.ts --send`, and hand in `https://elhassanservices.com/sitemap.xml` at the [Google Search Console](https://search.google.com/search-console).
