# Eisenbahn: Germany — Game Plan v1

## Game Overview
- **Slug:** `eisenbahn-germany`
- **Genre / Category:** `Strategy`
- **Elevator Pitch:** *Eisenbahn: Germany* is a vintage illustrated German railway strategy game inspired by classic *Ticket to Ride*. Players collect color-coded train cards and wild locomotives, claim iconic corridors across 24 German cities from Kiel and Hamburg to Berlin, Köln, Frankfurt, and München, and race to complete secret Short and Long destination tickets before the final whistle blows.
- **Target Audience & Session Length:** Friends, families, and solo strategy fans; selectable **Quick (8–10 min, 24 trains)** and **Standard (15–20 min, 40 trains)** match lengths.
- **Publish Target:** `https://jengames.com/test/` (custom target requested by user).

## Player Modes & Multiplayer
- **Supported Modes:** Hybrid — **Solo vs. AI Conductors** (instant 1-click launch vs. 1–3 adaptive AI opponents) AND **Multi-Device Host + Join** (2–5 players via 4-letter room code & scannable QR code, with optional AI bots to fill empty seats).
- **Host + Join Flow:**
  - Host creates a room and receives a 4-letter uppercase code (alphabet excluding ambiguous `I/O/0/1`) plus a locally-rendered SVG QR code (`?room=XXXX`) and copyable invite link.
  - Guests scan the QR code or enter the code on their phone/laptop, pick a nickname and train color, and join immediately with no account required.
  - `sessionStorage` stores `{ roomCode, playerId, playerToken }` for seamless auto-reconnect on phone refresh or lock.
  - Every connected device renders the live interactive Germany railway map alongside that player's private hand and secret destination tickets.
- **Player Count Buckets (`jengames.com`):** `["1", "2", "3+"]`

## Core Game Loop & Win Conditions
1. **Onboarding & Lobby:**
   - Clean vintage atlas title screen with instant **Play Solo vs. AI**, **Host Multiplayer Room**, and **Join Room** buttons, plus a Quick/Standard length toggle and 3-slide "How to Play" reference modal.
   - At match start, each player receives 4 Train Cards and chooses their initial mix of 4 Destination Tickets (from Short and Long decks), keeping at least 2.
2. **Turn Structure (Choose 1 of 3 Actions):**
   - **Draw Train Cards:** Take 2 cards total from the 5 face-up market cards or the blind deck. Taking a face-up Wild Locomotive counts as both draws; drawing a blind Locomotive counts as 1. If 3 or more face-up cards are Locomotives, the market automatically flushes and deals 5 fresh cards.
   - **Claim a Route:** Spend matching colored Train Cards (and/or Wild Locomotives) equal to the corridor's length (1–6) and place that many wooden trains on the map. Gray routes accept any single color + Wilds. Double routes allow only one track in 2–3 player matches and both tracks (by different players) in 4–5 player matches.
   - **Draw Destination Tickets:** Pick a mix of 3 tickets from the **Short (4–9 pts)** and **Long (10–19 pts)** decks and keep at least 1.
3. **Scoring, Comeback Mechanics & Escalation:**
   - Immediate route points: `1→1, 2→2, 3→4, 4→7, 5→10, 6→15`.
   - Separate Short/Long ticket choice allows trailing players to swing big with an ambitious cross-Germany corridor or lock in safe points for Globetrotter.
   - When any player drops to **≤ 2 remaining trains**, a steam whistle sounds and a bold **Final Round** banner alerts everyone that each player (including the triggerer) gets exactly 1 final turn.
4. **Victory Condition & Rematch Flow:**
   - Animated post-game **Ticket Reveal & Awards** screen tallies: Route Points + Completed Tickets − Unfinished Tickets + **Longest Continuous Line (+10 pts)** + **Globetrotter — Most Completed Tickets (+10 pts)**.
   - 1-click **Play Again (Same Room)** resets deck, board, and scores without forcing players to re-scan the QR code.

## Engagement & Fun Upgrades
All 6 research-backed features approved by the user:
- **Short & Long Destination Ticket Choice:** Players select their risk/reward ratio (Short vs. Long decks) on setup and mid-game ticket draws, bringing *Ticket to Ride: Germany*'s signature tactical tension to pure classic rules.
- **Interactive Ticket City Highlights & Live Completion Checkmarks:** Hovering or tapping any secret ticket pulses both German cities on the map, shows live connected-network status, and plays a celebratory chime upon completion.
- **Colorblind-Safe Railway Symbols:** All 8 train colors + Wild Locomotive pair with distinct crisp vintage symbols (flame, star, clover, diamond, triangle, crescent, gear, crown, compass) on cards and track segments, plus a High-Contrast Atlas toggle.
- **1-Tap Smart Route Claiming:** Affordable routes softly pulse when hovering or toggling "Show Claimable"; clicking any route opens an instant card-payment preview with 1-tap combo switching for gray routes or locomotive conservation.
- **Dual Endgame Bonuses & Dramatic Ticket Reveal:** Both **Longest Continuous Line (+10)** and **Globetrotter (+10)** reward diverse playstyles, culminating in a step-by-step animated scoring podium.
- **Distinct AI Conductors & Animated Move Feed:** Named German AI conductors (e.g., *Otto*, *Greta*, *Lukas*, *Klara*) with smart pathfinding (shortest-path route targeting + card collection) and live move toast banners across all devices.

