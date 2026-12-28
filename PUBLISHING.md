# How to put "Oh, Tapos?" online for free

You need a free account on **GitHub** or **Netlify**. Pick one. You do not need both.

## Before you start

**1. Make a clean folder.** Only these four things go online:

- `index.html`
- the `css` folder
- the `js` folder
- the `assets` folder

Make a new folder called `OhTapos-publish` somewhere else, such as your Desktop, and copy those four things into it. This keeps your planning documents, `reference` images and `old-design` folder private. `README.md` and the `docs` folder are the front page of your project on GitHub, so add them if you use GitHub. The `tools` folder is only for redrawing the game icons, so it can stay home too. So can the `google` folder: its code runs in your Google account, not on the site.

**2. Connect Google.** Follow `google/SETUP.md`, so people can share posts. Until then, every post stays in one browser, and the site says it is in test mode.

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
9. Still in **Settings → Pages**, tick **Enforce HTTPS**. Visitors then get the safe `https://` address and no "Not secure" warning. If the box is gray, wait a while and refresh.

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

- [ ] The "Test mode" note is gone from the yard.
- [ ] Plant something on your phone, and see it on your computer. Then take it back.
- [ ] A post with a bad word or a link is turned away.
- [ ] After planting, "My plants" shows your resolution (`G` on a computer), and you can take it back from there.
- [ ] In the yard, the menu (`Esc` on a computer) has "Read as a list", with everyone's resolutions.
- [ ] If you changed `Code.gs`: `node tools/test-code.js` says "Everything works."
- [ ] After sealing a letter, the site offers to save a copy.
- [ ] The letter page does not ask for an email address. (Letters by email are paused, see `google/SETUP.md`.)
- [ ] "Take it back" and "Report" ask first. After 3 reports a post hides, and you get an email.
- [ ] You know how to delete a post in the Sheet (see `google/SETUP.md`).
- [ ] The site opens on a real Android phone and a real iPhone.
- [ ] You can plant a resolution in the yard, with a name and without one.
- [ ] You can write, seal and delete a letter that is kept in the browser.
- [ ] The three fonts are free for websites. Keep their `LICENSE-...txt` files in `assets/fonts`, and upload those too. If you add another font later, check that its license allows websites.
- [ ] On the first page, scrolling takes you into the house and lands you in the 3D sala. Try this on a real phone.
- [ ] The 3D sala: on a phone, the joystick walks and dragging looks around. On a computer, there is no cursor: moving the mouse looks around, one click opens what the dot points at, `Space` jumps, and `Esc` opens the settings. Tap a chair to sit, and walk to stand up.
- [ ] On a computer, the mouse stays inside the site while you walk. `Esc` opens the settings and gives the cursor back. After `Alt`+`Tab`, one click or key holds it again.
- [ ] Walking up to a thing turns its green outline yellow and shows its name. Cabinets and drawers have no outline, but still open. Tapping the thing opens it.
- [ ] The cat in the sala: tap to pet it, and drag it onto the table. You never get stuck on it.
- [ ] **Furniture**, top right (or the `F` key): you can drag the table, rotate it and press **Done**, and it is still there after refreshing. **Put everything back** undoes it.
- [ ] In the yard, the **Plant yours** button is always on the screen. On a computer, `P` opens it too.
- [ ] The first page shows how many people are here now and how many came. On your own computer it only reads the numbers. (It shows nothing until you update the script: see "The visitor counter" in `google/SETUP.md`.)
- [ ] The yard is in 3D. You can walk, tap a sign to read it, and see your own plant grow after you plant it.
- [ ] After loading, the house waits far away until the first click or tap, because browsers allow no sound before it. Then the zoom starts together with the wind. The wind is there again when you walk through the door.
- [ ] The copyright words on the About page (in `js/words.js`) and in `LICENSE.md` say what you want. You can put your own name there.
- [ ] The music starts right after the flight, and is already playing when you enter the sala (after a tap or a key, as browsers ask). The note in the corner turns it off, and it stays off after refreshing.
- [ ] Handaang Any-any: the **Clue** button gives a hint without giving away the whole answer.
- [ ] The two cabinets and the drawer open, with something different inside each time. The window takes you to the yard.
- [ ] Refreshing the page goes back to the front of the house.
- [ ] The small lamp in the corner turns dark mode on and off. In the 3D sala, the lights go out. After refreshing the page, your choice is still there.
- [ ] In the sala, every thing opens its page, and **Back to the sala** brings you back.
- [ ] Handaang Any-any: on a real phone, tap two things and drag two things. Tita + Inaanak should make May Jowa Ka Na Ba?. After closing and opening the browser, your discoveries are still there.
- [ ] Handaang Any-any: **Share** on a card works on a phone. The picture shows your name and a QR code. Scan the code with another phone: it must open your site.
- [ ] The QR code uses the address the site is opened from. If your address is not `justin-aran.github.io/TinyYear`, also change `SITE_ADDRESS` at the top of `js/picture.js`. That one is only used for pictures made on your own computer.
- [ ] Videoke: a song plays, and **Open on YouTube** works. Song owners can remove a video or stop it from playing on other sites, so check the songbook now and then. The list is at the top of `js/games.js`.
- [ ] Filipino vocal stims: listen to all 5 on a real phone. To add one, put a `.wav` in `assets/stims`, add it to `STIMS` in `js/sounds.js`, and its words to `js/words.js`. Check that an iPhone in silent mode behaves the way you expect.
- [ ] Handaang Any-any: after two mixes somebody knocks. Open the door, serve them, and find them in the guest book in the collection.
- [ ] The grapes: after all 12, it says who you are at a handaan, with a picture. The people are in `WHO` in `js/games.js`.
- [ ] The yard: the big sign says "Garden of 2027 Resolutions", and bees fly between the plants. Change the year in `gardenSign` in `js/words.js`.
- [ ] Handaang Any-any: things make sounds when you put them on the bilao, and the speaker button turns them off.
- [ ] Handaang Any-any: **Save picture** works on a phone too. If a browser blocks the download, the picture is on the screen: press and hold it to save it.
- [ ] On the About page, **Stop animations** stops all movement, and **Play animations** brings it back.
- [ ] On the About page, **Save a copy** downloads a file, and **Restore a copy** brings it back. Try this on the iPhone too.
- [ ] Adding `?today=2027-12-01` to the online address does **nothing**. It only works on your own computer.

