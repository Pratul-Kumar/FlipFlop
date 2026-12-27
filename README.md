# Flip Flop City 🎮

> **Wobble. Fall. Get back up. Become a legend.**

A colorful, slapstick physics obstacle-course browser game built with vanilla HTML5 Canvas, ES modules, CSS, and procedural Web Audio API sound effects. Designed to play smoothly on both desktop and mobile browsers, sync saves with Firebase Cloud Save, and deploy straight to Firebase Hosting with zero build step.

## Features

- **Spring-Physics Wobbly Character** — Bean torso lean, bobble head, flailing noodle arms, expressive googly eyes, squash-and-stretch, flip-flops, and bouncy ragdoll tumbles!
- **Meme Disasters & Unreliable City Hazards**
  - **Dramatic Death Cards** — 0.5s grayscale zoom-in freeze-frame with rotating captions (`SKILL ISSUE`, `HE'S COOKED`, `EMOTIONAL DAMAGE`, `BRO THOUGHT HE WAS HIM`, `CLIP THAT`) on hammer launches and wipeouts.
  - **Fake Finish Line** — Cardboard ribbon right before the real finish gate that tips over to reveal `JK — 10 MORE METERS` (right next to a hammer!).
  - **Absurd Props** — Rogue shopping carts, giant pigeon flocks dropping slippery splat puddles, aggressive charging traffic cones, flickering `999ms LAG` platforms, and suspiciously placed banana peels.
  - **Tombstone Markers** — Bot tombstones and persisted player death tombstones with funny epitaphs.
- **Meme SFX Pack (with Mute Toggle)** — Vine Boom on big hits/death cards, cartoon bonk on hammers, rubber duck squeak on trampolines, Windows-style error chime on respawn, sad-yet-triumphant kazoo fanfare on victory, and squeaky boots steps!
- **Chaos Score & Shareable Wipeout Cards** — Chaining hazards (`Hammer Hit → Wall Bounce → Banana Slip`) awards bonus **Clout** coins. Win and fail screens render screenshot-ready summary cards with **Copy Summary** and **Save Card PNG** export.
- **11 Unlockable Outfits & Power-Ups** — Includes *Traffic Cone Head*, *Cardboard Knight*, *Inflatable T-Rex* (extra wobbly springs), *Giant Banana* (2× slip chaos & Clout), and *Cool Guy*, plus **Squeaky Boots** and **Plot Armor Bubble** power-ups!
- **Daily "Cursed City" Modifier** — Rotates daily (*Floor Is Soap*, *Tiny Gravity*, *2× Hammers*, or *Coins Are Bananas*) with a `1.5×` coin bonus when enabled.
- **Game Modes**
  - **City Run** — 5 escalating obstacle courses (`Wobble Blvd`, `Hammer Alley`, `Slip & Yeet`, `Spring Disaster`, `Grand Catastrophe`).
  - **Endless Chaos** — Procedurally generated infinite courses with rising difficulty tiers.
  - **Time Trial** — Centisecond stopwatch, Bronze/Silver/Gold medals, and ghost playback of your best run.
  - **Friend Race** — Teased as an upcoming multiplayer update.

## Play Locally

Serve the folder with any static server (ES modules require HTTP rather than `file://`):

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Deploy to Firebase Hosting

This game is configured for **Firebase Hosting** (`firebase.json`, `.firebaserc`, `firestore.rules`) targeting project **`flipflop-fe996`**, with zero build step.

### 1. One-time Firebase Console setup
1. Open the [Firebase Console](https://console.firebase.google.com/project/flipflop-fe996).
2. **Authentication → Sign-in method → Google** → Enable & save.
3. **Authentication → Settings → Authorized domains** → ensure `flipflop-fe996.web.app`, `flipflop-fe996.firebaseapp.com`, and any custom/preview domain (e.g. `pratul-kumar.github.io`) are listed.
4. **Build → Firestore Database → Create database** (production mode).

### 2. Deploy site + security rules
```bash
npx firebase-tools login
npx firebase-tools deploy
```

Live URL after deploy: `https://flipflop-fe996.web.app` (and `https://flipflop-fe996.firebaseapp.com`).

