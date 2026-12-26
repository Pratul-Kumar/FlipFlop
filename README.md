# Flip Flop City 🎮

> **Wobble. Fall. Get back up. Become a legend.**

A colorful, slapstick physics obstacle-course browser game built with vanilla HTML5 Canvas, ES modules, CSS, and procedural Web Audio API sound effects. Designed to play smoothly on both desktop and mobile browsers and deploy straight to Vercel with zero build step.

## Features

- **Spring-Physics Wobbly Character** — Bean torso lean, bobble head, flailing noodle arms, expressive googly eyes, squash-and-stretch, flip-flops, and hilarious ragdoll tumbles!
- **Goofy Obstacles** — Giant swinging hammers, banana peels, slippery soap floors, trampolines, comedy bounce walls, pinball bumpers, crumbling planks, moving platforms, and rolling beach balls / boulders / wrecking balls.
- **Game Modes**
  - **City Run** — 5 handcrafted, escalating obstacle courses (`Wobble Blvd`, `Hammer Alley`, `Slip & Yeet`, `Spring Disaster`, `Grand Catastrophe`).
  - **Endless Chaos** — Procedurally generated infinite courses with rising difficulty tiers.
  - **Time Trial** — Centisecond stopwatch, Bronze/Silver/Gold medals, and ghost playback of your best run.
  - **Friend Race** — Teased as an upcoming multiplayer update.
- **Coins & Wobble Wardrobe** — Collect coins and unlock 8 animated outfits saved in `localStorage`.
- **Procedural Silly Audio** — Slide whistles, jaw-harp trampoline boings, hammer bonks, flip-flop footsteps, coin combos, and an upbeat toy marimba music loop (no external audio assets required).
- **Desktop & Mobile Controls** — Keyboard (`A/D` or `←/→`, `Space`/`↑`/`W`, `R`, `Esc`/`P`, `M`) and automatic multi-touch thumb buttons on mobile.

## Play Locally

Serve the folder with any static server (ES modules require HTTP rather than `file://`):

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Deploy to Vercel

No build step is needed (`vercel.json` is already included):

```bash
npx vercel
```

Or connect the GitHub repository directly in the Vercel dashboard with the default static preset.
