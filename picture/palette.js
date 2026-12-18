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

export const WOOD = {
  hullDark: 0x4e2a14,
  hull: 0x6e3c1c,
  hullLight: 0x8a5428,
  trim: 0xd9a23a,
  deck: 0xb77d45,
  deckDark: 0x9a6536,
  mast: 0x3e2410,
  port: 0x1b120c,
  waterline: 0xe8f0f0,
};

export const SAIL = { cloth: 0xf2e7c9, shade: 0xd8c9a4 };

/** Team colors: flag, sail emblem */
export const TEAMS = {
  player: { flag: 0x15110f, emblem: 0x15110f, mark: 0xf4f0e6 },
  enemy: { flag: 0xc0262d, emblem: 0xc0262d, mark: 0xf2c230 },
};

export const LIGHT = {
  sun: 0xfff0d6, sunStrength: 2.6,
  sky: 0xbfe9ff, ground: 0x1d5a7a, hemiStrength: 1.35,
  sunDir: [0.45, 0.85, 0.35],   // toward the sun: high, from the upper right of the screen, so shadows fall down-left onto the water
};

/** Steps per color channel in the final posterize (pixel-art banding); 0 turns it off */
export const POSTERIZE = 20;
