# Eisenbahn: Germany — Release Changelog

## Live Links
- **Live Game:** https://eisenbahn-germany.carpediem007.workers.dev
- **Jen Games Test Shelf:** https://jengames.com/test/ (published to `/test/` per user request instead of `/factory/`)
- **GitHub Repository:** https://github.com/carpediemb/eisenbahn-germany

## Key Design Upgrades Adopted (Stage 1 + Stage 2 Gemini & Codex Synthesis)
1. **Dual Curated Germany Maps:** Dedicated **Quick Dispatch** map (15 major German hubs, 29 corridors, lengths 1–4, 20 trains) and **Standard Grand Tour** map (24 iconic German cities, 48 corridors, lengths 1–6, 40 trains) on the same vintage illustrated German atlas.
2. **Short & Long Destination Ticket Choice:** Players pick their mix of Short and Long tickets on mid-game draws and start with a balanced 3 Short + 1 Long opening offer (keep ≥ 2).
3. **Interactive Ticket Spotlight & Live Path Status:** Tapping any ticket highlights both German cities on the map, shows live progress (`Connected ✓`, `Open (~N trains)`, or `Blocked`), and guides route planning even during opponents' turns.
4. **Dual Colorblind-Safe Encoding:** Free corridors display color + unique railway symbols (`▲ ● ♣ ★ ◆ ♠ ✚ ◎ ═`); claimed corridors render tactile wooden train cars + high-contrast owner emblem badges (`I–V`), plus a High-Contrast Atlas toggle.
5. **1-Tap Smart Route Claiming:** Claimable corridors softly glow; tapping any track previews the fewest-wilds payment combo with 1-tap switching for gray routes or alternative wild mixes.
6. **Hybrid Solo AI + Multi-Device QR Multiplayer:** Smart pathfinding AI Conductors (*Otto*, *Greta*, *Lukas*, *Klara* with `Builder` and `Express` tunings) plus Cloudflare Workers + Durable Objects Host/Join rooms with local SVG QR codes, seat-specific private state snapshots, and same-room rematch.
7. **Dual Endgame Awards & Skippable Reveal:** Longest Continuous Line + Globetrotter bonuses (`+6` Quick / `+10` Standard), public scores clearly labeled **Track Pts**, and an animated final reveal with a **Skip to Results** button.

## Issues Caught & Fixed from Stage 4 Codex Playtesting
- **P1 (Round 1) — Multiplayer Join Flow:** Replaced the below-the-fold inline join drawer with a dedicated, above-the-fold **Join Room** screen whenever opening `/?room=XXXX` (QR scan) or clicking **Join Code**, with explicit connecting state and guest lobby confirmation (`✓ Joined Room XXXX`). Verified in Round 2 (`player_joined: true`) and in full 2-human Playwright E2E testing.
- **P2 (Round 1) — Ambiguous Mobile Routes Counter & Turn Wait Cue:** Separated affordable corridors (`Claim (N)`) from owned tracks (`Owned: M`) so counts stay informative across turns, and added an inline *"Waiting for [Opponent]'s turn…"* pill inside the Market panel.
- **Mobile Home Above-the-Fold Discovery (Round 1):** Placed **Host Room** and **Join Code** side-by-side beneath **Play Quick Solo** so all three entry CTAs sit above the fold on `390×844` phones.
- **P2-1 (Round 2) — Map Legibility & Zoom:** Cropped the Germany SVG `viewBox` tighter (`82 46 736 968`) for ~25% larger cities and tracks, enlarged city label pills, and added a 1-tap **`Zoom + / Fit Map`** button with 0px page-level horizontal overflow.
- **P2-2 (Round 2) — Mobile Guest Lobby Hierarchy:** Reordered the mobile guest lobby so joined players immediately see **Conductors Boarded** and their joined confirmation above the invite QR card.

## Final Eval Gate Results
- **Eval Gate 1A (`plan`) & 1B (`review`):** PASS (`gpt-6.2-sol`, 127 web sources consulted).
- **Eval Gate 2 (`smoke --multiplayer`):** PASS — HTTP 200, 0 console errors, 0 page errors, 0 failed requests, 0px desktop & mobile horizontal overflow, live Room Code + SVG QR verified.
- **Stage 4 Codex Live Playtest QA (Rounds 1 & 2):** 0 P0 blockers, 0 P1 bugs, 0 runtime/network errors; both remaining Round 2 P2 polish items implemented and verified via full 2-human Host+Guest E2E Playwright test (`guest_roster_above_qr: true`, `simultaneous_ticket_setup: true`, `live_turn_sync: true`, `mobile_zoom_overflow_px: 0`).
- **Eval Gate 4 (`jengames-verify --target test`):** PASS — Custom `800×450` WebP cover artwork uploaded, `/test/` and `/test/games.json` live (HTTP 200), `/` and `/factory/` verified untouched (HTTP 200).
