# Crown & Chronicle — The Gilded Court

An auto-battler of leaders, legends, and long games. Build a Court, spend Authority, Ascend through six Eras, choose a Battle Plan, and outlast three AI rivals.

This branch introduces illustrated leaders and recruits, three painted landscapes and animated armored companies. Select reduced motion in your device settings to limit flourishes and weather effects. The private preview has its own saves and multiplayer rooms.

## Standalone Cloudflare deployment

Follow the [installation and release guide](CLOUDFLARE.md) for browser and home-screen play. Anyone can play the Tutorial, Classic or Endless at the root URL. Guest Endless progress stays in this browser. Choose **Sign in** to open the online game at `/api/play` for cloud saves and Rival Kingdoms. The Cloudflare build uses Workers Static Assets, Cloudflare Access, R2 and D1. Run `npm ci`, `npm test`, `npm run cf:migrate:local` and `npm run cf:check` with Node 24 to verify it locally. The production configuration is a separate, ignored copy. No deployment runs during installation or testing.

## Run

Open the game preview or run `python3 -m http.server 8000` from the repository root and visit [localhost:8000](http://localhost:8000). This static version runs entirely in the browser with Phaser 4 and stores saves locally. No build step is required.

Choose **Classic** for a single contest against three rivals or **Endless** for an ongoing dynasty. Then choose your leader.

## Tutorial

Choose **Tutorial** or press **T** on the title screen. Play as Napoleon, recruit a Border Envoy, freeze a second copy, choose a Battle Plan and read the result. In round two, recruit the pair and issue a Decree. You can take this Court straight into Classic, retry, or return to the title screen. Practice runs leave your Endless save and multiplayer rooms alone.

## Music

Tap the music note or press **M** to hear the score from the title screen. Choosing a leader also starts playback unless you muted it. **The Gilded Court** plays while you build your army. **Banners at Dawn** takes over during battles and replays. Music pauses when the tab is hidden. Each browser remembers its own mute setting.

## Rival Kingdoms

On the hosted site sign in and choose **Rival Kingdoms → Create a room**. Share the six-character code with up to three people who already have site access. Use separate signed-in accounts. Each player selects a different leader. Start when everyone is in the lobby. AI fills empty seats, including all three for solo practice.

- **Shop together.** Each figure starts with 15, 10, 8, 6, 5 or 4 copies in Eras 1 through 6 respectively. Select **Shared pool** to see copies still available. Shops and pending Discoveries reserve copies. Refreshing, releasing offers, selling and elimination put copies back. Freezing keeps offers reserved. A triple holds three copies. A Legend earned through Renown holds one.
- **Prepare for 60 seconds.** Scout the rival Courts, then tap the swords and lock a secret Battle Plan. The round starts early once everyone is ready. If time expires the AI completes unfinished orders, including those of disconnected players. Sun Tzu gives eight seconds to react to a locked plan unless Machiavelli blocks the reveal.
- **Watch the campaign.** Both battles resolve on the server. Skip the animation to see results or replay either fight. Three survivors rotate a bye, then the final two fight head to head. Eliminated players can spectate.
- **Leave intentionally.** Open **Room options** in the lobby, Shared pool or round results and confirm your choice. During a match the AI takes over until you return.
- **Rejoin.** Use the same account and room code. The most recent code is remembered in this browser. After six hours without an update the room expires. Room state is independent of the Endless save.

The Worker handles `/api/room` with a D1 binding named `DB`. Apply the ordered SQL files under `drizzle/` before serving. The local preview uses in-memory SQLite under Node 24. The static Python server supports only single-player modes. Multiplayer clients poll for changes, and the first authenticated player request after a deadline advances that phase. Without anyone connected, the room waits for a returning player.

## Endless mode

Each time you defeat all three rivals, you can retire undefeated or begin another chapter.

1. **Keep one Legend.** Pick a portrait to carry that figure and its permanent upgrades forward. If you have no Legends, crown one of your current figures.
2. **Choose one Dynasty Legacy.** Pick from three random options. Each choice lasts for the rest of the run and stacks with previous choices.
3. **Rebuild.** Start at Round 1 in Era 1 with full Stability, the same leader, your chosen Legend and a new shop. Other figures, Edicts, discounts and the list of fallen figures reset. Each new trio of rivals starts with two figures, including a stronger Legend. Rival recruits grow stronger every chapter.

| Legacy | Effect per pick |
|---|---|
| Imperial Treasury | +1 Authority each round |
| Citadel | +6 starting Stability each chapter |
| Royal Scouts | One extra free refresh each round |
| Royal Armory | +1 Attack for new figures |
| Palace Guard | +2 Health for new figures |

[See the chapter victory screen](docs/endless.png)

### Saving a dynasty

The hosted game autosaves one Endless dynasty per signed-in player. On the device where you started, choose **Use this device’s save** if asked to import an earlier run. Tap your leader and choose **Save & Quit**. Once you see **Cloud synced**, sign in with the same account on your other device and choose **Resume**. Classic leaves the dynasty alone.

Your Court, offers, pending choices, Legacies and recent Chronicle travel together. Reloading during combat returns to the resolved report. Reloading during succession returns to that report with the same three Legacy offers. Confirming a replacement, retiring or acknowledging a defeat ends the saved run.

If the connection drops, keep playing on the original device while browser storage is available. Reconnect and check for **Cloud synced** before switching devices. Save & Quit waits for cloud confirmation. If two devices made conflicting changes, compare the two summaries and choose which save to keep. The game cannot merge them.

### Original private preview and development

Use Node 24 to run `npm run build` followed by `npm run validate`. The worker in `dist/server/index.js` serves the game and handles `/api/dynasty`. It requires a private authenticated site that supplies the trusted `oai-authenticated-user-id` header and an R2 binding named `BUCKET`. Only use a gateway that strips any client-supplied identity header and sets it from the authenticated session. Keep the worker behind that gateway.

For a local demo after building, run `npm run dev`. This deliberately uses one fake player and temporary in-memory storage. Never expose the development server as a shared game.

## Core loop

1. **Reign** — Spend Authority to recruit figures, refresh the Court, buy Edicts from the Archive, use your Leader's Decree, or Ascend to the next Era.
2. **Campaign** — Press the crossed swords (or Space). Choose a Battle Plan, then watch your companies fight on Sunfall Keep, Frostveil Pass, or the Ashen Rift. Click anywhere or press Space, Enter, or Escape to skip to the report. Skipping does not change the outcome.
3. **Aftermath** — Surviving champions gain Renown; three copies combine into a Legend and unlock a Discovery; fallen figures are recorded in your Chronicle.

## Chronicle

After your first battle, open the book beside the round number to review your reign. Each page shows both Battle Plans, remaining Stability, Renown and the campaign log. Replay uses the recorded strikes, so watching or skipping a battle never deals damage or grants rewards twice. You can also browse the Chronicle from the results screen. Classic history lasts until you restart or reload. Endless keeps lifetime totals and the latest 24 recordings across chapters. When browser storage is tight, the saved copy retains fewer older recordings.

## Controls

Hover for details, or hold an action icon on touch to preview it without spending Authority. Select a card to pin its controls; click outside or press Escape to dismiss. The bottom icons are **Refresh**, **Freeze**, **Decree**, **Ascend**, and **To Battle**.

| Action | Touch / mouse | Key |
|---|---|---|
| Switch mode / resume at title | Tap Classic, Endless or Resume | `E` / `R` |
| Inspect dynasty / save and quit | Tap your leader, then Save & Quit | `T`, then `S` |
| Pick a Legend after victory | Tap a portrait | `←` / `→` |
| Select a Legacy and continue | Tap a Legacy, then Begin Chapter | `1`–`3`, then `Enter` |
| Retire after victory | Tap Retire and confirm | `R`, then `Enter` or `Esc` to cancel |
| Inspect a Court offer | Tap the card | `1`–`6` |
| Inspect the Archive | Tap the Archive tile | `E` |
| Recruit selected offer / cast Edict | Tap the cart or scroll button | `B` |
| Inspect your next figure | Tap a card in your Court | `Tab` |
| Sell selected figure | Tap the coins button | `S` |
| Reposition selected figure | Tap the arrows | `←` / `→` |
| Refresh Court | Circular-arrow button | `R` |
| Freeze / unfreeze Court | Snowflake button | `F` |
| Use Leader Decree | Scroll button | `D` |
| Ascend | Crown button | `A` |
| Choose Battle Plan | Tap a plan | `1`, `2`, or `3` in the modal |
| To Battle | Crossed-swords button | `Space` / `Enter` |
| Open Chronicle | Book beside the round or View Chronicle on results | `C` |
| Browse previous / next battle | Tap the page arrows | `←` / `→` |
| Watch a battle again | Replay in the report or Chronicle | `P` |
| Close Chronicle | Tap × | `Esc` / `C` |
| Toggle music | Music note | `M` |
| Open Help | `?` at top right | `?` / `H` |
| Inspect rivals | Select a rival portrait or their formation | `J`, `K`, `L` |
| Preview status and actions | Hover or hold an icon | `I` cycles through tips |

## Implemented in this prototype

- 6 playable Leaders with Legacy passives and Decrees.
- 22 recruitable figures across Eras 1–6, plus Rebel tokens.
- 8 Edicts and an Archive that unlocks at Era 2.
- Authority economy, Momentum Ascend discounts, cost reductions, and triple-Legend Discoveries.
- Renown, Legends, permanent buffs, Taunt, Divine Shield, Deathrattles, and Battle Plan modifiers.
- Three AI rivals with recruitment, Ascension, Battle Plans, and their own campaigns.
- Turning Points at Rounds 4, 8, and 12: Age of Revolution, Industrial Age, and Total War.
- Responsive layout for phone, tablet, and desktop.

## Prototype simplifications

- The table is 4 players (you + 3 AI) instead of 8, to keep rounds short and readable.
- The Court generates offers rather than drawing from a single shared copy pool.
- Edicts cast immediately; there is no persistent hand.
- AI rivals do not use Decrees or Edicts.
- Summoned combat tokens do not persist beyond combat.
- The full design document lives separately from this prototype.


## Tests

Run `node --test tests/*.test.mjs` with Node 24 from the repository root. The tests exercise the engine, scene transitions and browser save handling, including simulated cross-device handoffs and conflicting writes against an in-memory bucket.
