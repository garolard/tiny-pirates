# Weapons: what a port's armory sells

The user's rules: improvements are bought at the ports, a weapon replaces the standard cannons, and a sunk ship loses its improvements.
Everything else here is picked, not asked.

| | Iron cannons | Cluckerbuss |
|---|---|---|
| Price | every hull starts with them | 300 doubloons, in every port |
| Shot | iron ball | live hen |
| Damage | 6-10 a ball | 60% of that |
| On the water | splash | skips up to twice, lower and slower each time, and can still hit |
| On a hit | splinters | hens loose on deck for 5 s: guns reload at half pace, top speed down 25% |

- **Why it is worth the gold**: a short shot can still land, and the target fires back at half pace. **Why iron stays useful**: it sinks a ship faster.
- Range, arc, reload and the aim preview are the cannons'. The preview marks the first touch of the water, not the skips.
- A new hit restarts the 5 s; it does not add up. Captains in safe waters or under the spawn shield are spared. Enemy ships suffer the hens too, but
  none carries the weapon.
- It shows: brass barrels and a coop on the ship that has it, hens and a "Hens on deck!" tag on the one that was hit.
- Buying cannot be undone (no refit to iron). The gold is gone with the ship; the weapon does not float up as loot.
- `ship.weapon` lives on the ship (sim/weapons.js), so a respawned sloop, a new ship, has iron cannons. The server writes it in the captain's row
  at once when bought.