## Keeping it safe

- Turn on two-step sign-in for GitHub (or Netlify) and for the Google account. Someone who gets into one of those can change your site or read waiting letters. This matters more than anything in the code.
- Never put a password in any file of this project. Everything in a public repository can be read by everyone, and older versions stay readable after you delete something.
- If the site ever looks wrong, open the repository on GitHub, click **Commits**, and look for a change you did not make. Older versions are all still there.
- Read "Keeping it safe" in `google/SETUP.md` for the posts and letters.

## Rules for changing the site after launch

- Do not change `"tiny-year"` at the top of `js/storage.js`, even though the site has a new name. People would lose sight of their saved data.
- All the words on the site are in `js/words.js`.
- Do not rename `sampaguita`, `kalamansi` or `gumamela` in the code. Planted resolutions use those names. You can change the words people see.
- Handaang Any-any: the things are in `assets/data/elements.json` and the combos are in `assets/data/recipes.json`. You can change a `name`, a `line` or a `rarity`. Do not change an `id` after launch, because saved discoveries use it.
- In `recipes.json`, `mix` lists the pairs that make a result, `group` is its chapter in the collection, and `as` is the thing it acts like when it is mixed again. For pairs that are not listed there, `assets/data/usual.json` says what usually comes out. If you add a new thing to `elements.json`, give it a line in `usual.json` too, and list its pairs.
- The game icons are in `assets/icons`, and each file is named after its `id`. `node tools/draw-icons.js` draws them all again, and replaces any you changed by hand.
- The game does not work if you open `index.html` by double-clicking it, because browsers block it from reading its lists that way. Use a preview address or the online site.
- Do not change the order of the grape questions (`grape1` to `grape12`) in `js/words.js`. Saved answers and wishes use those numbers.
- To change the light of each season, edit `SEASONS` in `js/sala3d-room.js`. To make the dark sala lighter or darker, edit `DARK_MODE` just below it. The dark colors of the other pages are in `css/dark.css`. The glow and colors are in `js/sala3d-shader.js`. The chairs, ball and fireflies are in `js/sala3d-play.js`. What you see through the windows is in `js/sala3d-outside.js`, and what is inside the cabinets is in `js/sala3d-cabinets.js`.
- The 3D house, dog and yard are in `js/sala3d-yard.js`. The length of the flight to the house is `FLIGHT` in `js/entrance.js` (2600 = 2.6 seconds). People without 3D, or with animations off, see a picture of the house instead, `assets/house-3d.webp`. The sala is only in 3D, so a device without 3D gets a list of everything in the house. If you change the house, that picture needs to be made again.
- The background music is made by `js/music-band.js` and `js/music.js`. `LOUD` near the top is how loud everything is, `TALK` is how loud the people are, and `SPEED` in `js/music-band.js` is how fast the tune goes.
- The line with `Content-Security-Policy` at the top of `index.html` lists the only places the site may load things from. If you add something from another website later and it does not show up, that line is the reason.
- To change how fast people walk, change `SPEED` (sala) or `SPEED_YARD` (yard) in `js/sala3d.js`. The cat is in `js/sala3d-cat.js`, and the plants and signs of the yard are in `js/sala3d-garden.js`. The furniture is in `js/sala3d-room.js`.
- Do not edit `js/lib/three.min.js`. It is Three.js, the free 3D engine (MIT license). Keep its license note.
- To replace a drawing, save the new one with the same file name in `assets`.
- Test on your computer first, then upload.
