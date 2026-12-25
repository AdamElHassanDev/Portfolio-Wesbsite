# Be found

What to do once the site is online, so that search engines and assistants know it and name it. Start when everything in `README.md`, "Put it online", is done and `pnpm live` finds nothing wrong. Every step is free. Do steps 1 to 8 once, in this order. Step 5 comes back after every change of a text, and step 9 says what to look at later. The menus come from the official help pages, read on 24 December 2026. If one has moved, look for the name in quotes. Commands are typed in the folder `website`.

## 1. Let every program read the site

[dash.cloudflare.com](https://dash.cloudflare.com) > elhassanservices.com > Security > Settings. Filter by "Bot traffic" and open "AI Crawler and Agent access policies".

1. Set Search, Agent and Training to "Allow (do not block)". Training too, because some programs read for both.
2. "Enable Bot Preference Sync": off. It would write lines of its own into our robots.txt.
3. Save, then run `node tools/announce.ts`. It asks for the home page under the names of three such programs and says who is refused.

_Why: whoever cannot read the site cannot name it. A new domain should have these settings already, but Cloudflare's own pages disagree about that._

## 2. Google Search Console

1. Open [search.google.com/search-console/welcome](https://search.google.com/search-console/welcome) with the Google account that will also hold the map entry of step 7.
2. If Google asks for the kind of property, choose "Website property". Under "Domain" type `elhassanservices.com`, without https and www, and continue.
3. If Google offers to do the rest with Cloudflare, accept and log in there. If not, copy the text that begins with `google-site-verification=`. In Cloudflare open the domain, then DNS > Records > Add record: Type TXT, Name `@`, Content the copied text, Save. Go back to Google and press Verify. If it fails, try again the next day.
4. Never delete this record, and leave all others alone: they bring the email.
5. Settings > "Search generative AI" should say "Include my site's links and content in Search generative AI features". This is the normal setting.

_Why: only here Google tells which pages it knows, what people typed to find us, and what is wrong._

## 3. The sitemap

In Search Console open Sitemaps, paste `https://elhassanservices.com/sitemap.xml` under "Add a new sitemap" and submit. The status must become "Success". If it says "Couldn't fetch", look again the next day.

Then paste these addresses one by one into the field at the top and press "Test live URL". The answer should be "URL is available to Google". Then press "Request indexing":

- `https://elhassanservices.com/`
- `https://elhassanservices.com/ar/`
- `https://elhassanservices.com/fr/`

Do the same with the pages that answer a search for a service and a place. Google takes only some addresses a day, so go on tomorrow if it says that there were too many:

- `https://elhassanservices.com/ar/solar/` and `https://elhassanservices.com/solar/`
- `https://elhassanservices.com/ar/electrical/` and `https://elhassanservices.com/electrical/`
- `https://elhassanservices.com/ar/networks/` and `https://elhassanservices.com/networks/`
- `https://elhassanservices.com/ar/guides/how-many-solar-panels/` and `https://elhassanservices.com/guides/how-many-solar-panels/`

_Why: the sitemap gives Google all pages with their languages and dates. The home pages lead to all others, so they go first. The last two are the guide with the calculator. It takes a few days to a few weeks until a new site is listed, and asking twice makes nothing faster._

## 4. Bing

Open [bing.com/webmasters](https://www.bing.com/webmasters) and sign in with the same Google account. My Sites > Import > Allow, choose the site, Import. The sitemap comes along. Numbers appear after about two days.

_Why: Copilot answers from Bing, and ChatGPT uses it too._

## 5. Announce the pages

```
node tools/announce.ts          shows what would be sent
node tools/announce.ts --send   sends it
```

Repeat this after every push that changes a text, once `pnpm live --wait` is content. The date of a page is the date of its last commit, and only pages with a new date are sent. Pages that were taken away are sent once more, so that they disappear from the results.

_Why: Bing and others hear of a change at once instead of finding it some day. Google does not take part and uses the sitemap._

## 6. Brave

Open [search.brave.com/submit-url](https://search.brave.com/submit-url) and hand in the three home pages of step 3.

_Why: Brave has an index of its own, and some assistants search with it. This form is all it offers to owners of websites._

## 7. The entry on Google Maps

Open [business.google.com/add](https://business.google.com/add) with the account of step 2 and choose "Add your business to Google". It asks for:

- **Name:** ElHassan Services. Nothing else, not even the Arabic name beside it: Google forbids both and can suspend the entry.
- **Category:** type "solar energy" and take what fits a company that installs solar systems. Later add "Electrician". Few are better than many.
- **Place that customers can visit:** no. If Google asks for an address all the same, it is not shown to anybody.
- **Service area:** 20 names at most, within about two hours of driving. For example Tripoli, Akkar, Minieh-Danniyeh, Zgharta, Koura, Bsharri, Batroun, Jbeil, Keserwan, Metn and Beirut.
- **Phone and website:** +961 3 601 360 and `https://elhassanservices.com/`.
- **Proof:** Google chooses the way. With the account of step 2 it may accept the website, or it sends a code. If it wants a video, record it with the phone inside the entry, at least 30 seconds without a cut: a street sign near the base, the tools, and a job being done or an invoice with the name of the business. No faces, no bank or identity numbers. The answer can take 5 working days.

Then search Google for the name and the town, with the same account. The entry comes up with its menu:

- **"Edit profile", description:** the text below, in both languages. Google allows 750 letters and no links.
- **"Edit profile", opening hours:** only if they are really kept. Who comes by appointment should leave them out.
- **"Edit profile", chat:** WhatsApp, with `https://wa.me/9613601360`. Not every country has it.
- **"Edit services" > "Add custom service":** Solar panels and batteries. Repair of inverters and solar systems. House wiring. Distribution boards. Three-phase power. Fiber, DSL and Wi-Fi. Cash register and accounting software. Custom software and websites.
- **"Photos" > "Add photos":** Google takes JPG and PNG, ours are WebP. The command below puts copies into the folder Pictures. Never upload an original: it says where the house stands.

```
نصمّم أنظمة طاقة شمسية مع بطاريات ليثيوم ونركّبها ونصلحها. ننفّذ أعمال الكهرباء للمنازل والمؤسّسات والمصانع. نركّب الفايبر وDSL والواي فاي. نطوّر برامج كاشير ومحاسبة ومواقع وتطبيقات. تتعاملون مباشرةً مع صاحب خدمات الحسن، ومعه فريق للمشاريع الكبيرة. نعمل في طرابلس وعكار وكل لبنان.

We design, install and repair solar systems with lithium batteries. We do electrical work for homes, businesses and industry: wiring, breaker boxes and three-phase power. We install fiber, DSL and Wi-Fi in homes, offices and whole buildings. We develop software, from cash registers to accounting, websites and apps. The owner is your direct contact. Based in North Lebanon, we work on site in Tripoli, Akkar and across the country, with a team for larger projects.
```

```
for photo in src/assets/jobs/*.webp; do ffmpeg -i "$photo" -q:v 2 ~/Pictures/"$(basename "$photo" .webp)".jpg; done
```

When the entry is public:

1. Copy its address into `profiles` in `src/content/business.ts`, commit and push.
2. "Read reviews" > "Get more reviews" gives a link, on a computer also a QR code. Send the link after every finished job and answer every review. Never offer anything for one: Google strictly forbids it.

_Why: "electrician near me" is answered by the map, not by websites. Lebanon is on Google's list of countries, but how the proof works here is not written anywhere; the form will show it._

## 8. Be named elsewhere

Write the name, the phone number and the website everywhere exactly as here.

1. A page on Facebook and one on Instagram, with the website in the profile. Copy both addresses into `profiles` too.
2. The films of our jobs on YouTube, with the website in the text below each one. Take the short ones that were made for it, never an original: it says where the house stands. Google shows a film among its videos only if the page is about nothing else, so those on our own pages do not come up.
3. Lists that came up in searches for our trades: [OLX](https://www.olx.com.lb/services/home-improvements-repair/) for electricians and solar, [ENF](https://www.enfsolar.com/member/register) for solar, [Kompass](https://lb.kompass.com/) for companies, [Clutch](https://clutch.co/get-listed) for software. Read their terms first and pay for nothing.
4. Worth a look, though it is not known whether they accept Lebanon: [Bing Places](https://www.bing.com/forbusiness/), which can take over the entry from Google, and [ChatGPT](https://chatgpt.com/business-hub). Apple Maps does not fit: it wants a place that customers can visit.

_Why: companies that assistants recommend have one thing in common more than any other: other sites name them._

## 9. The first weeks

The numbers start small. Change one thing at a time and give it a month, because search engines take weeks to notice.

**The same day**

- `pnpm live` and `node tools/announce.ts` find nothing wrong.
- [llms.txt](https://elhassanservices.com/llms.txt) shows proper Arabic letters.
- Send yourself the three home pages on WhatsApp. Each shows a picture, a title and a sentence in its language. Arabic speakers get the link with `/ar/`.
- [Rich Results Test](https://search.google.com/test/rich-results) with the home page and with `https://elhassanservices.com/solar/`: no errors. Remarks about a missing street, prices or hours are right, because we do not state them.

**After three days**

- Search Console > Sitemaps: "Success" and as many pages as `pnpm check` names.
- Search Console, the addresses of step 3 in the field at the top: "URL is on Google". If not yet, wait. Only a fault that Google names needs work.

**After two weeks**

- Search Console > Pages: the goal is the same number. "Page with redirect" and "Alternate page with proper canonical tag" are normal. "Discovered - currently not indexed" and "Crawled - currently not indexed" mean waiting.
- Search Google for the name in both alphabets. The site should come first, with our name and our icon.

**Every week, for two months**

- WhatsApp. The buttons of the site write the first sentence, such as "Hello, I have a question about solar." or "مرحبا، عندي سؤال عن الكهرباء." Search for these sentences and count the chats by service and language. Ask everybody else how they found us. This number matters more than all others: what brings nobody needs a better page, or an entry where its customers look.

**Every month**

- Search Console > Performance > Search results, country Lebanon: the words people typed. Seen often but rarely pressed: the title or the description does not say what they want. Asked often but not answered on the site: decide whether it should be.
- The entry on Google Maps > Performance: calls, website clicks, searches. Add a photo of the last job.
- Ask three assistants in Arabic, English and French: "Who installs solar panels with batteries in North Lebanon?" Write down who is named and which sites they quote. Those are the sites where we should be named too. Bing Webmaster Tools > AI Performance shows which of our own pages are quoted.
- [dash.cloudflare.com](https://dash.cloudflare.com) > elhassanservices.com > AI Crawl Control > Metrics: who came to read. Answers like 403 mean that somebody is shut out: step 1.
