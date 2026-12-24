// AFTERLIGHT world data: districts, people, quests, shops and collectibles.
// Every entry is hand-placed so no two neighbours share an identity.

export const WORLD = { half: 238, canalZ: 96, canalHalf: 13 };

export const DISTRICTS = [
  { id: 'harbor', name: 'OLD HARBOR', x: -158, z: 52, w: 150, d: 190,
    ground: 0x8a7a5c, palette: [0xc96e63, 0x267c7c, 0xe8d8ae, 0x7fb3a8, 0xd9a64f, 0xa85f4d],
    roofs: ['gable', 'hip', 'gable', 'shed'], sign: 'wood', veg: 'palm',
    blurb: 'Fishing houses on stilts, salt plaster, hand-painted boards.' },
  { id: 'bazaar', name: 'NEON BAZAAR', x: -28, z: 18, w: 150, d: 170,
    ground: 0x6d5a63, palette: [0x715a91, 0x42a9a3, 0xd9a64f, 0xc96e63, 0x35485b, 0x91b9a3],
    roofs: ['flat', 'mansard', 'dome', 'sawtooth'], sign: 'neon', veg: 'shrub',
    blurb: 'Stacked shops, glowing signs, lanterns over wet stone.' },
  { id: 'clock', name: 'CLOCKWORK HEIGHTS', x: 142, z: -104, w: 170, d: 150,
    ground: 0x9a927c, palette: [0xe9dfc4, 0xcbb98a, 0x9fb4c4, 0xd8c9a3, 0xb08d57, 0xe3d3ae],
    roofs: ['dome', 'hip', 'mansard', 'gable'], sign: 'brass', veg: 'trim',
    blurb: 'Pale limestone, copper domes and the great clock.' },
  { id: 'iron', name: 'IRONWORKS', x: 150, z: 96, w: 160, d: 190,
    ground: 0x6e5c4e, palette: [0xa95c3d, 0x8a5a44, 0x5c5148, 0xb98a4a, 0x7a4a38, 0x6b6f66],
    roofs: ['sawtooth', 'shed', 'flat', 'gable'], sign: 'paint', veg: 'weed',
    blurb: 'Brick, rust, cranes and the tidal engine.' },
  { id: 'verdant', name: 'VERDANT BASIN', x: -156, z: -132, w: 160, d: 150,
    ground: 0x4d7a4a, palette: [0x8a6a48, 0x5f7a52, 0xa88a5c, 0x4d6b57, 0xc2a878, 0x6b8a5e],
    roofs: ['thatch', 'gable', 'hip', 'thatch'], sign: 'carved', veg: 'mangrove',
    blurb: 'Mangrove roots, boardwalks and garden huts.' },
  { id: 'beacon', name: 'BEACON POINT', x: 0, z: 196, w: 190, d: 84,
    ground: 0x7d7a68, palette: [0xe9dfc4, 0xd8c9a3, 0x9fb4c4, 0xcbb98a],
    roofs: ['hip', 'dome', 'gable'], sign: 'brass', veg: 'grass',
    blurb: 'The lighthouse island at the mouth of the delta.' },
];

export const SHOP_NAMES = [
  'SALT & SOUL', 'BLUE ANCHOR', 'SUNDRIP CAFE', 'MOON CIRCUIT', 'TIDE TABLE',
  'PAPER MOON', 'COPPER & COIL', 'SUGAR FOG', 'WAVEFORM RECORDS', 'LAST LIGHT TEA',
  'THE GILDED EEL', 'NET & NEEDLE', 'HARBOUR BOOKS', 'EMBER BAKERY', 'VELVET ROPE',
  'TINY TEMPLE', 'ORANGE UMBRELLA', 'THE CLOCK DOCTOR', 'MANGO CLUB', 'LANTERN NOODLES',
  'RUST & ROSES', 'THE FERRYMAN', 'PEARL DIVER', 'SIGNAL & SONS', 'THE WET MARKET',
  'GOLDEN HOUR', 'THE NET LOFT', 'CINNAMON DOCKS', 'THE TIDE POOL', 'BRASS MONKEY',
  'THE LONG PIER', 'SORREL & SMOKE', 'THE CARTOGRAPHER', 'IVORY TACKLE', 'THE DRY DOCK',
  'PLUM BLOSSOM', 'THE ENGINE ROOM', 'SEAGLASS STUDIO', 'THE NIGHT FERRY', 'AMBER ALLEY',
  'THE ROPE WALK', 'JUNIPER HOUSE', 'THE SALT CELLAR', 'COPPER KETTLE', 'THE FOG BELL',
  'MARIGOLD INN', 'THE ANCHORITE', 'VELVET TIDE', 'THE GLASSWORKS', 'HOLLOW CROWN',
  'THE PUMP HOUSE', 'SABLE & SONS', 'THE LOOKOUT', 'TAMARIND ROW', 'THE BILGE PUMP',
  'OPAL ARCADE', 'THE KEEL HOUSE', 'FENNEL & FERN', 'THE SIGNAL BOX', 'CORAL COURT',
  'THE WINCH HOUSE', 'LUMEN LABORATORY', 'THE TIDAL POOL', 'HARBOUR LIGHTS', 'THE LAST LANTERN',
  'MOTHER OF PEARL', 'THE DREDGER', 'SORREL HOUSE', 'THE BELL FOUNDRY', 'WISTERIA WALK',
  'THE PUMP ROOM', 'ANCHOR & OAK', 'THE LANTERN MAKER', 'SEAWARD HOUSE', 'THE COPPER REEF',
];

