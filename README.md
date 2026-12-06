# Morse Tap

Learn Morse code by tapping. Tap for a dot, hold for a dash, two new letters per lesson.

Built with SvelteKit (Svelte 5), Tailwind CSS v4 and [shadcn-svelte](https://shadcn-svelte.com). The site is prerendered to plain static files, so it runs on any static host. Progress (lesson and score) is saved in the browser's localStorage.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests for the lesson logic
npm run check      # type check
```

## Deploy to Cloudflare Pages

**From Git (recommended):** in the Cloudflare dashboard, go to Workers & Pages → Create → Pages → Connect to Git, then set:

| Setting                | Value           |
| ---------------------- | --------------- |
| Framework preset       | SvelteKit       |
| Build command          | `npm run build` |
| Build output directory | `build`         |

`.node-version` pins Node 22 for the build.

**From your machine:** `npm run deploy` builds and uploads with Wrangler (it asks you to log in the first time).

## Layout

```
src/lib/morse.ts            Morse tables, word list, lesson rules (pure, unit tested)
src/lib/signals.ts          Prosigns, Q-codes and short words for the guide and drills
src/lib/game.svelte.ts      Game state and flow (Svelte 5 runes class)
src/lib/tone.ts             Side tone (Web Audio)
src/lib/components/         Game UI: header, word boxes, live display, tree, pad, overlay, guide
src/lib/components/ui/      shadcn-svelte components (add more with `npx shadcn-svelte@latest add <name>`)
src/routes/layout.css       Theme: shadcn tokens mapped to the copper palette
```
