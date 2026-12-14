# FlyPvP

FlyPvP Minecraft Bedrock addon — v1.2.

## Install

Download `FlyPvP_v1_2.mcaddon` from this repo and open it with Minecraft
Bedrock (or import it via your world's behavior/resource packs). The addon
requires Minecraft `1.21.100` or newer (`min_engine_version` in the pack
manifests).

## Contents

- `FlyPvP_v1_2.mcaddon` — the packaged addon (a zip containing the behavior
  pack and resource pack below), ready to import into Minecraft.
- `FlyPvP_BP/` — unpacked behavior pack source:
  - `manifest.json` — FlyPvP Behavior Pack v1.2.0 (`@minecraft/server` 2.1.0,
    `@minecraft/server-ui` 2.0.0)
  - `scripts/main.js` — main script logic
  - `blocks/` — custom block definitions
- `FlyPvP_RP/` — unpacked resource pack source:
  - `manifest.json` — FlyPvP Resource Pack v1.2.0
  - `blocks.json`, `texts/`, `textures/` — block textures and localisation

## Rebuilding the .mcaddon

Zip each pack folder into its `.mcpack`, then zip both `.mcpack` files into a
single `.mcaddon`:

```sh
cd FlyPvP_BP && zip -r ../FlyPvP_BP.mcpack . && cd ..
cd FlyPvP_RP && zip -r ../FlyPvP_RP.mcpack . && cd ..
zip FlyPvP_v1_2.mcaddon FlyPvP_BP.mcpack FlyPvP_RP.mcpack
```
