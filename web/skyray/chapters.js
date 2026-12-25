// The four seas. Colours are linear light; angles are degrees (az 0 = straight ahead, positive = right).
export const CHAPTERS = [
  { name: 'Amber Strait', need: 90, waterTop: [.34, .52, .40], waterLow: [.012, .085, .105], biome: 0, sun: [15, 7.5], disc: .99972, sunCol: [9.5, 4.3, 1.55], zen: [.08, .20, .46], mid: [.42, .38, .44], hor: [1.55, .72, .34], glow: [3.2, 1.35, .42],
    cloud: [.50, .8, 900, 2300], cLight: [4.4, 2.0, .85], cShade: [.24, .22, .32], haze: .000055,
    ambTop: [.42, .42, .52], ambLow: [.42, .24, .13], fog: .00085, mist: .13, deep: [.010, .040, .050], scatter: [.10, .19, .13], chop: .62, foam: .35, swell: .55,
    glowCol: [.25, 1.0, .95], tintLo: [.96, .98, 1.06], tintHi: [1.04, 1.0, .95], sat: 1.08, expo: .74, shaft: .20, night: 0, aurora: 0, falling: null, chord: [146.83, 220, 277.18, 329.63, 440] },
  { name: 'The Squall', need: 130, waterTop: [.12, .27, .28], waterLow: [.010, .040, .055], biome: 1, sun: [-22, 24], disc: .9999, sunCol: [.75, .85, .95], zen: [.045, .06, .08], mid: [.12, .15, .175], hor: [.36, .42, .44], glow: [.55, .62, .60],
    cloud: [.80, 1, 600, 2400], cLight: [.62, .68, .72], cShade: [.052, .062, .078], haze: .000085,
    ambTop: [.30, .35, .40], ambLow: [.09, .12, .13], fog: .0021, mist: .40, deep: [.008, .026, .032], scatter: [.05, .17, .15], chop: 1.05, foam: 1.0, swell: 1.9,
    glowCol: [.35, .85, 1.3], tintLo: [.93, 1.0, 1.06], tintHi: [.98, 1.01, 1.02], sat: .92, expo: 1.25, shaft: .10, night: 0, aurora: 0, falling: 'rain', chord: [130.81, 196, 233.08, 311.13, 392] },
  { name: 'Aurora Shelf', need: 165, waterTop: [.030, .17, .27], waterLow: [.003, .016, .045], biome: 2, sun: [-13, 17], disc: .99968, sunCol: [1.05, 1.35, 1.9], zen: [.004, .009, .026], mid: [.010, .026, .055], hor: [.035, .085, .125], glow: [.10, .16, .24],
    cloud: [.30, .6, 1000, 1700], cLight: [.16, .22, .32], cShade: [.010, .018, .032], haze: .00006,
    ambTop: [.060, .165, .185], ambLow: [.020, .050, .080], fog: .0009, mist: .20, deep: [.002, .012, .022], scatter: [.010, .06, .075], chop: .48, foam: .25, swell: .5,
    glowCol: [.12, 1.0, 1.45], tintLo: [.92, 1.0, 1.10], tintHi: [.97, 1.02, 1.03], sat: 1.10, expo: 1.55, shaft: .16, night: 1, aurora: 1, falling: 'snow', chord: [164.81, 246.94, 329.63, 369.99, 493.88] },
  { name: 'Blossom Reef', need: 200, waterTop: [.22, .85, .95], waterLow: [.012, .20, .36], biome: 3, sun: [58, 34], disc: .99985, sunCol: [5.6, 5.0, 4.1], zen: [.055, .20, .62], mid: [.20, .47, .92], hor: [.80, 1.02, 1.18], glow: [.9, .75, .5],
    cloud: [.47, 1, 800, 2600], cLight: [2.5, 2.35, 2.15], cShade: [.40, .52, .72], haze: .00004,
    ambTop: [.52, .74, 1.05], ambLow: [.22, .40, .40], fog: .00062, mist: .06, deep: [.004, .110, .150], scatter: [.05, .42, .40], chop: .60, foam: .42, swell: .7,
    glowCol: [.35, 1.1, 1.0], tintLo: [.97, .99, 1.05], tintHi: [1.02, 1.0, .98], sat: 1.12, expo: .80, shaft: .05, night: 0, aurora: 0, falling: 'petals', chord: [174.61, 261.63, 329.63, 392, 523.25] },
];
export const CHAPTER_LENGTH = 2208;   // 48 waypoints; a gate stands at the end of each
