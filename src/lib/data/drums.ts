export const DRUMS = {
	kick: 'kick', snare: 'snare', rim: 'side stick', clap: 'clap', hat: 'closed hats', ohat: 'open hats',
	ride: 'ride', crash: 'crash', floor: 'floor tom', roto: 'rototom', bell: 'cowbell', tamb: 'tambourine', wood: 'woodblock'
} as const;
export type Drum = keyof typeof DRUMS;
