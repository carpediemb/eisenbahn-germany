# Eisenbahn: Germany — Final Build Specification

## Feedback Decision Matrix (Gemini + Codex Synthesis)

| Proposal / Source | Decision | Rationale |
| :--- | :--- | :--- |
| Dedicated compact map & ticket pool for **Quick Dispatch** (Codex #1) | **Accepted** | Compressing both the map (15 major German hubs, lengths 1–4, 20 trains) and ticket pool (3–12 pts) ensures Quick truly plays in ~8–10 min without opening-luck lockouts, while keeping the full 24-city Germany map for **Standard**. |
| Dual-path Germany topology avoiding single-edge lockouts (Codex #1) | **Accepted** | Every city on both Quick and Standard maps has ≥ 2 independent routes so even in 2–3 player games (where double routes close) players face tense expensive detours rather than impossible lockouts. |
| Opening offer of 4 tickets (3 Short + 1 Long default, keep ≥ 2) with guaranteed connected pair (Codex #2) | **Accepted** | Eliminates frustrating dead openings while preserving Short/Long tactical choice on mid-game draws. |
| Private ticket pinning, endpoint rings, path status (`Connected / Open / Blocked`), and 1-tap min-wild payment preview (Gemini + Codex #3) | **Accepted** | Lets players plan seamlessly while waiting and eliminates hunting for city names or dragging cards manually. |
| Dual visual encoding: route-cost symbols vs. player-ownership train badges (Gemini + Codex Accessibility) | **Accepted** | Free tracks display color + unique railway symbol; claimed tracks display colored wooden train cars + owner emblem/initial badge for full colorblind clarity. |
| Label public score as **Track Pts**, add **Skip to Results**, scale bonuses by mode (`+6` Quick / `+10` Standard) (Codex #5 + User choice) | **Modified** | Preserves user-approved **Longest Line** + **Globetrotter** awards while avoiding mid-game score confusion and letting players skip the reveal animation anytime. |
| Shared deterministic state machine + seat-specific private WebSocket snapshots + capped market flushes (Codex Edge Cases) | **Accepted** | Guarantees identical rules across Solo and Multiplayer, zero private hand leaks, idempotent move handling, and clean Final Round trigger behavior. |
| Optional lobby Turn Timer + explicit Bot-Cover status (Codex #4) | **Modified** | Default to Relaxed (untimed) for casual family/friends play, with an optional 45s Turn Timer toggle in the lobby and visible `Reconnecting` / `Bot` labels. |
| One pathfinding AI engine with `Builder` & `Express` tunings (Codex #7) | **Accepted** | Smart, fair opponents (using only public info + own hand/tickets) with crisp 1-line move recaps and no artificial lag. |
| Detour Permit rescue rule (Codex #6) | **Deferred** | User explicitly requested pure classic route-building rules without extra subsystems; balanced map topology solves lockouts cleanly instead. |
| Daily Dispatch seeded challenge (Codex #8) | **Deferred** | Keep v1 focused on rock-solid Solo, Multi-Device Host+QR Join, and 1-click Same-Room Rematch. |

## Locked Scope & Mechanics

### 1. Two Curated Germany Maps (Same Vintage Atlas Canvas)
- **Quick Dispatch (Default, 2–4 players, 20 trains/player):**
  - **15 iconic German hubs:** Hamburg, Bremen, Hannover, Berlin, Dortmund, Köln, Kassel, Leipzig, Dresden, Frankfurt, Würzburg, Nürnberg, Stuttgart, Freiburg, München.
  - **29 balanced corridors** (lengths 1–4, zero single-edge dead ends, curated double tracks on major trunk lines).
  - **Ticket pools:** 16 Short Tickets (3–6 pts) and 12 Long Tickets (7–12 pts).
  - **Endgame Bonuses:** Longest Continuous Line (+6 pts) and Globetrotter (+6 pts).
- **Standard Grand Tour (2–5 players, 40 trains/player):**
  - **24 iconic German cities:** Kiel, Rostock, Hamburg, Bremen, Münster, Dortmund, Köln, Saarbrücken, Frankfurt, Mannheim, Hannover, Magdeburg, Kassel, Erfurt, Würzburg, Berlin, Leipzig, Dresden, Nürnberg, Regensburg, Stuttgart, Freiburg, Ulm, München.
  - **48 balanced corridors** (lengths 1–6, rich Rhine/Elbe/Bavarian/Baltic corridors, key double tracks).
  - **Ticket pools:** 22 Short Tickets (4–9 pts) and 16 Long Tickets (10–19 pts).
  - **Endgame Bonuses:** Longest Continuous Line (+10 pts) and Globetrotter (+10 pts).

### 2. Core Classic Ruleset & Edge Cases
- **Train Deck:** 110 cards — 12 each of 8 colors (`red`, `blue`, `green`, `yellow`, `orange`, `pink`, `black`, `white`) + 14 Wild Locomotives (`wild`).
- **Face-Up Market:** 5 visible cards. Refills immediately after each pick. If ≥ 3 face-up cards are Wilds, flush all 5 to discard and deal 5 new cards (**capped at 1 flush per refill** to prevent loops). Discard auto-reshuffles when draw pile empties.
- **Setup:** Each seat receives 4 Train Cards and 4 Destination Tickets (3 Short + 1 Long; keep at least 2). Opening offers guarantee at least 1 Short pair with feasible network overlap.
- **Turn Actions (Choose 1):**
  1. **Draw Cards:** Draw up to 2 cards from market/deck. Face-up Wild legal only as 1st draw and ends turn immediately; blind Wild counts as 1 draw. Partial draw allowed if no legal 2nd card exists.
  2. **Claim Route:** Spend matching color cards (+ optional Wilds) equal to route length. Gray routes accept any single color + Wilds. Smart claim defaults to minimum Wilds, with a 1-tap combo selector when multiple color/wild options exist. Double tracks: 2–3 player matches lock the parallel sibling once one is claimed; 4–5 player matches allow different players to claim each side.
  3. **Draw Tickets:** Choose mix of up to 3 tickets from Short/Long decks (live deck counts displayed), keep at least 1, return rejects to bottom of their deck.
- **Route Scoring:** `1→1, 2→2, 3→4, 4→7, 5→10, 6→15`.
- **Final Round:** First player to drop to `≤ 2` remaining trains sounds the steam whistle and triggers Final Round; every seat gets exactly 1 remaining turn ending with the triggerer.
- **Victory & Tiebreaks:** Total = Track Pts + Completed Tickets − Uncompleted Tickets + Longest Continuous Line + Globetrotter. Tiebreak: most completed tickets, then shared victory.

### 3. Multiplayer Architecture (Cloudflare Workers + Durable Objects)
- Single Worker (`eisenbahn-germany`) serving Vite static bundle (`[assets]`) + Durable Object `GameRoom`.
- REST endpoints: `POST /api/rooms` (creates 4-char uppercase code excluding `I/O/0/1`), `GET /api/rooms/:code` (status check).
- WebSocket endpoint: `GET /api/room/:code/ws` with seat-specific private state projection (other players' cards/tickets are never sent to clients), action revision deduping, 20s ping/pong keepalive, `sessionStorage` reconnect token (`{ roomCode, playerId, playerToken }`), lobby host handoff, Add/Remove AI Bot controls, and 1-click **Play Again (Same Room)** rematch.

## UI Screens & Interactive Test Hooks
1. **Home / Title Screen:** Vintage atlas hero with Quick/Standard selector, AI opponent count selector, and above-the-fold CTAs:
   - `data-testid="play-solo-btn"` (1-click instant start into opening ticket pick!)
   - `data-testid="host-game-btn"` (creates room and enters Host Lobby)
   - `data-testid="join-open-btn"` / Join panel (`data-testid="join-code-input"`, `data-testid="player-name-input"`, `data-testid="join-submit-btn"`)
   - `data-testid="how-to-play-btn"` (concise visual 3-step rules modal)
2. **Host / Multiplayer Lobby:**
   - `data-testid="room-code"` (large 4-letter code)
   - `data-testid="room-qr"` (client-side SVG QR code pointing to `https://<origin>/?room=XXXX`)
   - `data-testid="copy-invite-btn"`, `data-testid="add-bot-btn"`, `data-testid="start-game-btn"`
   - Preset switcher (Quick vs. Standard) + player color badges & ready states.
3. **Active Play Screen:**
   - Centerpiece interactive Germany SVG Atlas (`data-testid="germany-map"`) with rivers, Alps/sea styling, city markers, colorblind-symbol tracks, wooden train cars, and last-move highlight.
   - Persistent top HUD bar: Turn badge, Last Move ticker, Mode/Final Round whistle banner, High-Contrast Atlas toggle (`data-testid="contrast-toggle"`), Mute Audio toggle (`data-testid="mute-toggle"`), Rules button.
   - Desktop right panel / Mobile bottom drawer tabs (`data-testid="tab-market"`, `data-testid="tab-hand"`, `data-testid="tab-tickets"`, `data-testid="tab-routes"`):
     - Face-up Market (`data-testid="market-card-0..4"`), Blind Deck (`data-testid="draw-blind-btn"`), Draw Tickets (`data-testid="draw-tickets-btn"`).
     - Interactive Route Claim Bar / Payment Picker (`data-testid="confirm-claim-btn"`).
     - Secret Tickets list (`data-testid="ticket-item-..."`) with tap-to-pin endpoint spotlight & completion badge.
     - Accessible Route List panel for effortless mobile/keyboard claiming even on parallel tracks.
4. **Opening / Mid-Game Ticket Picker Modal:**
   - Short/Long mix selector + selectable ticket cards + `data-testid="confirm-tickets-btn"` (clearly shows minimum keep count).
5. **Final Reveal & Podium Screen:**
   - Step-by-step animated ticket & bonus reveal with `data-testid="skip-reveal-btn"`, final scoreboard table, and `data-testid="play-again-btn"`.

## Verification Checklist
- Desktop (`1440x900`) and Mobile (`390x844`) load cleanly with HTTP 200, `overflowX == 0`, zero console errors, zero uncaught exceptions, zero failed requests.
- Solo Quick flow: Click **Play Solo** → select ≥ 2 opening tickets → confirm → draw cards from market & blind deck → claim a route on the map → see Track Pts increment and AI bots take turns cleanly → verify ticket pinning highlights cities and High-Contrast / Mute / Rules controls work.
- Multiplayer flow: Host clicks **Host Game** → sees 4-letter `room-code` and local SVG `room-qr` → second mobile context navigates to `/?room=XXXX` with code pre-filled → enters name `CodexQA` → clicks **Join Room** → syncs live on Host lobby → Host starts match with 2 humans (+ optional AI bot) and both devices receive seat-specific state.