export const NPC_DEFS = [
  ['MIRA', 'harbor', 'fishmonger', 0xd9a64f, 0xb33a2e, 'bob', 'Fresh eel! Still arguing with the bucket!'],
  ['TOMA', 'harbor', 'docker', 0x4d7a52, 0x2e2e2e, 'bald', 'Three crates before the tide turns, Kai.'],
  ['OLD PETRA', 'harbor', 'net-mender', 0x7fb3a8, 0xd8d8d8, 'bun', 'Every knot remembers a storm, child.'],
  ['JAX', 'bazaar', 'radio tech', 0x35485b, 0x1c1c22, 'afro', 'Your radio hums in B-flat. The city is listening.'],
  ['NERI', 'bazaar', 'photographer', 0xe8d8ae, 0x7a4a9e, 'long', 'Stand there — the neon loves your jacket.'],
  ['ODO', 'bazaar', 'cook', 0x5f7a52, 0x3a2a1c, 'moustache', 'Taste. No, really. The soup insists.'],
  ['LUNE', 'bazaar', 'violinist', 0xc95a8a, 0xe8e4da, 'short', 'I play for the lanterns. They pay in light.'],
  ['SABLE', 'bazaar', 'courier', 0x267c7c, 0x22242e, 'cap', 'Lost a parcel somewhere between two bridges.'],
  ['VERA', 'clock', 'clockmaker', 0x9fb4c4, 0x5c4030, 'bun', 'The clock is four minutes proud of itself.'],
  ['HUGO', 'clock', 'clerk', 0xe9dfc4, 0x8a8a8a, 'flat', 'Forms in triplicate. The tide accepts no copies.'],
  ['INAS', 'clock', 'guide', 0xb08d57, 0x2e1f16, 'long', 'From the plaza you can see all six districts argue.'],
  ['BRAM', 'iron', 'mechanic', 0xa95c3d, 0x1c1c1c, 'mohawk', 'The tidal engine coughs, but she remembers work.'],
  ['KET', 'iron', 'welder', 0x5c5148, 0xd9683d, 'cap', 'Sparks are just small, honest stars.'],
  ['RUTH', 'iron', 'foreman', 0xb98a4a, 0x6b4a2e, 'bob', 'Crane two lifts at dawn. Mind the shadow.'],
  ['FEN', 'verdant', 'gardener', 0x34865a, 0x2e4a2e, 'long', 'The mangroves hold the city up by its ankles.'],
  ['WREN', 'verdant', 'naturalist', 0xa88a5c, 0xc9a86a, 'short', 'Count the herons. They count you back.'],
  ['SOLA', 'verdant', 'fisher', 0x42a9a3, 0x1f2a22, 'bun', 'Quiet water, loud fish. That is the rule.'],
  ['KEEPER ANSEL', 'beacon', 'lighthouse keeper', 0x35485b, 0xd8d8d8, 'beard', 'Thirty years dark. She is only sleeping, Kai.'],
  ['PIA', 'beacon', 'maintenance', 0xd9683d, 0x3a2a4a, 'ponytail', 'The lens is clean. It just needs a heart.'],
  ['MARO', 'harbor', 'boatwright', 0x8a6a48, 0x4a3220, 'cap', 'A boat is a house that trusts the water.'],
  ['TILLY', 'bazaar', 'lantern maker', 0xef62b4, 0x2e2e3e, 'ponytail', 'Paper, bamboo, patience. In that order.'],
  ['OSKAR', 'clock', 'tram driver', 0x6b7a8a, 0xd8d8d8, 'flat', 'Next tram to everywhere, eventually.'],
  ['GRETA', 'iron', 'engineer', 0x7a4a38, 0xb33a2e, 'bob', 'Pressure is just enthusiasm with nowhere to go.'],
  ['YUSUF', 'verdant', 'herbalist', 0x5f7a52, 0x222222, 'beard', 'This leaf cures everything except impatience.'],
  ['CLEO', 'harbor', 'singer', 0xc96e63, 0x1c1420, 'long', 'I sing the ferry in. It pretends not to listen.'],
  ['DANTE', 'bazaar', 'arcade keeper', 0x715a91, 0x101018, 'mohawk', 'High score is mine. The machine fears me.'],
  ['MABEL', 'clock', 'archivist', 0xcbb98a, 0xe8e4da, 'bun', 'We keep the citys memory dry, mostly.'],
  ['STEN', 'iron', 'crane operator', 0x6b6f66, 0x8a8a8a, 'bald', 'From up there, the delta looks like a hand.'],
  ['LILY', 'verdant', 'beekeeper', 0xd9a64f, 0x6b4a2e, 'ponytail', 'The bees voted. More flowers, they said.'],
  ['NOOR', 'beacon', 'signal watcher', 0x9fb4c4, 0x1f2a3a, 'long', 'Ships still look for her light. Every night.'],
];

