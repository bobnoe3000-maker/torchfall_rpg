# SALIENT

A grimdark sci-fi reverse tower defense game for phones, portrait first and landscape too.
You carry the front line outward from your lander to the enemy hive, planting turrets,
sending troops and running a supply line behind you. The further out you push, the
harder the Thrum swarm.

Static site, no build step. Serve the folder and open it:

    python3 -m http.server 8000

## Playing

- Every command sits in one bar at the bottom. Tap anything to swap the bar to its menu.
- Tap an empty gun pit to build. Tap a turret, extractor, squad or lander to upgrade it; turrets, extractors and squads can also be recycled.
- Tap a troop card to send a squad from the lander. Red buttons drop trained reserves at the front.
- Tap open ground to send all troops there to hold, or to drop reserves on that spot. Tap a squad first to order only that squad.
- **Hold** keeps troops at the front line. **Advance** sends them at the next nest. **Move** picks a waypoint.
- Break a nest and a supply lander comes down, opening new gun pits and ore. Lose one and everything past it is cut off.
- Every supply lander can take one job: **Depot** (more supply), **Repair yard**, **Siege battery** (long-range shells) or **Muster hall** (squads arrive there, cheaper). The first is free. Lose the lander and you lose its job.
- Where the lane splits, **Advance** asks which side to take. One is lightly guarded, the other sits on ore that pays double. The nest you leave behind keeps raiding until you clear it.
- Weapons are ballistic, energy, fire or explosive, and each has a creature that shrugs it off. Lean on one kind and the swarm adapts: it takes half damage from it and sends more of that creature. Tap any creature to see what hurts it.
- Turrets go up to Mk IV. At Mk III you pick one of two specialities, such as Gatling or Railbolt for the Sentinel.
- The further out you are, the closer together the swarms come and the more of them tunnel under the line. They pick your weakest sector, and burrows left open grow. Tap the red alert to jump there; bars under the lane strip show how well each sector is defended.
- Tap a lander and press **Fortify** to upgrade every turret in its sector that has a simple next step.
- Extractors fill with alloy or flux; haulers bring it home for supply now and upgrades later.
- Drag to look along the lane, pinch to zoom, or use the lane strip to jump.
- Keyboard: 1 to 6 send troops, space toggles Hold and Advance, arrows move the view, P pauses.

Between missions your starship trains reserves, upgrades squads and turrets, and researches doctrine.
The campaign is 5 planets with 3 missions each, of four kinds:

- **Assault**: push out and break the hive.
- **Siege**: hold until relief arrives. Each nest you break brings it 30 seconds closer.
- **Convoy**: clear the road and bring the Ark to the far gate. Tap it to halt or repair it.
- **Rescue**: reach a downed lander before its hull gives out, then cover its take-off. Tap it to airdrop repairs.

Progress is saved in the browser.

## Code

- `js/data/data.js`: every unit, turret, enemy, planet, operation and research entry
- `js/sim/battle.js`: the battle simulation, with no rendering in it (`BAL` holds the tuning)
- `js/core/`: campaign save and synthesised audio
- `js/gfx/`: renderer and post chain, terrain, effects, procedural models, the three 3D views
- `js/ui/`: in-battle HUD and menu screens
- `tools/balance.mjs`: a bot that plays the campaign headlessly, `node tools/balance.mjs`. Options for single missions are at the top of the file

Three.js (MIT) is vendored in `vendor/`. The Barlow font is under the SIL Open Font License.
