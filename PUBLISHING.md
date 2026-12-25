# How to put "Oh, tapos?" online for free

You need a free account on **GitHub** or **Netlify**. Pick one. You do not need both.

## Before you start

**1. Make a clean folder.** Only these four things go online:

- `index.html`
- the `css` folder
- the `js` folder
- the `assets` folder

Make a new folder called `OhTapos-publish` somewhere else, such as your Desktop, and copy those four things into it. This keeps your planning documents, `reference` images and `old-design` folder private. The `tools` folder is only for redrawing the game icons, so it can stay home too. So can the `google` folder: its code runs in your Google account, not on the site.

**2. Connect Google.** Follow `google/SETUP.md`, so people can share posts and email letters. Until then, every post stays in one browser, and the site says it is in test mode.

**3. Choose your web address carefully.** People's game discoveries, and letters they keep in the browser, are saved for one exact address. If you move the site to a new address later, those stay behind at the old address. Shared posts and emailed letters are safe, because they are in your Google Sheet. If you plan to buy your own domain, connect it before you share the link.

## Choice A: GitHub Pages

On the free plan, the repository (the project folder on GitHub) must be **public**. Anyone can see your code. That is fine: your Google password is never in it.

1. Sign in at github.com. Click **+** at the top right, then **New repository**.
2. Name it, for example `oh-tapos`. Choose **Public**, then click **Create repository**.
3. Click the link **uploading an existing file**.
4. Open `OhTapos-publish`, select the four things inside it, and drag them onto the page. Drag what is inside the folder, not the folder itself.
5. Wait for the upload to finish, then click **Commit changes**.
6. Open **Settings**, then **Pages** in the side menu.
7. Under **Build and deployment**, set **Source** to **Deploy from a branch**. Choose the branch **main** and the folder **/ (root)**, then click **Save**.
8. Wait a few minutes and refresh the page. Your address appears at the top, like `https://YOUR-NAME.github.io/oh-tapos/`.

**To update the site later:** open the repository, click **Add file**, then **Upload files**. Drag in the changed files or folders and commit. If you still see the old version after a few minutes, press `Ctrl+F5`.

## Choice B: Netlify

1. Sign in at app.netlify.com.
2. Find the option to add a new project by dragging in a folder. Netlify calls it **Netlify Drop**.
3. Drag the whole `OhTapos-publish` folder onto it.
4. Your address appears, ending in `.netlify.app`. Change the name in the project's settings **before** you share it.

**To update the site later:** open that same project, find the drop area on its page or under **Deploys**, and drag in the whole updated folder. Do not drop it as a new project, because that makes a new address.

Buttons on both sites sometimes move or change names. If a step looks different, check the official help:

- GitHub Pages: https://docs.github.com/en/pages/quickstart
- Netlify Drop: https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/

## Check before sharing the link

- [ ] The "Test mode" note is gone from the yard, little wins, blessings and achievements.
- [ ] Post something on your phone, and see it on your computer. Then take it back.
- [ ] A post with a bad word or a link is turned away.
- [ ] A letter dated tomorrow arrives in your email the next morning. Look in spam too.
- [ ] You know how to delete a post in the Sheet (see `google/SETUP.md`).
- [ ] The site opens on a real Android phone and a real iPhone.
- [ ] You can plant a resolution in the yard, with a name and without one.
- [ ] You can write, seal and delete a letter that is kept in the browser.
- [ ] The font licenses for Burbank, SF Pro Display and Transcity allow use on a public website. If one does not, change its name in the "Colors and fonts" part at the top of `css/style.css` and leave its files out.
- [ ] On the first page, scrolling takes you into the house and lands you in the 3D sala. Try this on a real phone.
- [ ] The 3D sala: the joystick walks, dragging looks around, and it feels smooth on an older phone too.
- [ ] Walking up to a thing turns its green outline yellow and shows its name. Tapping the thing opens it.
- [ ] The two cabinets and the drawer open, with something different inside each time. The window takes you to the yard.
- [ ] Refreshing the page goes back to the front of the house.
- [ ] The small lamp in the corner turns dark mode on and off. In the 3D sala, the lights go out. After refreshing the page, your choice is still there.
- [ ] In the sala, every thing opens its page, and **Back to the sala** brings you back.
- [ ] Handaan Alchemy: on a real phone, tap two things and drag two things. Tita + Inaanak should make The Interrogation. After closing and opening the browser, your discoveries are still there.
- [ ] Handaan Alchemy: **Share** on a card works on a phone.
- [ ] Videoke: a song plays, and **Open on YouTube** works. Song owners can remove a video or stop it from playing on other sites, so check the songbook now and then. The list is at the top of `js/games.js`.
- [ ] Sounds: listen to all 12 on a real phone. Check that an iPhone in silent mode behaves the way you expect.
- [ ] Story card: **Save picture** and **Share** both work on a phone.
- [ ] On the About page, **Stop animations** stops all movement, and **Play animations** brings it back.
- [ ] On the About page, **Save a copy** downloads a file, and **Restore a copy** brings it back. Try this on the iPhone too.
- [ ] Adding `?today=2027-12-01` to the online address does **nothing**. It only works on your own computer.

## Rules for changing the site after launch

- Do not change `"tiny-year"` at the top of `js/storage.js`, even though the site has a new name. People would lose sight of their saved data.
- All the words on the site are in `js/words.js`.
- Do not rename `sampaguita`, `kalamansi` or `gumamela` in the code. Planted resolutions use those names. You can change the words people see.
- Handaan Alchemy: the things are in `assets/data/elements.json` and the combos are in `assets/data/recipes.json`. You can change a `name`, a `line` or a `rarity`. Do not change an `id` after launch, because saved discoveries use it.
- Any mix that is not in `recipes.json` makes an invention from the words in `assets/data/parts.json`. You can change those words, but not the `id`s. If you add a new thing to the game, give it a line there too. The rules for inventions are in `js/inventions.js`.
- The game icons are in `assets/icons`, and each file is named after its `id`. `node tools/draw-icons.js` draws them all again, and replaces any you changed by hand.
- The game does not work if you open `index.html` by double-clicking it, because browsers block it from reading its lists that way. Use a preview address or the online site.
- Do not change the order of the grape questions (`grape1` to `grape12`) in `js/words.js`. Saved answers and wishes use those numbers.
- To change the light of each season, edit `SEASONS` in `js/sala3d-room.js`. To make the dark sala lighter or darker, edit `DARK_MODE` just below it. The dark colors of the other pages are in `css/dark.css`. The glow and colors are in `js/sala3d-shader.js`. The chairs, ball and fireflies are in `js/sala3d-play.js`. What you see through the windows is in `js/sala3d-outside.js`, and what is inside the cabinets is in `js/sala3d-cabinets.js`.
- The 3D house, dog and yard are in `js/sala3d-yard.js`. The length of the flight to the house is `FLIGHT` in `js/entrance.js` (2600 = 2.6 seconds). People without 3D, or with animations off, see a picture of the house instead, `assets/house-3d.webp`. The sala is only in 3D, so a device without 3D gets a list of everything in the house. If you change the house, that picture needs to be made again.
- To change how fast people walk in the 3D sala, change `SPEED` at the top of `js/sala3d.js`. The furniture is in `js/sala3d-room.js`.
- Do not edit `js/lib/three.min.js`. It is Three.js, the free 3D engine (MIT license). Keep its license note.
- To replace a drawing, save the new one with the same file name in `assets`.
- Test on your computer first, then upload.