export const MAIN_QUESTS = [
  { title: 'I · THE BROKEN SIGNAL', text: 'Talk to Keeper Ansel\'s technician, Jax, in Neon Bazaar.',
    target: 'npc:JAX', reward: 40 },
  { title: 'II · A MARKET OF SPARKS', text: 'Recover 3 signal coils from the Neon Bazaar stalls.',
    target: 'coils', need: 3, reward: 80 },
  { title: 'III · RUST BENEATH THE RAIN', text: 'Restart the Ironworks tidal engine: throw 3 switches.',
    target: 'switches', need: 3, reward: 110 },
  { title: 'IV · THE GREENWAY AND THE CLOCK', text: 'Wake the Verdant and Clockwork repeaters.',
    target: 'repeaters', need: 2, reward: 130 },
  { title: 'V · THE LAST LIGHT', text: 'Climb the lighthouse and fit the Copper Relay.',
    target: 'beacon', reward: 200 },
];

export const SIDE_QUESTS = [
  { id: 'ledger', giver: 'MIRA', title: "The Fisherman's Ledger",
    text: 'Find 3 catch notes around Old Harbor.', need: 3, reward: 80, kind: 'note' },
  { id: 'lanterns', giver: 'TILLY', title: 'Lanterns for Lune',
    text: 'Hang 4 lanterns along Lantern Row.', need: 4, reward: 70, kind: 'lantern' },
  { id: 'tune', giver: 'LUNE', title: 'A Tune Across Water',
    text: 'Wake 3 street music points.', need: 3, reward: 90, kind: 'music' },
  { id: 'courier', giver: 'SABLE', title: 'The Missing Courier',
    text: 'Follow 3 parcel clues across the bridges.', need: 3, reward: 100, kind: 'clue' },
  { id: 'heartworks', giver: 'BRAM', title: 'Ironworks, Heartworks',
    text: 'Prime 3 workshop machines.', need: 3, reward: 120, kind: 'machine' },
  { id: 'roots', giver: 'FEN', title: 'Roots Need Water',
    text: 'Open 4 irrigation gates in Verdant Basin.', need: 4, reward: 100, kind: 'gate' },
  { id: 'gears', giver: 'VERA', title: "The Clockmaker's Debt",
    text: 'Recover 5 brass gears in Clockwork Heights.', need: 5, reward: 130, kind: 'gear' },
  { id: 'memory', giver: 'KEEPER ANSEL', title: "A Keeper's Memory",
    text: 'Find 4 keeper memos near Beacon Point.', need: 4, reward: 150, kind: 'memo' },
];

export const SHOPS = [
  { name: 'SIGNAL & SONS', district: 'bazaar', x: -52, z: 34,
    goods: [['Signal Coil Charm', 45], ['Neon Lantern', 30], ['Rain Jacket Patch', 25]] },
  { name: 'NET & NEEDLE', district: 'harbor', x: -150, z: 30,
    goods: [['Harbor Snack', 12], ['Brass Token', 20], ['Fishing Lure', 18]] },
  { name: 'THE CLOCK DOCTOR', district: 'clock', x: 128, z: -84,
    goods: [['Pocket Sundial', 60], ['Brass Gear Pin', 35], ['Ivory Compass', 75]] },
];

export const COLLECTIBLE_KINDS = [
  ['Beacon Lens Shard', 0xffd27a, 20],
  ['Tide Note', 0x9ff3e2, 15],
  ['Brass Token', 0xf2c14e, 15],
  ['Driftwood Charm', 0xef8ab4, 15],
];

export const DIALOG_EXTRA = [
  'The generator hum changed last night. Did you hear it?',
  'When the beacon wakes, the whole delta will answer.',
  'Mind the canal steps after rain. They shine like teeth.',
  'Every district argues, but they all look at the lighthouse.',
  'You run messages faster than the tide, Kai.',
];
