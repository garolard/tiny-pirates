# Weapons: what a port's armory sells

The user's rules: improvements are bought at the ports, a weapon replaces the standard cannons, and a sunk ship loses its improvements.
Everything else here is picked, not asked.

| | Iron cannons | Cluckerbuss | Hellmouth |
|---|---|---|---|
| Price | every hull starts with them | 300 doubloons, in every port | 800 doubloons, in every port |
| Shot | iron ball | live hen | glob of burning pitch |
| Range | 8-58 m | the same | 5-24 m; a glob burns out after 1.5 s |
| Reload | the hull's (2.6-3 s) | the same | 2.5 times that (6.5-7.5 s) |
| Damage | 6-10 a ball | 60% of that | 50% of that, then 16 more by fire |
| On the water | splash | skips up to twice, lower and slower each time, and can still hit | splash |
| On a hit | splinters | hens loose on deck for 5 s: guns reload at half pace, top speed down 25% | a fire: 2 hull a second for 8 s; every hit adds one |

- **Why it is worth the gold**: a short shot can still land, and the target fires back at half pace. **Why iron stays useful**: it sinks a ship faster.
- **The Hellmouth** (user's rules: fire, the closest range, the slowest reload, the deadliest, damage over time). A sloop's volley that lands whole
  takes about 80 hull, 64 of it by fire, against iron's 32; reload counted the two are even. The price is getting within 24 m.
  Fires tick together once a second and credit the captain who lit them. Safe waters put them out, so a burning ship near a port can save itself.
  Fires are not saved: a server restart puts them out.
- The Cluckerbuss has the cannons' range, arc, reload and aim preview. The preview marks the first touch of the water, not the skips.
- A new hit restarts the 5 s; it does not add up. Captains in safe waters or under the spawn shield are spared. Enemy ships suffer the hens too, but
  none carries a bought weapon.
- It shows: brass barrels and a coop, or dragon heads and a brazier, on the ship that has it; hens and a "Hens on deck!" tag, or flames, smoke
  and an "On fire!" tag, on the one that was hit.
- Buying cannot be undone (no refit to iron). The gold is gone with the ship; the weapon does not float up as loot.
- `ship.weapon` lives on the ship (sim/weapons.js), so a respawned sloop, a new ship, has iron cannons. The server writes it in the captain's row
  at once when bought.
