# SALIENT

A grimdark sci-fi reverse tower defense game for phones, portrait first and landscape too.
You carry the front line outward from your Core to the enemy hive, planting turrets,
sending troops and running a supply line behind you. The further out you push, the
harder the Thrum swarm.

Static site, no build step. Serve the folder and open it:

    python3 -m http.server 8000

## Playing

- Tap an empty gun pit to build a turret. Tap a turret to upgrade or recycle it.
- Tap a troop card to send a squad from the Core. Red buttons drop trained reserves at the front.
- **Hold** keeps troops at the front line. **Advance** sends them at the next nest.
- Break a nest and a relay drops, opening new gun pits and ore. Lose a relay and everything past it is cut off.
- Extractors fill with alloy or flux; haulers bring it home for supply now and upgrades later.
- Drag to look along the lane, pinch to zoom, or use the lane strip to jump.
- Keyboard: 1 to 6 send troops, space toggles Hold and Advance, arrows move the view, P pauses.

Between operations the home base trains reserves, upgrades squads and turrets, and researches doctrine.
The campaign is 5 planets with 3 operations each. Progress is saved in the browser.

## Code

- `js/data/data.js`: every unit, turret, enemy, planet, operation and research entry
- `js/sim/battle.js`: the battle simulation, with no rendering in it (`BAL` holds the tuning)
- `js/core/`: campaign save and synthesised audio
- `js/gfx/`: renderer and post chain, terrain, effects, procedural models, the three 3D views
- `js/ui/`: in-battle HUD and menu screens
- `tools/balance.mjs`: a bot that plays the campaign headlessly, `node tools/balance.mjs`

Three.js (MIT) is vendored in `vendor/`. Saira and Grenze Gotisch fonts are under the SIL Open Font License.
