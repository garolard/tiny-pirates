// @ts-check
// Every color and key value of the picture, in one place. Judged against references/ (the pixel-art sea shots): turquoise shallows over sand and reef,
// deep blue water between, warm wood ships with cream sails, white foam and caustic lines.

export const SEA = {
  deep: 0x193572,       // open water between the shallows
  mid: 0x187cac,
  shallow: 0x1cc3cc,    // over sand
  sand: 0x79e8c9,       // the brightest shallow
  reef: 0x148b87,       // weed and coral blobs on the sand
  coral: 0xf08c79,
  foam: 0xeefcff,
  caustic: 0xb8f4ff,
  background: 0x193572,
};

// Lantern glass and shaded windows take the night signal in the shared voxel material.
export const GLASS = 0xffcb58, WINDOW = 0x204752;

export const WOOD = {
  hullDark: 0x361b29,
  hull: 0x6f3022,
  hullLight: 0xaa4e28,
  trim: 0xffbf4b,
  deck: 0xe19a50,
  deckDark: 0xc47a3f,
  mast: 0x502726,
  port: 0x1b120c,
  waterline: 0xe8f0f0,
};

export const SAIL = { cloth: 0xfff9df, shade: 0xe4c287 };

/** The Cluckerbuss: its hens and its brass barrels */
export const HEN = { body: 0xfffaf0, wing: 0xd9b07a, comb: 0xe8283a, beak: 0xffb02e };
export const BRASS = { barrel: 0xd98f2b, bell: 0xffd75e };

/** The Hellmouth's dragon heads; their throats are GLASS, so they glow at night */
export const DRAGON = { neck: 0x6b1a1c, jaw: 0xc9302a, horn: 0xffbf4b };

/** Team colors: flag, sail emblem */
export const TEAMS = {
  player: { flag: 0x142039, emblem: 0x142039, mark: 0xf4f0e6 },
  enemy: { flag: 0xea2338, emblem: 0xea2338, mark: 0xf2c230 },
};

export const LIGHT = {
  sun: 0xfff0d6, sunStrength: 2.6,
  sky: 0xbfe9ff, ground: 0x1d5a7a, hemiStrength: 1.35,
  sunDir: [0.45, 0.85, 0.35],   // toward the sun: high, from the upper right of the screen, so shadows fall down-left onto the water
};

/** Steps per color channel in the final posterize (pixel-art banding); 0 turns it off */
export const POSTERIZE = 20;
