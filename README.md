# Ananta

**Ananta** (*infinite / boundless*) is a scroll-driven 3D-to-ASCII web experience built with Next.js, TypeScript, Three.js, Anime.js, custom WebGL2 shaders, and a subtle scroll-triggered soundtrack, designed for private deployment on Vercel.

---

## Experience Overview

Every interaction unfolds along a single continuous vertical scroll track (`5050dvh`) across four acts:

1. **Prologue in Space** — Begins in pure black emptiness until a trailing starlight enters, settles at center, gathers swarming ASCII characters into form, and fades into a wrapped brown kraft-paper keepsake box.
2. **Unwrap & Opening** — A ribbon unwinds off the box before the lid lifts in a warm glow to reveal the keepsakes inside.
3. **Ten Keepsake Pamphlets** — Each card rises, unfolds, flips, or parts across the stage (*Trikala*, *Two Points*, *Flute*, *Devi / Sarga*, *Threshold*, *Face*, *Dusk*, *Leg*, *Lotus*, and the crowning accordion pamphlet *Darshan / दर्शन*), paired with custom procedural transitions including glowing threads, veils, lotus petals, chakra petals, and bindu apertures.
4. **Signature & Constellation Finale** — A luminous ribbon sweeps past the final *Darshan* keepsake to reveal the closing signature, followed by an orbiting constellation epilogue.
5. **Accompanying Soundtrack** — Audio fades in smoothly on the visitor's first scroll (`public/audio/soundtrack.mp3`), loops gently through the end, and can be toggled anytime from the minimal top-right music note icon.

---

## Controls

- **Scroll** (trackpad, mouse wheel, or touch): scrub smoothly forward or backward through every beat.
- **Click / Tap / `Space` / `Enter`**: jump smoothly to the next story beat.
- **Pointer Move** (desktop): subtle perspective tilt across the 3D scene.
- **Top-Right Music Note Icon**: play or pause the background soundtrack.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5
- **3D & Shaders**: Three.js, custom GLSL ASCII & glow effects
- **Motion & Timeline**: Anime.js + deterministic scroll-progress kinematics
- **Testing & Quality**: Vitest, ESLint, `tsc --noEmit`
- **Hosting Target**: Vercel (static media assets in `public/` + dynamic secret route)

---

## Project Structure

```text
├── public/
│   ├── audio/          # Background soundtrack served at /audio/soundtrack.mp3
│   └── images/         # Artwork textures mapped onto keepsake cards
├── src/
│   ├── app/            # Next.js App Router pages, robots config, and /s/[slug] gate
│   ├── components/     # AsciiBoxStage client container, accessibility copy, and styles
│   ├── engine/         # Three.js scene controller, geometries, actors, and ASCII shaders
│   └── lib/            # Pure scroll timeline, kinematics, pamphlet metadata, soundtrack, auth
└── tests/              # Vitest unit tests covering timeline, math, data, route auth, and audio
```

---

## Local Development

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Configure the private route secret in `.env.local`**:

   ```bash
   cp .env.example .env.local
   npm run generate-secret
   ```

   Set the generated token as `SURPRISE_SECRET_SLUG=<generated-token>` inside `.env.local`.

3. **Start the development server**:

   ```bash
   npm run dev
   ```

4. **Open the secret route**:
   - Visit `http://localhost:3000/s/<SURPRISE_SECRET_SLUG>`.
   - Requests to `/` or any invalid slug intentionally return a blank black `404` page.

---

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Next.js development server |
| `npm run build` | Create an optimized production build |
| `npm run start` | Serve the production build locally |
| `npm test` | Run the Vitest unit test suite |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm run lint` | Run ESLint across the repository |
| `npm run generate-secret` | Generate a cryptographically random URL-safe slug |

---

## Private Hosting on Vercel

1. Push this repository to a **private** Git repository.
2. Import the repository into **Vercel**.
3. In **Project Settings → Environment Variables**, add:
   - `SURPRISE_SECRET_SLUG`: your private unguessable slug (for example from `npm run generate-secret`).
4. Deploy and share only `https://<your-project>.vercel.app/s/<SURPRISE_SECRET_SLUG>`.

### Privacy Safeguards Built In

- **Constant-Time Slug Verification**: `/s/[slug]` compares the URL parameter against `SURPRISE_SECRET_SLUG` via Node’s `timingSafeEqual` ([`secretRoute.ts`](src/lib/secretRoute.ts)).
- **Crawler Blocking**: Disallowed in `/robots.txt` and guarded by `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex` headers in [`next.config.ts`](next.config.ts).
- **Minimal Title & Referrer Protection**: Intentional blank metadata title paired with `Referrer-Policy: no-referrer` so the secret URL path does not leak in outbound referrer headers.
