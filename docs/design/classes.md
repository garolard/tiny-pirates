# Ship classes: what a port's shipwright builds

The user's rules: three levels (like Sea of Thieves), 500 doubloons for the second and 2000 for the third, each with one more cannon slot, and a
sunk ship loses its improvements. Everything else here is picked, not asked. Numbers: sim/hulls.js (`CLASSES`, `KINDS`, `HULLS`).

| | Sloop | Brigantine | Galleon (`flagship`) |
|---|---|---|---|
| Price | every captain starts with it | 500 | 2000 |
| Guns a side | 4 | 5 | 6 |
| Hull | 100 | 140 | 180 |
| Top speed (m/s) | 9 | 8.4 | 7.8 |
| Turn (rad/s) | 0.75 | 0.64 | 0.52 |
| Reload (s a side) | 2.6 | 2.8 | 3 |

- One step at a time: the Galleon needs the Brigantine, so it costs 2500 in all. No way back down but sinking.
- The new hull is sound; weapon and cargo move over. The hold stays 20 tons.
- **Why stay small**: a sloop is faster, turns tighter, is harder to hit and costs nothing to lose.
- The enemy's brig and galleon are other kinds with their own numbers; the kind is `flagship` so the two galleons never mix.
- A sunk captain wakes in a sloop with half a hull. The server writes the ship in the captain's row at once when bought.
