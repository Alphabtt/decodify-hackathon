# Decodify: Hack the Grid (Team JnU_Noobs)

**Decodify** is an expanded, polished 2D cyber-platformer built on the Phaser 3 + TypeScript + Vite starter for the **Decode December: Online Preliminary Hackathon** (`Team ID: DD-2026-FB41B345`).

You play as **BIT**, a cyan debugger sprite navigating a 2-world digital system (`Boot Sector` → `The Data Grid`) using a **Data Dash**, **Double Jump**, and **One-Way Drop-Through** to shatter corrupted blocks, outsmart original enemies, collect **Cipher Fragments**, and clear stages for an **S-Rank** — plus an optional **AI Sector Generator & ORACLE** with guaranteed offline procedural fallback.

**▶ Play in your browser:** https://alphabtt.github.io/decodify-hackathon/ *(static build; AI features run in offline-fallback mode there)*

## Team JnU_Noobs

- Sarkar Sadman Ragib Mugdho
- Md. Anisur Rahman Zihad
- Joyanonda Gosh
- Md. Arifur Rahman

---

## Added Levels (2 Worlds · 5 Hand-Authored Stages + Infinite AI Sector)

| ID | World | Name | Theme | Highlights |
| :--- | :---: | :--- | :--- | :--- |
| `1-1` | 1 | **First Steps** | `meadow` | Reworked opener with `ORACLE` terminal, breakable stash vault (`B`), Checkpoint, 3 Cipher Fragments |
| `1-2` | 1 | **The Toolkit** | `dusk` | Moving platform, drop-through (`S`/`↓`) shortcuts, aerial `GlitchBug`, breakable cache |
| `1-3` | 1 | **Overclock Canyon** | `cave` | Vertical one-way relay climb, breakable barriers, moving chasm ferry, `GlitchBug` swarm |
| `2-1` | 2 | **Neon Bus** | `neon` | Custom neon circuit tiles & skyline, `FirewallSentry` turrets, packet deflection, vertical elevator |
| `2-2` | 2 | **Core Override** | `glitch` | Corrupted finale combining sentries, glitch bugs, dash gates, double checkpoints, and exit portal |
| `ai-sector` | 99 | **Infinite Sector (`[G]`)** | `neon` / dynamic | Runtime LLM-generated `56×16` sector validated by `validateLevel()`, with instant offline procedural fallback |

---

## Custom Mechanics, Entities & Bug Fixes

### Original Hero & Movement (`BitPlayer`)
- **Data Dash (`Shift` / `X` / `K`):** Horizontal burst with gravity suspended, cyan afterimage trail, mid-air charge refilled on ground/stomp/spring, shatters `BreakableBlock` (`B`) barriers, slices enemies (`+50` dash bonus), and deflects live `Packet` projectiles (`+25`).
- **Double Jump:** Mid-air boost with particle ring and WebAudio chirp (`tryAirJump()`).
- **One-Way Drop-Through (`S` / `ArrowDown`):** Drop cleanly through `=` one-way platforms (`isDroppingThrough()`).
- **Game Feel & Juice:** Squash-and-stretch on jump/land/spring, `32–35ms` impact hitstop, camera shake, and floating score popups.

### Original Entities & Enemies
- **`BreakableBlock` (`B`):** Corrupted magenta barrier tile that blocks normal movement and shatters with debris particles on dash.
- **`Fragment` (`fragment`):** 3 hidden Cipher Fragments per stage (`+100` pts), tracked in HUD & required for **S-Rank**.
- **`Checkpoint` (`checkpoint`):** Terminal beacons that bank collected coins/fragments/defeated enemies and update respawn point.
- **`GlitchBug` (`enemy.bug`):** Animated 2-frame winged flyer patrolling horizontally along a sine wave.
- **`FirewallSentry` (`enemy.sentry`) & `Packet`:** Armored turret that telegraphs with a flash and fires horizontal red `Packet` projectiles.
- **`ORACLE` (`npc.oracle`):** Retro green-CRT terminal NPC delivering stage lore and live AI-rewritten tips.

