# How to put Tiny Year online for free

You need a free account on **GitHub** or **Netlify**. Pick one. You do not need both.

## Before you start

**1. Make a clean folder.** Only these four things go online:

- `index.html`
- the `css` folder
- the `js` folder
- the `assets` folder

Make a new folder called `TinyYear-publish` somewhere else, such as your Desktop, and copy those four things into it. This keeps your planning documents, `reference` images and `old-design` folder private. The `tools` folder is only for redrawing the game icons, so it can stay home too.

**2. Choose your web address carefully.** People's resolutions and letters are saved for one exact address. If you move the site to a new address later, everyone starts empty, and their old data stays behind at the old address. If you plan to buy your own domain, connect it before you share the link.

## Choice A: GitHub Pages

On the free plan, the repository (the project folder on GitHub) must be **public**. Anyone can see your code. They cannot see what visitors write.

1. Sign in at github.com. Click **+** at the top right, then **New repository**.
2. Name it, for example `tiny-year`. Choose **Public**, then click **Create repository**.
3. Click the link **uploading an existing file**.
4. Open `TinyYear-publish`, select the four things inside it, and drag them onto the page. Drag what is inside the folder, not the folder itself.
5. Wait for the upload to finish, then click **Commit changes**.
6. Open **Settings**, then **Pages** in the side menu.
7. Under **Build and deployment**, set **Source** to **Deploy from a branch**. Choose the branch **main** and the folder **/ (root)**, then click **Save**.
8. Wait a few minutes and refresh the page. Your address appears at the top, like `https://YOUR-NAME.github.io/tiny-year/`.

**To update the site later:** open the repository, click **Add file**, then **Upload files**. Drag in the changed files or folders and commit. If you still see the old version after a few minutes, press `Ctrl+F5`.

## Choice B: Netlify

1. Sign in at app.netlify.com.
2. Find the option to add a new project by dragging in a folder. Netlify calls it **Netlify Drop**.
3. Drag the whole `TinyYear-publish` folder onto it.
4. Your address appears, ending in `.netlify.app`. Change the name in the project's settings **before** you share it.

**To update the site later:** open that same project, find the drop area on its page or under **Deploys**, and drag in the whole updated folder. Do not drop it as a new project, because that makes a new address.

Buttons on both sites sometimes move or change names. If a step looks different, check the official help:

- GitHub Pages: https://docs.github.com/en/pages/quickstart
- Netlify Drop: https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/

## Check before sharing the link

- [ ] Someone fluent has read the Filipino text in `js/translations.js`.
- [ ] The site opens on a real Android phone and a real iPhone.
- [ ] You can add a resolution, check in and undo.
- [ ] After closing the browser and opening it again, the resolution is still there.
- [ ] The EN and FIL buttons work on every page.
- [ ] You can write, seal and delete a test letter.
- [ ] The font licenses for Burbank, SF Pro Display and Transcity allow use on a public website. If one does not, change its name in the "Colors and fonts" part at the top of `css/style.css` and leave its files out.
- [ ] On the first page, scrolling takes you into the house and lands you in the 3D sala, without showing the drawn one. Try this on a real phone.
- [ ] The 3D sala: the joystick walks, dragging looks around, and it feels smooth on an older phone too.
- [ ] Walking up to a thing turns its green outline yellow and shows its name. Tapping the thing opens it.
- [ ] Refreshing the page goes back to the front of the house.
- [ ] In the 3D sala, **Menu** then **Simple version** shows the drawn sala, and **Walk around in 3D** goes back.
- [ ] In the sala, every thing opens its page, and **Back to the sala** brings you back.
- [ ] Handaan Alchemy: on a real phone, tap two things and drag two things. Tita + Inaanak should make The Interrogation. After closing and opening the browser, your discoveries are still there.
- [ ] Handaan Alchemy: **Share** on a card works on a phone, and **My resolutions** opens your yard.
- [ ] Videoke: a song plays, and **Open on YouTube** works. Song owners can remove a video or stop it from playing on other sites, so check the songbook now and then. The list is at the top of `js/games.js`.
- [ ] Sounds: listen to all 12 on a real phone. Check that an iPhone in silent mode behaves the way you expect.
- [ ] Story card: **Save picture** and **Share** both work on a phone.
- [ ] On the About page, **Stop animations** stops all movement, and **Play animations** brings it back.
- [ ] On the About page, **Save a copy** downloads a file, and **Restore a copy** brings it back. Try this on the iPhone too.
- [ ] Adding `?today=2027-12-01` to the online address does **nothing**. It only works on your own computer.

## Rules for changing the site after launch

- Do not change `"tiny-year"` at the top of `js/storage.js`. People would lose sight of their saved data.
- Do not rename `sampaguita`, `kalamansi` or `gumamela` in `js/storage.js`. Saved resolutions use those names. You can change the words people see in `js/translations.js`.
- Handaan Alchemy: the things are in `assets/data/elements.json` and the combos are in `assets/data/recipes.json`. You can change a `name`, a `line` or a `rarity`. Do not change an `id` after launch, because saved discoveries use it.
- The game icons are in `assets/icons`, and each file is named after its `id`. `node tools/draw-icons.js` draws them all again, and replaces any you changed by hand.
- The game does not work if you open `index.html` by double-clicking it, because browsers block it from reading its lists that way. Use a preview address or the online site.
- Do not change the order of the grape questions (`grape1` to `grape12`) in `js/translations.js`. Saved answers and wishes use those numbers.
- To change the light of each season, edit `SEASONS` in `js/sala3d-room.js`. The glow and colors are in `js/sala3d-shader.js`. The chairs, ball and fireflies are in `js/sala3d-play.js`.
- The 3D house, dog and yard are in `js/sala3d-yard.js`. The length of the flight to the house is `FLIGHT` in `js/entrance.js` (2600 = 2.6 seconds). People without 3D, or with animations off, see a picture instead, `assets/house-3d.webp`. If you change the house, that picture needs to be made again.
- To change how fast people walk in the 3D sala, change `SPEED` at the top of `js/sala3d.js`. The furniture is in `js/sala3d-room.js`.
- Do not edit `js/lib/three.min.js`. It is Three.js, the free 3D engine (MIT license). Keep its license note.
- To replace a drawing, save the new one with the same file name in `assets`.
- Test on your computer first, then upload.
