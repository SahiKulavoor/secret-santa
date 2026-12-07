# 🎁 Kohinoor 102 Secret Santa

A small web app for our Secret Santa. Everyone opens the same link, selects their name, draws who they're buying for, and adds a wishlist. Everyone sees the same thing live, and **nobody can see who drew whom.**

- **Hosting:** GitHub Pages (free)
- **Sync and privacy:** Firebase Firestore with anonymous sign-in (free Spark plan, no card needed)
- **Set up in advance:** names, budget and an optional note are all set in [`config.js`](config.js). There's no setup screen, no PIN and no organizer login.

---

## How it works

1. **Select your name** from the dropdown and confirm it's you. Your name is then locked to that phone and browser, which is what stops anyone else from opening your draw.
2. Tap **Draw a name**. You can never get yourself (or anyone listed with you under `exclusions`). The draw always finishes: nobody is left with only their own name.
3. Your result is hidden behind **"Tap to reveal"** so nobody sees it over your shoulder.
4. On the **Wishlists** tab, add up to **5 gift ideas** (with optional links, plus sizes, likes and dislikes). Everyone can see everyone's wishlist, and they update live.
5. The **Everyone** board shows who has joined and drawn, but never who got whom.

The page is a table by the fireplace. Everything happens on a Santa scroll, and the group photos are polaroids around it that you can tap to enlarge. To change the photos or their (hidden, screen-reader-only) captions, edit [`photos.js`](photos.js).

> **Tell everyone:** open the link in the same phone and browser every time. On Instagram or Snapchat, tap "Open in browser" first.

---

## One-time setup (about 10 minutes)

> **Steps 1 and 2 are already done.** The Firebase project is `kohinoor102-santa`: Firestore is in `asia-south1` (Mumbai), the rules are published, anonymous sign-in is on and `config.js` is filled in. Only step 3 (GitHub Pages) is left. If you ever edit `firestore.rules`, publish it again with `firebase deploy --only firestore:rules` (or paste it into the console as in step 1.4).

### 1. Create the Firebase project
1. Go to <https://console.firebase.google.com> → **Create a project** (Google Analytics can be turned off).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save.**
3. **Build → Firestore Database → Create database.** Pick a location close to you (e.g. `asia-south1 (Mumbai)`) and start in **production mode**.
4. Open the **Rules** tab, delete what's there, paste the whole of [`firestore.rules`](firestore.rules) and click **Publish**.

### 2. Connect the app to Firebase
1. In Firebase, click **⚙ Project settings → General → Your apps → `</>` (Web)**. Register an app with any nickname and skip Firebase Hosting.
2. Copy the values from the `firebaseConfig` it shows into the `firebase: { ... }` section of [`config.js`](config.js).
3. While you're in `config.js`, check the `budget` and, if you want, add a `note` or `exclusions` (couples who shouldn't draw each other).

> The Firebase `apiKey` is **meant to be public**. It isn't a password. The security rules are what protect the data.

### 3. Put it on GitHub Pages
1. Create a new **public** repository on GitHub, e.g. `secret-santa`.
2. Upload everything in this folder to it: `index.html`, `styles.css`, `app.js`, `store.js`, `draw.js`, `scene.js`, `decor.js`, `fx.js`, `photos.js`, `config.js`, `firestore.rules`, `README.md`, and the `photos/` and `assets/` folders (drag the folders in too).
3. In the repo, go to **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save.**
4. After about a minute it's live at `https://YOUR-USERNAME.github.io/secret-santa/`.
5. Back in Firebase, go to **Authentication → Settings → Authorized domains → Add domain** and add `YOUR-USERNAME.github.io`.
6. Send the link to the group chat. 🎄

---

## Changing things (all in `config.js`)

| Want to… | Do this |
|---|---|
| Change names | Edit `participants`, **before anyone draws**. |
| Change names after people drew, or redo the whole draw | Edit `participants` if needed, **and** change `eventId` (e.g. `"kohinoor102-2026-v3"`). Everyone starts fresh: they re-select their name, draw again and re-add their wishlist. |
| Change the budget or note | Edit `budget` / `note`. Safe at any time. |
| Keep couples apart | Add pairs to `exclusions`, e.g. `[["Sahil", "Ashley"]]`, before anyone draws. |
| Next year | Change `eventId` (e.g. `"kohinoor102-2027"`). |

Edit on GitHub by clicking the file → ✏️ → **Commit changes**. The site updates within a minute or two.

## If someone gets locked out

This happens if someone switched phone or browser, cleared their browser data, or someone else picked their name by mistake.

1. Firebase console → **Firestore Database → Data → `events` → `kohinoor102-2026-v2` → `claims`**.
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

With `apiKey` empty in `config.js`, the site runs in **demo mode**: data stays in your browser only. Each browser counts as one person (like the real site), so use a private window or another browser to play a second person. Serve the folder (e.g. `python -m http.server`) and open `http://localhost:8000`.
