# Creature import

Imports the 78 generated creatures in `ai/generated` into one world, through the app's API.

| Batch | Source | Curated text | Names |
|---|---|---|---|
| 1 | `night-shift` | `curated/night-shift.ts` | The animal ("Adder"); the old poetic name is in the description |
| 2 | `the-unclaimed` | `curated/the-unclaimed.ts` | Catalogue names, five renamed so they say what they are (old name kept in the description) |
| 3 | `before-the-fall` | `curated/before-the-fall.ts` | The person ("Edwin Pike") |

The numbers (health, attributes, the featured speed) and the art come from each `bestiary.json`. Everything rewritten (names, descriptions, action names and wording, height, extra movement modes, and each combat action's save, damage, range, area and condition) lives in `curated/`, matched by the catalogue's letter. Edit those files to change anything, then re-run.

## Running it

The API must be running (`pnpm dev`). Get a token by signing in to the web app as the world's GM, then copying the access token (the `authorization: Bearer …` header on any request to the API in the browser's network tab).

```sh
# Check all 78 against the contracts without signing in; writes ai/import/out/preview.json
node --experimental-transform-types --no-warnings ai/import/import-creatures.ts --dry-run

# Import into Hello World (local dev)
TEW_TOKEN=… node --env-file-if-exists=.env.local --experimental-transform-types --no-warnings \
  ai/import/import-creatures.ts --world 01a2668b-d712-7033-beb2-ebc0b3bde4cc
```

Options: `--api <url>` (default `API_URL` from `.env.local`, else `http://localhost:3001`), `--batch 1|2|3`, `--only a,b,c` (catalogue letters).

It's safe to re-run. A creature whose name is already in the world is updated, not duplicated. An image already in the media library (named like `night-shift/a-portrait.png`) is reused. Missing art is skipped and listed, so run it again once batch 3's images are done. Renaming a creature in `curated/` and re-running creates a new one, so delete the old one in the app.

The results go to `ai/import/out/import-report.json`.

## How things map

- **Actions** become the creature's own action copies, not entries in the world's action library. Combat actions are 2-second actions (or reactions where the text says so). Exploration actions are free actions holding only text.
- **Saves** negate (no half damage). An action without a save uses the app's "no save" value.
- **Damage types** the engine lacks were mapped: crushing to bludgeoning, heat and burning to fire, electrical to lightning, sonic to thunder, sour to acid, and irritation and stinging to poison.
- **Conditions** use the world's starter effects (Blinded, Prone, Grappled, Can't move, Deafened, Restrained, Incapacitated, Hampered), copied in at import.
- **Movement** modes the app lacks were mapped: dig and ooze to crawling, drift and flow to swimming, roll to running, and root to slow walking.
- **Not imported:** the catalogues' "trails" (investigation chains) and their house-rule notes.
