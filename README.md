<div align="center">

# Oh, Tapos?

**Filipino for "So, what's next?"**

*A small bahay kubo on the internet, where the New Year never quite ends.*

![The sala: a warm wooden room with a table, a capiz lamp, a parol and grapes under the table](docs/sala.jpg)

</div>

The gate is open and the dog has already seen you. Leave your tsinelas by the door and come in.

There is a bilao on the table, a videoke machine that scores everyone too kindly, and a cat who will let you carry it. Someone is playing the ukulele, someone else is whistling along. In the next room people are talking, but you can never quite make out what they say. It is probably about you.

## What is in the house

| Go to | And you can |
|---|---|
| **The bilao** | Play **Handaang Any-any**: mix two things and see what happens |
| **The window** | Step out into the yard and plant a resolution beside everyone else's |
| **Under the table** | Eat 12 grapes, play Never Have I Ever, and find out who you are at every handaan |
| **The videoke** | Pick a song from the songbook and get your score |
| **The radio** | Play the **Filipino vocal stims** you cannot stop saying |
| **The calendar** | Read about a Filipino tradition for every month |
| **The letter** | Write to someone, or to yourself, for a day in the future |
| **The picture on the wall** | Meet the one who made this place |
| **The cat** | Pet it. Pick it up. Put it on the table. It does not mind |

## Handaang Any-any

*What do you get when you mix a Tita with a Tupperware?*

![Handaang Any-any: two places on a woven bilao, and a tray of Filipino people, food and things](docs/handaan.jpg)

You start with 20 things every Filipino party has. Mix any two of them.

- **Every pair gives you something.** There are 288 things to find: sayings, dishes, habits, and people you are probably related to.
- **What you find can be mixed again.**
- **One secret is above all the others.** Only one pair makes it. That is the goal.
- **Somebody's at the door.** While you play, guests knock and ask for something. Tita is leaving and the food is such a waste. Mix something for them, and see who ends up in your guest book. There are 24.
- **Everything makes a sound.** Tita says "ay!", the jeepney honks, the pancit gets slurped. The speaker button beside the bilao turns the sounds off.
- **Stuck? Ask Lola.** She knows one you can already make. She starts with a riddle, and she tells you more if you beg.

We will not spoil any of them here. Lola would know.

## The yard

![The yard: a bamboo house, a stone path, and plants with wooden signs](docs/yard.jpg)

Everyone who visits can plant a resolution. It starts as a sprout, and grows as the days go by. Walk between them, read the signs, and pet the dog.

## Finding your way

| | Phone | Computer |
|---|---|---|
| Walk | The egg, bottom left | `W` `A` `S` `D` or the arrow keys |
| Look around | Drag | Click once, then move the mouse, or a finger on the trackpad. The arrow keys `←` `→` turn you too |
| Open something | Tap it | Point the dot at it and click once (left or right button), or press `E` |
| Sit on a chair | Tap it. Walk to stand up | Click it once. Walk to stand up |
| Jump | Only on computers | `Space` |
| Carry the cat | Drag it | Hold the button on it, or press `C` near it |
| Lights and music | The lamp and the note, top right | `L` and `M` |
| Move the furniture | **Furniture**, top right | `F` |
| Settings | **Menu**, bottom right | `Esc` |

### Make the sala yours

Press **Furniture** and the cursor comes back. Drag the table, the videoke, the radio, the chairs or the plants anywhere there is room. Tap a piece first, then use the two **Rotate** buttons (or `R`). Press **Done** when you like it. Your sala stays that way in your browser, and **Put everything back** undoes it all.

If you turn too fast or too slowly, change **Looking speed** in the settings. They also have a shortcut to every part of the house, switches for the animations and the step sounds, and the list of controls. If a device cannot show 3D, it gets a simple list of the whole house instead.

## Run it yourself

There is nothing to install or build. It is HTML, CSS and JavaScript. The browser only needs a small local server, for example:

```
python -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` by double-clicking does not work, because browsers block the game from reading its lists that way.

To put it online for free, read [PUBLISHING.md](PUBLISHING.md). To let visitors share posts, read [google/SETUP.md](google/SETUP.md). Without that second part, the site runs in test mode and posts stay in your own browser.

## Where things are

```
index.html           every page of the site
css/                 colors, wood, paper and dark mode
js/words.js          all the words, in one place
js/handaan.js        the game
js/picture.js        the pictures people save, and their QR code
js/sala3d*.js        the 3D house, yard, cat and garden
js/sounds.js         the sounds, made by the browser
js/handaan-guests.js the guests who knock while you play
js/handaan-sounds.js the sounds of Handaang Any-any
js/music-band.js     the ukulele, the marimba and the whistling
js/music.js          plays them, with the people in the next room
js/share.js          sends and gets posts
assets/data/         the things you mix and what comes out (spoilers!)
google/              the small helper that keeps posts and counts visitors
tools/               draws the pixel icons again
```

The browser makes almost every sound itself. Only the cat's meow, the vocal stims and the people in Handaang Any-any are recordings.

## Privacy and safety

- There are no accounts or ads. Your discoveries and settings stay in your own browser.
- The visitor counter gives each browser a random number and keeps only totals. It stores no names, places or pages visited.
- What you plant in the yard is public. Please do not post anything private.
- Letters stay in the writer's own browser. Sending them by email is built, but paused.
- Videoke songs play from YouTube, which only loads after you pick one.
- Posts are always shown as plain words, never as code. The page only loads its own files, the owner's Google script and YouTube videos.
- Links, phone numbers and many bad words are turned away. Anyone can report a post.

Found a way to break it? Please tell the owner privately before posting about it.

## Copyright

© 2026 Oh, Tapos? All rights reserved. You can read the code and share the link, but please ask before copying it. The details are in [LICENSE.md](LICENSE.md).

## Thanks

- [Three.js](https://threejs.org) draws the 3D house (MIT license).
- The fonts are Yeseva One, Londrina Solid and Inter, all free under the SIL Open Font License.
- The house, icons, music and sounds were made for this site. The cat's meow and the voices in the game are from Mixkit.

<div align="center">

*Kain na. May natira pang shanghai.*
(Come and eat. There is still some shanghai left.)

</div>
