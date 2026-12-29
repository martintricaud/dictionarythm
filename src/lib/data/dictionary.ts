import type { Swing } from '../core/groove';
import { line, par, seq, type Rhythm, type Role } from '../core/rhythm';
import type { Drum } from './drums';

/** How sure you can be that a drummer knows the name. */
export const KNOWN = { 1: 'Any drummer knows this name', 2: 'Most know it, add a reference track', 3: 'Describe it instead of naming it' };
type About = { id: string; name: string; say?: string; heard?: string; ask?: string; known?: keyof typeof KNOWN };
/**
 * `on`: the usual drum, or one per role. `as`: its name on a given drum. `group`: 8ths per pulse, for uneven meters.
 * `ask`: what to say to a drummer in place of the name. A name never contains a drum: a rhythm has no instrument.
 */
export type Entry = About & { rhythm: Rhythm; on: Drum | Record<Role, Drum>; as?: Partial<Record<Drum, string>>; group?: number[] };
export type Layer = { id: string; drum?: Drum; level?: number };
export type GrooveEntry = About & { bpm: number; swing?: Swing; layers: Layer[] };

type Raw = Omit<Entry, 'rhythm'> & ({ mini: string } | { rhythm: Rhythm });
// prettier-ignore
const RAW: Raw[] = [
{id:'four',name:'Quarter notes',as:{kick:'four-on-the-floor'},mini:'x*4',on:'kick',known:1,say:'A hit on every beat. On the kick it is called four-on-the-floor.',heard:'House and disco'},
{id:'back',name:'Backbeat',mini:'[~ x]*2',on:'snare',known:1,say:'Beats 2 and 4.',heard:'Almost all pop and rock'},
{id:'half',name:'Half-time backbeat',as:{kick:'one drop'},mini:'~ x',on:'snare',known:1,say:'Beat 3 only, so the bar feels twice as slow. The same rhythm on the kick, with nothing on 1, is the reggae one drop.',heard:'Bob Marley, “One Drop”'},
{id:'off',name:'Offbeats',as:{snare:'double-time backbeat'},mini:'[~ x]*4',on:'ohat',known:1,say:'Halfway between the beats. Open hats here make disco. On the snare it becomes a double-time backbeat.',heard:'Gloria Gaynor, “I Will Survive” (hats)'},
{id:'onethree',name:'1 and 3',mini:'x*2',on:'kick',known:1,say:'The usual answer to a backbeat.',heard:'Michael Jackson, “Billie Jean” (kick)'},
{id:'one',name:'The one',mini:'x',on:'crash',known:1,say:'Only the first beat of the bar.'},
{id:'beatfour',name:'Beat 4',mini:'~ ~ ~ x',on:'snare',known:1,say:'One late hit, which leaves a hole where beat 2 is expected.',heard:'The Ronettes, “Be My Baby” (snare)'},
{id:'eight',name:'Straight 8ths',mini:'x*8',on:'hat',known:1,say:'Two even hits per beat. They bounce once you choose a swung feel.',heard:'Most rock hi-hats'},
{id:'sixteen',name:'Straight 16ths',mini:'x*16',on:'hat',known:1,say:'Four even hits per beat.',heard:'Disco and funk hi-hats'},
{id:'gallop',name:'Gallop',mini:'[X ~ x x]*4',on:'floor',known:1,say:'One long, two short. Dum, da-da.',heard:'Iron Maiden, “Run to the Hills”'},
{id:'rgallop',name:'Reverse gallop',mini:'[X x x ~]*4',on:'floor',known:2,say:'Two short, one long. It tumbles into the next beat.'},
{id:'train',name:'Train beat',mini:'[g*4 [X g g g]]*2',on:'snare',known:1,say:'Constant quiet 16ths with loud hits on 2 and 4.',heard:'Country and rockabilly'},
{id:'motor',name:'Motorik',mini:'[x x ~ x]*2',on:'kick',known:2,say:'Straight 8ths with beats 2 and 4 left out, where the snare usually goes.',heard:'Neu!, “Hallogallo”'},
{id:'push',name:'1, 3 and the push',mini:'x ~ [x x] ~',on:'kick',known:2,say:'1 and 3 with one extra 8th right after 3.',heard:'The Weeknd, “Blinding Lights” (kick)'},
{id:'bmb',name:'Be My Baby',mini:'x [~ x] x ~',on:'kick',known:1,say:'1, the offbeat after 2, then 3. Put a snare on beat 4 to finish it.',heard:'The Ronettes, “Be My Baby”'},
{id:'charl',name:'Charleston',mini:'x@3 x@5',on:'kick',known:2,say:'1, then the offbeat after 2: the first two hits of a tresillo.',heard:'“The Charleston”'},
{id:'tres',name:'Tresillo',mini:'x@3 x@3 x@2',on:'kick',known:3,ask:'3-3-2',say:'Three hits spread over eight 8ths: 3 + 3 + 2.',heard:'Coldplay, “Clocks” (piano accents)'},
{id:'long',name:'Long 3-3-2',mini:'x@3 x@3 x@3 x@3 x@2 x@2',on:'bell',known:3,ask:'16ths grouped 3-3-3-3-2-2',say:'The same idea over sixteen 16ths: 3 + 3 + 3 + 3 + 2 + 2.'},
{id:'cinq',name:'Cinquillo',mini:'x@2 x x@2 x x@2',on:'bell',known:3,ask:'long-short-long-short-long over 8ths',say:'Five hits over eight 8ths. It is a tresillo with two hits filled in.'},
{id:'haba',name:'Habanera',mini:'x@3 x x@2 x@2',on:'kick',known:3,ask:'3-3-2 with an extra hit on beat 3',say:'A tresillo with one hit added in the middle of the bar.',heard:'Bizet, “Habanera” from Carmen'},
{id:'dembow',name:'Dembow',rhythm:par({low:line('x*4'),high:line('[~@3 x ~@2 x ~]*2')}),on:{low:'kick',high:'snare'},known:2,say:'A fast 3-3-2, twice per bar, over a steady low pulse. The low voice covers the first hit of each 3-3-2.',heard:'Daddy Yankee, “Gasolina”'},
{id:'maqsoum',name:'Maqsoum',rhythm:par({low:line('x*2'),high:line('~ x@2 x@3 x@2')}),on:{low:'kick',high:'rim'},known:3,ask:'low high, high low, high, over 8ths',say:'Dum tek, tek dum, tek. Its hits are spaced like a cinquillo started from its second hit.',heard:'Egyptian pop and dance music'},
{id:'cifte',name:'Çiftetelli',rhythm:seq(par({low:line('x@8'),high:line('~@3 x@3 x@2')}),par({low:line('x@2 x@6'),high:line('~@4 x@4')})),on:{low:'kick',high:'rim'},known:3,ask:'a 3-3-2, then low, low, high, over 8 beats',say:'Eight beats: a tresillo, then dum, dum, tek. This is the bare skeleton, usually filled in with quiet teks.',heard:'Slow belly dance solos'},
{id:'laz',name:'Laz',rhythm:par({low:line('x@2 x@5',3.5),high:line('~@4 x@3',3.5)}),on:{low:'kick',high:'rim'},group:[2,2,3],known:3,ask:'7/8 grouped 2-2-3: low, low, high',say:'Seven 8ths: dum, dum, then a longer tek.',heard:'Dance tunes of the Black Sea coast'},
{id:'para',name:'Paradiddle',rhythm:par({right:line('[X ~ x x ~ x ~ ~]*2'),left:line('[~ x ~ ~ X ~ x x]*2')}),on:{right:'hat',left:'snare'},known:1,say:'Right left right right, left right left left. On one drum it is straight 16ths. Split between two, the hands interlock.'},
{id:'snap',name:'Scotch snap',mini:'[X x@3]*4',on:'snare',known:3,ask:'16th then dotted 8th, accent on the short note',say:'Short, long, with the short note on the beat. It is the reverse of a dotted rhythm, also called Lombard rhythm.',heard:'Scottish strathspeys'},
{id:'fhuelva',name:'Fandango de Huelva',rhythm:line('x x X x X@2',6),on:'clap',known:3,ask:'six beats, accents on 3 and 5',say:'Two bars of 3/4, clapped on 1, 2, 3, 4 and 5. The accents on 3 and 5 pull against the bar.',heard:'Camarón de la Isla, “A la sombra de un laurel”'},
{id:'faband',name:'Fandango abandolao',rhythm:line('[x [x x x]] [x [x x x]] [X x]',3),on:'rim',known:3,ask:'3/4: an 8th and three triplet 16ths, twice, then two 8ths',say:'The guitar strum of the fandangos of Málaga and Lucena, such as rondeñas and jaberas. The accent sits on 3, or on 2 in other accounts.',heard:'The guitar in Boccherini’s “Fandango” quintet, without the accent'},
{id:'fverd',name:'Fandango verdiales',rhythm:line('x X x',3),on:'tamb',known:3,ask:'fast 3/4, accent on 2',say:'One, TWO, three. The fast dance form behind the abandolao family.'},
{id:'fcast',name:'Fandango castanets',rhythm:line('X [x x x x] X [x x x x] X x',3),on:'wood',group:[3,3],known:3,ask:'two bars of 3/8, with a roll on 2, then on 1',say:'Two bars of 3/8 with quick rolls. The accents fall every two 8ths, so they cut across the bars.'},
{id:'fsung',name:'Fandango, sung',rhythm:par({guitar:line('x x x',3),voice:line('x x',3)}),on:{guitar:'kick',voice:'bell'},known:2,ask:'3/4 and 6/8 at the same time',say:'The singer moves in 6/8, two pulses per bar, over a guitar in 3/4, three pulses. It is three against two.'},
{id:'fjaro',name:'Fandango jarocho',rhythm:line('x@2 X x X@2',3),on:'floor',group:[3,3],known:3,ask:'6/8: long, short, short, long, with accents on 3 and 5',say:'The basic footwork of a Veracruz fandango, taught as “café con pan”. The bar starts on “pan”.',heard:'Many sones jarochos, except “Siquisirí”, which accents “pan”'},
{id:'fbask',name:'Fandango vasco',rhythm:line('X x x',1.5),on:'tamb',group:[3],known:3,ask:'fast 3/8, accent on 1',say:'The Basque fandango, reduced to its frame: three even tambourine strokes per bar, with the accent on the first.'},
{id:'son32',name:'Son clave 3-2',mini:'x@3 x@3 x@4 x@2 x@4',on:'wood',known:3,ask:'the Bo Diddley beat',say:'Three spread hits, then two. Rock drummers know it as the Bo Diddley beat.',heard:'Bo Diddley, “Bo Diddley”'},
{id:'son23',name:'Son clave 2-3',mini:'~@2 x@2 x@4 x@3 x@3 x@2',on:'wood',known:3,ask:'the Bo Diddley beat with its halves swapped',say:'The 3-2 clave starting from its second half.'},
{id:'rumba',name:'Rumba clave 3-2',mini:'x@3 x@4 x@3 x@2 x@4',on:'wood',known:3,ask:'the Bo Diddley beat with the third hit one 16th late',say:'Son clave with its third hit pushed one 16th later.'},
{id:'bossa',name:'Bossa clave',mini:'x@3 x@3 x@4 x@3 x@3',on:'rim',known:2,say:'Son clave with its last hit one 16th later.'},
{id:'heart',name:'Bossa pulse',mini:'[x ~ ~ x]*4',on:'kick',known:2,say:'Each beat, plus the 16th just before the next one.'},
{id:'shuf',name:'Shuffled 8ths',mini:'[x ~ x]*4',on:'hat',known:1,say:'Triplets with the middle one missing. Straight 8ths played with the Shuffle feel sound the same.'},
{id:'trip',name:'Triplets',mini:'x*12',on:'hat',known:1,say:'Three even hits per beat.'},
{id:'ghost',name:'Purdie ghosts',mini:'[~ g ~]*4',on:'snare',known:2,say:'Very quiet hits on the middle triplet of each beat.',heard:'Steely Dan, “Home at Last”'},
{id:'three',name:'Three against four',mini:'x*3',on:'bell',known:2,say:'Three even hits across the four beats, so only the first one lines up.'}];
export const RHYTHMS: Entry[] = RAW.map((r) => {
	if ('rhythm' in r) return r;
	const { mini, ...rest } = r;
	return { ...rest, rhythm: line(mini) };
});

