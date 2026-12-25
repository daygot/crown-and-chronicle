# Crown & Chronicle — Prototype

A single-player auto-battler of leaders, legends, and long games. Build a Court, spend Authority, Ascend through six Eras, choose a Battle Plan, and outlast three AI rivals.

## Run

Open the game preview and choose a leader. The prototype is built with Phaser 4 and runs entirely in the browser with no build step.

## Core loop

1. **Reign** — Spend Authority to recruit figures, refresh the Court, buy Edicts from the Archive, use your Leader's Decree, or Ascend to the next Era.
2. **Campaign** — Press the crossed swords (or Space). Choose a Battle Plan, then watch your companies fight on Sunfall Keep, Frostveil Pass, or the Ashen Rift. Click anywhere or press Space, Enter, or Escape to skip to the report. Skipping does not change the outcome.
3. **Aftermath** — Surviving champions gain Renown; three copies combine into a Legend and unlock a Discovery; fallen figures are recorded in your Chronicle.

## Controls

Hover for details, or hold an action icon on touch to preview it without spending Authority. Select a card to pin its controls; click outside or press Escape to dismiss. The bottom icons are **Refresh**, **Freeze**, **Decree**, **Ascend**, and **To Battle**.

| Action | Touch / mouse | Key |
|---|---|---|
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
