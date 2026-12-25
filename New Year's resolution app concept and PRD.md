# New Year’s resolution app: concept and PRD

Dec 25, 2026 · @Apex Human

## The idea

**Tiny Year is a cute pixel-art website where your 2027 resolutions grow into a little village.** You open a link, add your goals and check in as you work on them. In December, you look back and open a letter you wrote to yourself.

## PRD

**Who it is for:** anyone who wants a light, fun way to keep a few New Year’s resolutions.

**Ground rules**

- A website only: no download and no account.
- One builder, no budget.
- English and Filipino.
- Mostly free. Paid extras are a later decision.

**First version**

| Feature | It is done when |
| --- | --- |
| Add a resolution | A user can add, edit and delete up to 5 |
| Check in | One tap adds progress, with undo |
| Progress | Each resolution shows how far it has come |
| Pixel village | Each resolution is a plant that grows with check-ins |
| Letter to yourself | It stays sealed on the site until December 2027 |
| Language switch | Every page works in English and Filipino |
| Saving | Data is still there after closing the browser |

**Later:** customizing your village (details to be decided), reminders, comeback reward, friends, and the Year Wrap.

**Limits to tell users:** data stays in one browser on one device and is lost if browser data is cleared. The letter’s seal is simple, not secure.

**Build:** HTML, CSS and JavaScript, saving in the browser’s local storage, hosted free on GitHub Pages or Netlify. Use free pixel art that allows your use, or draw simple sprites yourself.

**Launch:** mid-January is a comfortable suggested target.

## Sitemap

*Diagram: The village is the centre of the site (sitemap · 5 pages at first, 2 added later)*

+ Welcome (highlighted) · English or Filipino
+ My village · Check in, see progress
+ Add resolution · Goal and first step
+ My letter · Write and seal
+ About · How data is saved
+ Resolution page · History, edit, delete
+ Customize · Later (dashed)
+ Year Wrap · By December 2027 (dashed)
+ Dashed = added later
+ Welcome — My village, Add resolution, My letter, About
+ My village — Resolution page, Customize, Year Wrap

Returning visitors with saved resolutions go straight to My village.

## User journey

| Step | User does | Website shows | User feels |
| --- | --- | --- | --- |
| 1. Arrive | Opens the link, picks a language | Welcome with fireworks and a Start button | Curious |
| 2. Plant | Adds a resolution and a small first step | A seed appears in the village | Hopeful |
| 3. Seal | Writes a letter (optional) | A sealed envelope | Excited for December |
| 4. Return | Opens the site again | The village and this week’s progress | Welcomed |
| 5. Check in | Taps the resolution | The plant grows with a sparkle | Proud |
| 6. Miss a while | Comes back after a break | A sleeping plant that wakes on check-in | Not judged |
| 7. Year end | Opens the letter and Year Wrap (later feature) | A recap of the year | Accomplished |

Steps 4 and 5 repeat all year.