## Visual Direction, Audio & UX
- **Palette & Aesthetic:** Vintage illustrated 1900s German railway atlas — warm aged parchment (`#F4EBD7`), deep Prussian blue rivers/seas (`#2A4B63`), Alpine forest green accents (`#2B5B45`), brass gold highlights (`#B8862D`), and crimson wax-seal CTAs (`#A93226`). Card accent hex: `#A93226`.
- **Map Design:** Custom-crafted high-precision SVG atlas of Germany featuring Germany's coastline, Rhine/Elbe/Danube river lines, subtle Bavarian Alps hatching, and **24 iconic German cities** (*Kiel, Rostock, Hamburg, Bremen, Münster, Dortmund, Köln, Saarbrücken, Frankfurt, Mannheim, Hannover, Magdeburg, Kassel, Erfurt, Würzburg, Berlin, Leipzig, Dresden, Nürnberg, Regensburg, Stuttgart, Freiburg, Ulm, München*) connected by ~48 balanced single and double corridors.
- **Typography & Tactile Feel:** Classic serif headings (*Playfair Display* / Georgia fallback) paired with clean tabular sans-serif UI (*Inter* / system sans) for instant score/card legibility; wooden train car tokens rendered cleanly on claimed tracks.
- **Web Audio SFX (with Mute toggle):** Synthesized station bell chime on ticket completion, crisp card draw rustle, wooden click-clack when laying tracks, steam whistle on Final Round trigger, and upbeat chord fanfare on victory.
- **Desktop (1440x900) & Mobile (390x844) Priorities:**
  - Desktop: Full-bleed centerpiece Germany SVG map, sleek right rail for face-up card market + deck + player leaderboard, compact bottom dock for player hand & secret tickets.
  - Mobile: Zero horizontal overflow (`overflowX = 0`), pinch/zoom-friendly full-width SVG map at top, collapsible/tabbed bottom drawer for Hand / Market / Tickets / Players so every button meets ≥44px touch targets.

## Technical Architecture
- **Frontend Stack:** Vite + React + TypeScript with clean modular CSS, custom interactive SVG map renderer, client-side SVG QR code generator (`qrcode-generator`), and pure-TypeScript game engine shared between Solo AI mode and Cloudflare Durable Object multiplayer!
- **Backend / Realtime Sync:** Single Cloudflare Worker (`eisenbahn-germany`) serving static Vite build assets (`[assets]`) plus a Cloudflare Durable Object (`GameRoom`) handling authoritative room state, WebSocket sync (`/api/room/:code/ws`), REST room creation (`/api/rooms`), ping/pong keepalives, reconnect tokens, and AI bot turns on the server in multiplayer rooms.
- **Deployment Target:** `https://eisenbahn-germany.carpediem007.workers.dev` (and published to `https://jengames.com/test/`).

## Research Sources
- [Board Game Arena Studio Guidelines](https://en.doc.boardgamearena.com/BGA_Studio_Guidelines) — Colorblind-safe symbols paired with hues, keeping components visible without buried popups, and responsive mobile margins.
- [Ticket to Ride: Germany Official Rules Overview](https://board-game-rules.com/boardgames/ticket-to-ride-germany/) — Separate Short vs. Long destination ticket decks, Globetrotter bonus, and tight German rail map structure.
- [Reddit r/boardgames — Digital Board Game Adaptations](https://www.reddit.com/r/boardgames/comments/ycm9ud/in_your_opinion_what_games_are_more_fun_as_a/) — Players love automated shuffling, fast solo AI, and shared-screen + phone-hand social play, while disliking tedious menu drilling.
- [Reddit r/boardgames — Colorblind Accessibility in Board Games](https://www.reddit.com/r/boardgames/comments/u7qt7z/colourblind_unfriendly_board_games/) — Highlighted why attaching unique icons to every train color is essential for accessibility and clarity.
- [Daniel.games — Catch-Up Mechanics in Board Games](https://daniel.games/catch-up-mechanics/) — Risk-reward late-game ticket choices and multi-axis scoring prevent runaway leaders from feeling uncatchable.
