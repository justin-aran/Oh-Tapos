# Connect sharing and letters to your Google account

Until you do this, the site works in **test mode**: posts stay in one browser, and letters cannot be emailed. After it, everyone sees the same posts. It is free and takes about 15 minutes. Do it on a computer.

## Letters by email are paused

Anyone could type a stranger's address, and the letter would come from your Gmail. So for now letters stay in the writer's own browser, and open there on the day they picked. Letters that were already waiting in the Sheet still go out.

To bring email back, change `EMAIL_LETTERS` to `true` in `js/share.js` and `LETTERS_BY_EMAIL` to `true` in `google/Code.gs`, then follow "If you change Code.gs later" below. The parts about email in this guide are for then.

## Before you start: which Google account?

**Letters are sent from the Gmail address of the account you use here, and people who get a letter will see that address.** If you do not want strangers to see your own address, make a new Gmail account just for the site and use it for every step below.

## Part 1: Make the Sheet and add the code

1. Sign in to that account and open https://sheets.new. Name the Sheet, for example `Oh tapos posts`. Do not share it with anyone: letters wait inside it.
2. In the menu, click **Extensions**, then **Apps Script**. A code page opens in a new tab.
3. Delete everything in the big box. Open `google/Code.gs` from this folder in Notepad, copy all of it, and paste it into the box.
4. Click the save icon (or press `Ctrl+S`).

## Part 2: Turn it on

1. At the top, in the list beside **Debug**, choose **setUp**. Then click **Run**.
2. Google asks for permission. Click **Review permissions** and choose your account.
3. You will probably see **Google hasn't verified this app**. That is normal here, because the "app" is the code you just pasted. Click **Advanced**, then **Go to ... (unsafe)**, then allow it. It asks for your Sheets, sending email, and running on a timer.
4. Go back to the Sheet. It now has three new pages: **Posts**, **Letters** and **Posts copy**.

## Part 3: Get your address

1. On the code page, click **Deploy**, then **New deployment**.
2. Click the gear icon and choose **Web app**.
3. Set **Execute as** to **Me**, and **Who has access** to **Anyone**. (Not "Anyone with Google account", or visitors would have to sign in.)
4. Click **Deploy**, then copy the **Web app URL**. It ends with `/exec`.

## Part 4: Put the address in the site

1. Open `js/share.js` in Notepad. Near the top, find this line:

   ```
   const SHARE_ADDRESS = "";
   ```

2. Paste your address between the quotes, and save:

   ```
   const SHARE_ADDRESS = "https://script.google.com/macros/s/.../exec";
   ```

3. Open the site. The "Test mode" note is gone. Post something, then look at the Sheet: it is on the **Posts** page.

The address is not a password. It is normal that people can see it in the site's code.

## The visitor counter

The first page of the site shows how many people came and how many are there right now. `Code.gs` counts them.

- **If you connected the site before the counter existed:** open your code page (in the Sheet: **Extensions**, then **Apps Script**), replace everything with the new `google/Code.gs`, save, then follow "If you change Code.gs later" below. If you had changed something in the old code, like `BAD_WORDS` or `NO_LETTERS_TO`, copy that over first. You do not need to run **setUp** again.
- A **Visitors** page appears in the Sheet after the first new visitor, with the number of new people each day.
- It counts browsers, so one person with a phone and a laptop is two visitors. "Here now" means the site was on their screen in the last minute or two.
- Opening the site on your own computer (`localhost`) shows the numbers but adds nothing.

## Looking after the posts

| To do this | Do this in the Sheet, on the Posts page |
|---|---|
| Delete a post | Right-click its row number, then **Delete row** |
| Hide a post but keep it | Type `yes` in its **Hidden** cell |
| Keep a post that people report unfairly | Type `keep` in its **Hidden** cell |

A post hides by itself after 3 different visitors report it, and you get an email that says which one. Changes you make can take a few minutes to show on the site. Please do not change the titles in the first row or the order of the columns.

Bad words, links, email addresses and phone numbers are turned away. The list of words is at the top of `Code.gs`. No filter catches everything, so look at the Sheet often, above all in the first days.

## Keeping it safe

- **Protect the Google account.** Whoever gets into it can read every waiting letter. Use a long password that you use nowhere else, and turn on **2-Step Verification** at https://myaccount.google.com/security.
- **Never share the Sheet**, not even "view only".
- **The limits are at the top of `Code.gs`:** 500 posts an hour, 3,000 posts a day, 80 new letters a day, 80 letters arriving on the same day, and 8,000 posts altogether. They stop a robot from filling your Sheet. If the site says it is busy and the posts look real, raise the numbers.
- **Reports can hide at most 20 posts a day,** so nobody can empty the yard by pretending to be many people. If you get a lot of reports, look at the **Reports** column and decide yourself.
- **If someone does not want letters,** add their address to `NO_LETTERS_TO` near the top of `Code.gs`.
- **Once a week, all posts are copied** to the page **Posts copy**. If a day goes wrong, you can copy them back from there. For older versions, use **File**, then **Version history**.
- **If the site is attacked,** archive the deployment (see "To stop everything" below). Everything you have stays in the Sheet.

People do not sign in on this site, so nothing can keep out a determined person completely. The limits keep the damage small, and you can always undo it.

## If you change Code.gs later

Saving is not enough. Click **Deploy**, **Manage deployments**, the pencil icon, then set **Version** to **New version** and click **Deploy**. This keeps the same address. (**New deployment** would make a different one.)

## Good to know

- **Letters:** a free Gmail account can email about 100 people a day from code like this. If more are due, the rest go out the next day. Google can change this limit: https://developers.google.com/apps-script/guides/services/quotas
- **When letters leave:** after 7 in the morning, Philippine time, on the chosen day. Each one is erased from the Sheet once it is sent.
- **Privacy:** you could read the letters that are waiting, and the site tells people so. Please do not read them.
- **A letter that failed:** after a few tries, the **State** cell in its row says so.
- **To stop everything:** **Deploy**, **Manage deployments**, then **Archive**. The site then says that posts could not load.
- Google sometimes moves or renames its buttons, so a step may look a little different.
