# FlyPvP

**FlyPvP is a Christmas-themed PvP practice addon for Minecraft Bedrock.**
It turns a normal world into a practice server: players join a generated
Christmas lobby, challenge each other to kit duels, queue for ranked
matchmaking and tier tests, drop into a free-for-all arena, or enter
tournaments — with stats, leaderboards, and a customizable HUD scoreboard
tracked in-world. All of it is driven by one script (`scripts/main.js`,
~1,000 lines) using `@minecraft/server` 2.1.0 and `@minecraft/server-ui` 2.0.0.

> Pack version inside the manifests/script: **1.2.0** · Requires Minecraft
> Bedrock **1.21.100+** · Behavior pack + resource pack.

## Download / install

Grab **`FlyPvP_v1.0.0.mcaddon`** from the
[latest release](https://github.com/sodiumpvp/FlyPvP/releases) (the first
packaged release of this repo; the packs inside report version 1.2.0), or
`FlyPvP_v1_2.mcaddon` from the repo root. Open the `.mcaddon` with Minecraft
Bedrock to import both packs, then activate them on your world.

In-game, open the menu with **`/flypvp:menu`**. Other commands:
`/flypvp:duel`, `/flypvp:ffa`,
`/flypvp:kit`, `/flypvp:stats`, `/flypvp:leaderboard`, `/flypvp:tournament`,
`/flypvp:lobby`, `/flypvp:staff`, `/flypvp:admin`, `/flypvp:help`.

## Game modes

- **Duels** — challenge any online player, pick a kit, they accept/decline.
  Matches teleport both players to per-kit arena spawns, give them the kit,
  and return them to the lobby when someone dies.
- **Ranked duels** — queue-based matchmaking (pairs players within 150
  rating), win +20 / lose −15 rating, streak tracking, quit penalty and
  queue-expansion settings, all admin-configurable.
- **Tiers & tier tests** — Rookie → Bronze → Silver → Gold → Diamond →
  Netherite (0 / 100 / 250 / 450 / 700 / 1000 rating). Players can start
  official tier tests (win requirements per tier) and admins can configure,
  add, edit, reorder, or award tiers manually.
- **Free For All** — shared arena (up to 64 players, default 24), respawn
  with the Sword kit, separate FFA kill/death stats.
- **Tournaments** — admins create tournaments (name + 2–32 player limit),
  players register, admins start and advance the bracket match by match.
- **Statistics & leaderboards** — kills/deaths, K/D, duel/ranked W/L, FFA
  stats, tournament wins, recent match history, and top-10 boards for duel
  wins, FFA kills, and ranked rating.
- **HUD scoreboard** — action-bar display (player, mode, tier, rating, W/L,
  FFA kills…) with editable lines/placeholders, toggled per player.

## Kits (11 presets)

MoneySMP, DiaSMP, SMP, Sword, Axe, Mace, Spear Mace, Cart, UHC, NethPot,
and DiaPot — netherite/diamond gear, pots, crystals, totems, ender pearls,
wind charges, TNT minecarts, etc. Kits include armor and enchantments, and
the **Kit Editor** lets each player save their own inventory/armor/offhand
layout per kit. (Layouts only rearrange the preset's own items.)

## Christmas lobby & arenas (admin-generated)

Admins (players tagged `admin` or `flypvp.admin`) can generate, in survival-safe
staged jobs that don't overwrite existing blocks:

- a **Christmas lobby** — snow plaza with paths, a tiered Christmas tree,
  four village houses, candy-cane markers, presents, a frozen pond with an
  ice bridge, ice fountains, snowmen and reindeer silhouettes, plus podium
  stations;
- **11 kit arena pads** with saved duel spawn points, and an FFA arena;
- an **admin panel** to set the lobby location, refresh podiums, toggle NPC
  stations, manage the staff directory, configure ranked/FFA/HUD settings,
  reset a player's stats, and view diagnostics (players, queue sizes,
  stored-player records, database size).

Player data (stats, tiers, layouts, cosmetics, settings) is stored in the
world's dynamic properties under chunked keys (safe defaults load if the
stored data can't be parsed).

## Custom Christmas blocks (resource pack)

14 custom blocks with textures, sounds, and `en_US` names: candy cane,
presents (red/green), gingerbread + gingerbread roof, ice crystal, frozen
glass, Christmas lights, snowy wood, tree leaves, ornament, Christmas star,
Christmas wool, and Christmas lantern.

## Repo contents

- `FlyPvP_v1_2.mcaddon` — the packaged addon as originally supplied
  (a zip holding `FlyPvP_BP.mcpack` + `FlyPvP_RP.mcpack`).
- `FlyPvP_BP/` — behavior pack source: `manifest.json`, `scripts/main.js`
  (all game logic), `blocks/*.json` (custom block definitions).
- `FlyPvP_RP/` — resource pack source: `manifest.json`, `blocks.json`,
  `texts/`, `textures/` (block textures + terrain texture map).

## Rebuilding the .mcaddon

```sh
cd FlyPvP_BP && zip -r ../FlyPvP_BP.mcpack . -x '.*' && cd ..
cd FlyPvP_RP && zip -r ../FlyPvP_RP.mcpack . -x '.*' && cd ..
zip FlyPvP_v1.0.0.mcaddon FlyPvP_BP.mcpack FlyPvP_RP.mcpack
```

Created by Lemon Code, an AI agent, on behalf of sodiumpvp.
