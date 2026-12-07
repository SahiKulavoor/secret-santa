# 🎁 Kohinoor 102 Secret Santa

A small web app for our Secret Santa. Everyone opens the same link, selects their name, draws who they're buying for, and adds a wishlist. Everyone sees the same thing live, and **nobody can see who drew whom.**

- **Hosting:** GitHub Pages (free)
- **Sync and privacy:** Firebase Firestore with anonymous sign-in (free Spark plan, no card needed)
- **Set up in advance:** names, budget and an optional note are all set in [`src/lib/config.js`](src/lib/config.js). There's no setup screen, no PIN and no organizer login.
- **Built with:** Vite + React, Tailwind, Motion, Vaul and Sonner. Every push to `main` builds the site and publishes it to Pages ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)).

---

## How it works

0. **Answer the question on the front door** (which chips are Zara's favourite?). The right answer opens the door into the room; one scroll then glides the camera down onto the Santa scroll on the table.
1. **Tap your name tag** and confirm it's you. Your name is then locked to that phone and browser, which is what stops anyone else from opening your draw.
2. Tap **Draw a name**. You can never get yourself (or anyone listed with you under `exclusions`). The draw always finishes: nobody is left with only their own name.
3. Your result is hidden under **gold foil you scratch off** (or tap to reveal) so nobody sees it over your shoulder.
4. On the **Wishlists** tab, add up to **5 gift ideas** (with optional links, plus sizes, likes and dislikes). Everyone can see everyone's wishlist, and they update live.
5. The **Everyone** board shows who has joined and drawn, but never who got whom.

Everything happens on a Santa scroll on the table, and the group photos are polaroids laid around it (on phones, above and below it, plus a swipeable stack on the scroll) that you can tap to enlarge. The photos live in [`public/photos/`](public/photos) (with small copies in `thumbs/`), and their list and captions are in [`src/lib/photos.js`](src/lib/photos.js). The camera film and stills are in [`public/assets/sw/`](public/assets/sw).

> **Tell everyone:** open the link in the same phone and browser every time. On Instagram or Snapchat, tap "Open in browser" first.

---

## One-time setup (about 10 minutes)

> **Steps 1 and 2 are already done.** The Firebase project is `kohinoor102-santa`: Firestore is in `asia-south1` (Mumbai), the rules are published, anonymous sign-in is on and `src/lib/config.js` is filled in. Step 3 is done too: the site is live on GitHub Pages. If you ever edit `firestore.rules`, publish it again with `firebase deploy --only firestore:rules` (or paste it into the console as in step 1.4).

### 1. Create the Firebase project
1. Go to <https://console.firebase.google.com> → **Create a project** (Google Analytics can be turned off).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save.**
3. **Build → Firestore Database → Create database.** Pick a location close to you (e.g. `asia-south1 (Mumbai)`) and start in **production mode**.
4. Open the **Rules** tab, delete what's there, paste the whole of [`firestore.rules`](firestore.rules) and click **Publish**.

### 2. Connect the app to Firebase
1. In Firebase, click **⚙ Project settings → General → Your apps → `</>` (Web)**. Register an app with any nickname and skip Firebase Hosting.
2. Copy the values from the `firebaseConfig` it shows into the `firebase: { ... }` section of [`src/lib/config.js`](src/lib/config.js).
3. While you're in `config.js`, check the `budget` and, if you want, add a `note` or `exclusions` (couples who shouldn't draw each other).

> The Firebase `apiKey` is **meant to be public**. It isn't a password. The security rules are what protect the data.

### 3. Put it on GitHub Pages
1. Create a new **public** repository on GitHub, e.g. `secret-santa`.
2. Push this project to it (the `.github/workflows/pages.yml` workflow comes with it).
3. In the repo, go to **Settings → Pages → Build and deployment → Source: GitHub Actions.**
4. Every push to `main` now builds and publishes the site. After a minute or two it's live at `https://YOUR-USERNAME.github.io/secret-santa/`.
5. Back in Firebase, go to **Authentication → Settings → Authorized domains → Add domain** and add `YOUR-USERNAME.github.io`.
6. Send the link to the group chat. 🎄

---

## Changing things (all in `src/lib/config.js`)

| Want to… | Do this |
|---|---|
| Change names | Edit `participants`, **before anyone draws**. |
| Change names after people drew, or redo the whole draw | Edit `participants` if needed, **and** change `eventId` (e.g. `"kohinoor102-2026-v4"`). Everyone starts fresh: they re-select their name, draw again and re-add their wishlist. |
| Change the budget or note | Edit `budget` / `note`. Safe at any time. |
| Keep couples apart | Add pairs to `exclusions`, e.g. `[["Sahil", "Ashley"]]`, before anyone draws. |
| Next year | Change `eventId` (e.g. `"kohinoor102-2027"`). |

Edit on GitHub by clicking the file → ✏️ → **Commit changes**. The workflow rebuilds the site, which updates within a minute or two (watch it under the **Actions** tab).

## If someone gets locked out

This happens if someone switched phone or browser, cleared their browser data, or someone else picked their name by mistake.

1. Firebase console → **Firestore Database → Data → `events` → `kohinoor102-2026-v3` → `claims`**.
2. Delete the document with that person's name (e.g. `sahil`).
3. They select their name again on their phone. **Their draw is kept**, so they see the same person as before.

If someone else picked their name *and drew* with it, that person has seen the result. Change `eventId` to redo the draw for everyone.

---

## Privacy: what's protected

These are enforced by the Firestore security rules, not just hidden in the page:
- A draw result can only be read by the phone/browser that drew it. Nobody can read or list other people's results through the app.
- A name can be claimed only once. Nobody can take it over from another device.
- You can't draw yourself, draw a name that's already taken, draw twice, draw for someone else, or change your result.
- Everyone can read all wishlists, but only you can edit yours, and it holds at most 5 ideas.

These rules were tested against the Firebase emulator (34 checks, all passing).

**Honest limits** (fine for friends, but good to know):
- **Whoever owns the Firebase project can see every draw in the Firebase console.** If that's you and you want to be surprised too, don't open the `assignments` collection.
- Without a PIN, whoever selects a name first owns it. So someone could pick your name before you do. You'd notice straight away ("already taken"), and the fix is above.
- Two people can end up drawing each other (A→B and B→A). It's random.

## Trying it locally

Install once with `npm install`, then run `npm run dev` and open <http://127.0.0.1:5175>. `npm run build` makes the production files in `dist/`.

With `apiKey` empty in `src/lib/config.js`, the site runs in **demo mode**: data stays in your browser only. Each browser counts as one person (like the real site), so use a private window or another browser to play a second person. **Don't commit an empty `apiKey`**: the live site would switch to demo mode too.
