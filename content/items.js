// Items the sloop can carry in its hold. Doubloons weigh nothing; every other piece takes one ton of the hold (game/hold.js sets the limit).
// price = what one piece is worth in doubloons (shown in the ship window; there is no market yet). Loot that floats on the sea is game/loot.js.
export default {
  gold: { name: 'Doubloons', desc: 'Spanish gold, counted by the coin.', stack: 99999, weight: 0, price: 1 },
  planks: {
    name: 'Timber planks', desc: 'Seasoned oak. Use one to patch 20 points of hull.', weight: 1, price: 4,
    consume: true,
    canUse: e => e.ops.can('ship.repair', { amount: 20 }).ok || 'hullSound',
    use: e => { e.ops.run('ship.repair', { amount: 20 }); },
  },
  rum: { name: 'Barrel of rum', desc: 'Dark Caribbean rum.', weight: 1, price: 12 },
  spices: { name: 'Crate of spices', desc: 'Pepper, clove and nutmeg.', weight: 1, price: 25 },
  silk: { name: 'Bolt of silk', desc: 'Fine silk bound for the colonies.', weight: 1, price: 40 },
};