### Starter Bug Fixes & UX Improvements
- **Fixed `InputManager` Key Swallowing:** Removed premature `event.preventDefault()` on window listeners so Phaser menu shortcuts (`Space`, `Arrows`, `WASD`) work reliably across every scene.
- **Fixed Score-Farming Exploit:** `GameState` now snapshots progress at level start and checkpoints, rolling back unbanked score/coins on death or `R` / Pause restart.
- **Fixed Level Select Layout Overflow:** Upgraded `LevelSelectScene` to a responsive 2-row grid (`World 1` + `World 2` + `Infinite Sector [G]`) with rank/time/fragment badges and full `WASD`/Arrow navigation.
- **Fixed `Walker` Ledge-Spin Bug:** Switched ledge detection to `LevelManager.isGroundAt()` so walkers patrol cleanly over one-way and breakable tiles.
- **Fixed Final-Life Race Condition & Multi-Goal Order:** Lethal final-life hits lock input immediately and emit `game:over`; `LevelManager` keeps the first goal, matching `validateLevel()`.
- **Fixed Walking Off the Map Edge:** BIT now collides with the level's left/right world bounds (the bottom stays open so pits are still lethal); previously holding `←` at spawn walked him off the map to his death.
- **Fixed Spawn-Camping Walkers:** `enemy.walker` accepts an optional `range` (tiles) to limit its patrol; the first walker in 1-1, 1-2, 1-3 and 2-2 no longer wanders onto the spawn point.
- **Fixed Restart Keeping Deaths:** `R` / Pause restart now resets the death counter along with the timer, so an S-rank is reachable again on a fresh attempt.
- **Fixed AI Request Spam:** ORACLE dialogue is cached per level and death count, the status badge shows once per level, and failed calls back off for 60 s instead of firing a new request on every respawn.
- **Safer AI Sectors & Tuning:** AI-generated sectors must also pass `checkPlayability()` (spawn on ground, goal on ground and reachable); saved tuning values are clamped to the panel's min/max.
- **Full Keyboard Menu Navigation & Rank Grading:** Added `↑`/`↓`/`W`/`S` button focus to `PauseScene` and `ResultScene`, live timer, and `S`/`A`/`B`/`C` rank grading.

---

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or `←` / `→` |
| Jump / Double Jump | `Space`, `W`, `Z`, or `↑` |
| Data Dash (Shatter / Deflect) | `Shift`, `X`, or `K` |
| Drop Through One-Way Platform | `S` or `↓` |
| Pause / Resume | `Esc` or `P` |
| Restart Level | `R` |
| Toggle Audio Mute | `M` |
| Unlock All Campaign Levels (Judge Shortcut) | `U` *(on Level Select)* |
| Generate Infinite AI / Procedural Sector | `G` *(on Level Select)* |
| Live Physics Tuning Panel | `~` *(backtick)* |
| Erase Saved Progress | `R` twice *(on Title screen)* |

Touch devices automatically display on-screen **Left**, **Right**, **Drop**, **Dash**, and **Jump** buttons, plus **Audio** and **Pause**.

---

## Optional AI Bonus Track & Offline Fallback (`+15%`)

1. **Dynamic `ORACLE` Dialogue & Adaptive Hints (`src/ai/oracle.ts`):** When an OpenAI-compatible `/v1` or `FreeLLMAPI` gateway is running (via `.env.local`), `ORACLE` terminals asynchronously rewrite their dialogue to react to the current stage, theme, and death count, and offer context-aware tips after repeated deaths.
2. **AI Infinite Sector Generator (`src/ai/sectorGenerator.ts`):** Selecting **Infinite Sector (`G`)** on Level Select asks the model for a `56×16` `LevelDef` JSON, validates it with `validateLevel()` and `checkPlayability()`, retries once if malformed, and registers it dynamically via `registerLevel()`.
3. **Guaranteed Offline Fallback:** With no `.env.local` or with the AI server switched off, `ORACLE` uses curated stage dialogue/hints and `generateAiSector()` falls back instantly to `buildProceduralSector()` — deterministic, zero-error, and playable end-to-end with zero stalls or crashes.

### Enabling live AI (optional)

1. Copy `.env.example` to `.env.local` (it is gitignored, never commit it).
2. Start a local [FreeLLMAPI](https://freellmapi.co) gateway on `http://localhost:3001`, or set `FREELLMAPI_URL` to any OpenAI-compatible server. Put a key in `VITE_AI_API_KEY` only if your gateway needs one.
3. Run `npm run dev`. The Vite dev server proxies `/llm/v1` to the gateway, so the browser never hits CORS.

The HUD shows **ORACLE live** when a model answered and **ORACLE offline** when the fallback is in use. Stop the gateway at any time: gameplay continues on the offline content without stalls.

---

## Art & Audio Credits

- **Visuals & Pixel Art:** 100% original procedural Canvas 2D sprites, tilesets (`grass`, `circuit`, `corrupt`), parallax horizons, and particle textures generated at runtime in `src/core/textures.ts` and `src/core/background.ts` (zero external third-party sprite dependencies).
- **Audio & Music:** 100% original zero-asset Web Audio API synthesizer and 4-track chiptune step sequencer (`title`, `boot`, `grid`, `core`) implemented in `src/core/audio.ts`.

---

## Quickstart & Verification

```bash
npm install
npm run dev
```

On Windows PowerShell, use `npm.cmd` if script execution is restricted:

```powershell
npm.cmd run check
```

Every push to `main` runs `npm run check` in GitHub Actions and, when it passes, deploys the build to GitHub Pages (`.github/workflows/deploy.yml`).

`npm run check` verifies the `Decodify` naming rule, scans `src/` for hardcoded keys, validates all 5 levels (`npm run validate`), type-checks (`tsc --noEmit`), runs all Vitest unit tests (`npm test`), and builds the static production bundle into `dist/` (`npm run build`).