const SHUFFLE: Swing = { pair: 1, by: 1 / 3 };
const LIGHT: Swing = { pair: 1, by: 1 / 6 };
const L = (id: string, drum?: Drum, level?: number): Layer => ({ id, drum, level });
// prettier-ignore
export const GROOVES: GrooveEntry[] = [
{id:'money',name:'Money beat',bpm:100,known:1,say:'The default rock beat.',heard:'AC/DC, “Back in Black”',layers:[L('eight','hat'),L('back','snare'),L('onethree','kick')]},
{id:'disco',name:'Disco beat',bpm:116,known:1,say:'Four-on-the-floor with open hats between the beats.',heard:'Gloria Gaynor, “I Will Survive”',layers:[L('off','ohat'),L('sixteen','hat',40),L('back','snare'),L('four','kick')]},
{id:'twobeat',name:'Fast synth-pop two-beat',bpm:171,known:2,say:'A money beat at running speed, very machine-like.',heard:'The Weeknd, “Blinding Lights”',layers:[L('eight','hat'),L('back','snare'),L('push','kick')]},
{id:'motorik',name:'Motorik',bpm:150,known:2,say:'Steady and driving, with almost no fills.',heard:'Neu!, “Hallogallo”',layers:[L('eight','hat'),L('back','snare'),L('motor','kick')]},
{id:'stampede',name:'Stampede',bpm:137,known:3,ask:'gallop on the floor tom, backbeat on the snare',say:'A gallop on the floor tom under a plain backbeat. The name is descriptive, not standard.',heard:'Muse, “Knights of Cydonia” (the gallop)',layers:[L('back','snare'),L('gallop','floor'),L('four','kick')]},
{id:'halft',name:'Half-time',bpm:140,known:1,say:'Same tempo, half the backbeats.',layers:[L('eight','hat'),L('half','snare'),L('one','kick')]},
{id:'doublet',name:'Double-time',bpm:100,known:1,say:'Same tempo, twice the backbeats.',layers:[L('sixteen','hat'),L('off','snare'),L('four','kick')]},
{id:'shuffleg',name:'Shuffle',bpm:120,swing:SHUFFLE,known:1,say:'A money beat with a shuffled feel.',heard:'Stevie Ray Vaughan, “Pride and Joy”',layers:[L('eight','hat'),L('back','snare'),L('onethree','kick')]},
{id:'purdie',name:'Half-time shuffle',bpm:86,swing:SHUFFLE,known:2,say:'Shuffled hats, a snare on 3 and ghost notes in between. With these ghosts it is the Purdie shuffle.',heard:'Toto, “Rosanna”',layers:[L('shuf','hat'),L('half','snare'),L('ghost','snare'),L('one','kick')]},
{id:'motown',name:'Motown beat',bpm:128,known:2,say:'Snare on all four beats.',heard:'Roy Orbison, “Oh, Pretty Woman”',layers:[L('eight','tamb'),L('four','snare'),L('onethree','kick')]},
{id:'ronettes',name:'Be My Baby beat',bpm:130,known:1,say:'Three kicks and one late snare.',heard:'The Ronettes; The Jesus and Mary Chain, “Just Like Honey”',layers:[L('eight','tamb',40),L('beatfour','snare'),L('bmb','kick')]},
{id:'diddley',name:'Bo Diddley beat',bpm:104,known:2,say:'Son clave on the toms with constant shakers.',heard:'Bo Diddley, “Bo Diddley”',layers:[L('sixteen','tamb',40),L('son32','floor'),L('four','kick',40)]},
{id:'traing',name:'Train',bpm:112,known:1,say:'Running snare over a steady kick.',layers:[L('train','snare'),L('four','kick')]},
{id:'onedrop',name:'One drop',bpm:76,swing:LIGHT,known:2,say:'Nothing on 1. Kick and side stick land together on 3.',heard:'Bob Marley, “One Drop”',layers:[L('eight','hat'),L('half','rim'),L('half','kick')]},
{id:'reggaeton',name:'Reggaeton',bpm:94,known:2,say:'Dembow is the whole groove.',heard:'Daddy Yankee, “Gasolina”',layers:[L('dembow')]},
{id:'bossag',name:'Bossa nova',bpm:66,known:2,say:'Bossa clave on the side stick. It is often written in two bars, with the tempo doubled.',layers:[L('sixteen','hat',40),L('bossa','rim'),L('heart','kick',40)]}];
