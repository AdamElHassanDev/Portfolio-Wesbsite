# Be found

What to do once the site is online, so that search engines and assistants know it and name it. Start when everything in `README.md`, "Put it online", is done and `pnpm deploy --check` finds nothing wrong. Every step is free. Do them once, in this order; only step 5 comes back after every change of a text. The menus come from the official help pages, read on 24 December 2026. If one has moved, look for the name in quotes. Commands are typed in the folder `website`.

## 1. Let every program read the site

[dash.cloudflare.com](https://dash.cloudflare.com) > elhassanservices.com > Security > Settings. Filter by "Bot traffic" and open "AI Crawler and Agent access policies".

1. Set Search, Agent and Training to "Allow (do not block)". Training too, because some programs read for both.
2. "Enable Bot Preference Sync": off. It would write lines of its own into our robots.txt.
3. Save, then run `node tools/announce.ts`. It asks for the home page under the names of three such programs and says who is refused.

_Why: whoever cannot read the site cannot name it. A new domain should have these settings already, but Cloudflare's own pages disagree about that._

## 2. Google Search Console

1. Open [search.google.com/search-console/welcome](https://search.google.com/search-console/welcome) with the Google account that will also hold the map entry of step 7.
2. Under "Domain" type `elhassanservices.com`, without https and www, and continue.
3. If Google offers to do the rest with Cloudflare, accept and log in there. If not, copy the text that begins with `google-site-verification=`. In Cloudflare open the domain, then DNS > Records > Add record: Type TXT, Name `@`, Content the copied text, Save. Go back to Google and press Verify. If it fails, try again the next day.
4. Never delete this record, and leave all others alone: they bring the email.
5. Settings > "Search generative AI" should say "Include my site's links and content". This is the normal setting.

_Why: only here Google tells which pages it knows, what people typed to find us, and what is wrong._

## 3. The sitemap

In Search Console open Sitemaps, paste `https://elhassanservices.com/sitemap.xml` under "Add a new sitemap" and submit. The status must become "Success".

Then paste these addresses one by one into the field at the top and press "Test live URL". The answer should be "URL is available to Google". Then press "Request indexing":

- `https://elhassanservices.com/`
- `https://elhassanservices.com/ar/`
- `https://elhassanservices.com/fr/`

_Why: the sitemap gives Google all 18 pages with their languages and dates. The home pages lead to all others, so they go first. Google allows only a few such requests a day._

## 4. Bing

Open [bing.com/webmasters](https://www.bing.com/webmasters) and sign in with the same Google account. My Sites > Import > Allow, choose the site, Import. The sitemap comes along. Numbers appear after about two days.

_Why: Copilot answers from Bing, and ChatGPT uses it too._

## 5. Announce the pages

```
node tools/announce.ts          shows what would be sent
node tools/announce.ts --send   sends it
```

Repeat this after every upload that changes a text. Commit before the upload: the date of a page is the date of its last commit, and only pages with a new date are sent.

_Why: Bing and others hear of a change at once instead of finding it some day. Google does not take part and uses the sitemap._

## 6. Brave

Open [search.brave.com/submit-url](https://search.brave.com/submit-url) and hand in the three addresses of step 3.

_Why: Brave has an index of its own, and some assistants search with it. This form is all it offers to owners of websites._

## 7. The entry on Google Maps

[business.google.com/add](https://business.google.com/add) > "Add your business to Google".

- **Name:** ElHassan Services. Nothing else: Google can suspend entries with extra words in the name.
- **Category:** type "solar energy" and take what fits best, then add "Electrician". Few are better than many.
- **Place that customers can visit:** no. The address is only for Google and is not shown.
- **Service area:** the districts within about two hours of driving, 20 at most.
- **Phone and website:** +961 3 601 360 and `https://elhassanservices.com/`.
- **Opening hours:** only if they are really kept.
- **Photos:** those in `src/assets/jobs`. They no longer tell where they were taken.
- **Proof:** Google chooses the way. With the account of step 2 it may accept the website. If it asks for a video, film at least 30 seconds without a cut: a street sign near the base, tools and equipment, work being done. No faces of others, no private papers.

Later ask customers for a review, and never offer anything for it. When the entry is public, copy its address into `profiles` in `src/content/business.ts` and upload the site again.

_Why: "electrician near me" is answered by the map, not by websites. How the proof works in Lebanon is not written anywhere; the form will show it._

## 8. Be named elsewhere

Write the name, the phone number and the website everywhere exactly as here.

1. A page on Facebook and one on Instagram, with the website in the profile. Copy both addresses into `profiles` too.
2. Lists that came up in searches for our trades: [ENF](https://www.enfsolar.com/directory/installer/Lebanon) for solar, [Kompass](https://lb.kompass.com/) for companies, [Clutch](https://clutch.co/get-listed) for software. Read their terms first and pay for nothing.
3. Worth a try, though it is not known whether they accept a company without a shop: [Apple Business](https://business.apple.com) and [Bing Places](https://www.bing.com/forbusiness/).

_Why: companies that assistants recommend have one thing in common more than any other: other sites name them._

## What to look at afterwards

**The same day**

- `pnpm deploy --check` and `node tools/announce.ts` find nothing wrong.
- [llms.txt](https://elhassanservices.com/llms.txt) shows proper Arabic letters.
- Send yourself the three addresses of step 3 on WhatsApp. Each shows a picture, a title and a sentence in its language. Arabic speakers get the link with `/ar/`.
- [Rich Results Test](https://search.google.com/test/rich-results) with the home page and with `https://elhassanservices.com/solar/`: no errors. Remarks about missing prices or hours are right, because we do not state them.

**After two weeks**

- Search Console > Pages: the goal is 18 indexed pages. "Page with redirect" is normal, these are the addresses with http and www.
- Search Google for the name of the company in both alphabets. The site should come first, with our name and our icon.

**Every month**

- Search Console > Performance: the words people typed. Words that bring people belong in our texts, above all the Arabic ones.
- [dash.cloudflare.com](https://dash.cloudflare.com) > elhassanservices.com > AI Crawl Control > Metrics: who came to read. Answers like 403 mean that somebody is shut out.
- Ask three assistants in Arabic, English and French: "Who installs solar panels with batteries in North Lebanon?" Write down who is named and which sites they quote. Those are the sites where we should be named too.
