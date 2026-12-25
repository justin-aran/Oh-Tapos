# Tiny Year: design concept (draft)

Nothing here is final. It is a starting guide for the first screens.

## 1. The big idea

**Your Tiny Year is a small Filipino home with a bakuran (yard).**
Each resolution is a plant. It grows when you check in. A pet keeps you company.

The feeling: warm, playful, "nasa bahay ka lang".

## 2. Mixing art styles

Mixing works if **each style has one job**.

| Style | Used for | When |
| --- | --- | --- |
| Flat cartoon, brown outlines | Screens, buttons, house, rooms | First version |
| Pixel art | Plants, pet, garden moments | First version |
| Soft 3D | Reward icons: fruits, coins, gifts | First version, ready-made icons |
| Anime-style illustration | Letter opening, Year Wrap | Later |

Rules that keep it from looking messy:
- One color palette for everything.
- Never mix two styles inside one object.
- At most two styles stand out on one screen.

## 3. What to borrow from your references

Borrow the layout ideas only. Draw your own characters and art.

| Reference | Borrow | Use it on |
| --- | --- | --- |
| Pet care room | Pet in the middle, tabs at the bottom | Home |
| Pixel cat handheld | Scene on top, controls below | Check-in |
| Dress-up screen | Category tabs and item grid | Customize |
| Boba shop home | Big title, one large button, shop front | Welcome |

## 4. Filipino touches

| Touch | Where it appears |
| --- | --- |
| Bahay kubo or a simple Pinoy house | The home you build |
| Capiz windows | Window and card frames |
| Banig weave pattern | Card and menu backgrounds |
| Parol | Welcome screen, Christmas season |
| Aspin or puspin pet | Your companion |
| Sampaguita, kalamansi, gumamela | Plants to choose from |
| Sari-sari store | Free item shop for customizing |
| Torotot, fireworks, polka dots | New Year screen and celebrations |

### Signature feature: the 12 round fruits

Many families put 12 round fruits on the Media Noche table, often seen as one for each month.

**Check in at least once in a month and you earn that month's fruit.** By December you see your basket. A missed month leaves an empty spot, with no scolding.

## 5. Look and feel

| Role | Color |
| --- | --- |
| Background cream | `#FFF3DC` |
| Outline and text brown | `#6B4433` |
| Leaf green | `#CFE3B0` |
| Sky blue | `#8FD8E8` |
| Coral accent | `#FF8A70` |
| Mango yellow (main button) | `#FFC247` |

Fonts (Google Fonts): **Fredoka** for headings, **Nunito** for text, **Pixelify Sans** for small pixel labels.

## 6. First screens

### Welcome
```
+---------------------------+
|                  EN | FIL |
|   (parol)        (parol)  |
|        TINY YEAR          |
|  What will your 2027 grow?|
|     [ house + aspin ]     |
|       [  START  ]         |
+---------------------------+
```

### Home
```
+---------------------------+
| My home          fruits 1 |
|  [ capiz window, sky ]    |
|   plant    pet    plant   |
|  ------ bakuran --------  |
| Read 10 pages   [ Done! ] |
| Walk 3x a week  [ Done! ] |
| [Home] [Add] [Letter]     |
+---------------------------+
```

### Add resolution
```
+---------------------------+
| <  New resolution         |
| What do you want to do?   |
| [_______________________] |
| Your first small step?    |
| [_______________________] |
| Pick a plant:  o  o  o    |
|       [  PLANT IT  ]      |
+---------------------------+
```

### Customize (later)
Tabs: **House, Pet, Plants, Decor**. Items unlock through check-ins, not money.

## 7. English and Filipino text

| English | Filipino |
| --- | --- |
| Start | Magsimula |
| My home | Aking bahay |
| Add a resolution | Magdagdag ng layunin |
| I did it! | Nagawa ko! |
| My letter | Aking liham |

## 8. Free resources to check

| Resource | What it helps with | License note |
| --- | --- | --- |
| [Piskel](https://github.com/piskelapp/piskel) | Draw pixel plants and pets | Apache 2.0 |
| [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) | 3D fruit and reward icons | MIT |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) | Fireworks and confetti | ISC |
| [NES.css](https://github.com/nostalgic-css/NES.css) | Pixel buttons and boxes, use sparingly | Code is MIT |
| [DiceBear](https://github.com/dicebear/dicebear) | Profile avatars, if wanted | Code MIT; each art style has its own |
| [LPC Revised](https://github.com/ElizaWy/LPC) | Ready pixel game art | Creative Commons; read the credit terms |

I did not find a ready Filipino art set on GitHub. Expect to draw the house, parol and pets yourself. There is a [Filipino food pixel pack on itch.io](https://itch.io/event/3675078) ("Kain Na!"); check its license before using it.

## 9. Build order for one person

1. Welcome, Home and Add resolution in flat cartoon.
2. Three plants with three growth stages each, in pixel art.
3. One pet with one idle pose.
4. The 12 fruits.
5. Later: customizing, anime illustrations, Year Wrap.
