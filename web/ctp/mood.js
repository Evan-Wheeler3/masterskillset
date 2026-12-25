// The weather and season of a day. Snow and rain change how the ground treats a disc (flight.js). The rest is only for show
import { rng } from './hole.js';
// sun: how the sunlight is coloured and how strong. around: light from the sky. tint: the trees. thick: haze. flat: cloud over the whole sky
const PLAIN = { sun: [1, 1, 1], around: 1, tint: [1, 1, 1], haze: [.34, .43, .55], thick: .0005, sky: [1, 1, 1], flat: 0, fall: 0, snow: 0, shine: 1, bright: 1.8, shade: 1, wet: 0 };
export const MOODS = {
  dawn: { sun: [1.35, .84, .44], around: 1, tint: [1.16, .86, .58], haze: [.62, .42, .27], thick: .0022, sky: [1.16, .84, .66], shine: 2.2 },
  grey: { sun: [.2, .21, .22], around: 1.35, tint: [.66, .71, .78], haze: [.43, .47, .51], thick: .0022, sky: [1, 1, 1], flat: 1, shine: 0, shade: .55, bright: 1.9 },
  rain: { sun: [.14, .15, .17], around: 1.1, tint: [.52, .58, .64], haze: [.33, .37, .41], thick: .0042, sky: [.8, .82, .86], flat: 1, shine: 0, shade: .45, bright: 1.85, wet: 1 },
  fall: { sun: [1.06, .94, .78], around: .95, tint: [1.02, .97, .88], haze: [.42, .42, .45], thick: .0009, sky: [1.02, .98, .96], fall: 1, shine: 1.2 },
  snow: { sun: [.86, .68, .5], around: .8, tint: [.86, .85, .88], haze: [.42, .47, .56], thick: .0016, sky: [.98, .98, 1.02], snow: 1, shine: 1.1, shade: .85, bright: 1.5 },
};
export const NAMES = { sun: 'Sunny', dawn: 'Early light', grey: 'Overcast', rain: 'Rain', fall: 'Fall colors', snow: 'Snow' };
export const skyOf = look => look === 'snow' || look === 'rain' ? look : undefined;   // the two that change the throw
export const moodOf = k => ({ ...PLAIN, ...MOODS[k] });
// Which look a day has. From day 4, looks take turns in a shuffled order. Fall is kept for September to January, and snow for December to February. Every other overcast day is a wet one
export const lookOf = n => {
  if (n < 4) return 'sun'; const at = b => { const m = new Date(Date.UTC(2026, 11, 22 + b * 5 + 4)).getUTCMonth(), l = ['sun', 'dawn', b % 2 ? 'rain' : 'grey', m > 7 || m < 1 ? 'fall' : 'sun', m > 10 || m < 2 ? 'snow' : 'dawn'], r = rng(b * 71 + 9); for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const b = Math.floor((n - 4) / 5); return at(b)[(n - 4) % 5];
};
// Shared by everything that is drawn, and set when a hole is built
export const MOOD = { mood: { value: [0, 0, 0, 0] }, mTint: { value: [1, 1, 1] }, mThick: { value: .0005 }, mWet: { value: 0 } };
export const set = m => { MOOD.mood.value = [m.fall, m.snow, m.flat, m.shine]; MOOD.mTint.value = m.tint; MOOD.mThick.value = m.thick; MOOD.mWet.value = m.wet; };
// Turns green leaves to fall colours, or bare and frosted. which: a number of the tree's own, so each has its own colour. up: how much a leaf faces the sky
export const TURN = `uniform vec4 mood;uniform vec3 mTint;uniform float mThick;vec3 turn(vec3 c,float which,float up,float ever){float L=dot(c,vec3(.3,.6,.1)),leaf=clamp((c.g-max(c.r*.96,c.b))/max(c.g,.0005)*5.,0.,1.);
if(mood.x>0.){float w=.5+.5*sin(which*43.);vec3 f=w<.5?mix(vec3(2.1,.42,.12),vec3(2.35,.86,.16),w*2.):mix(vec3(2.35,.86,.16),vec3(2.0,1.38,.24),w*2.-1.);c=mix(c,L*f*1.12,leaf*mood.x*(1.-ever)*(.8+.2*sin(which*91.)));}
if(mood.y>0.){vec3 bare=mix(L*vec3(1.25,.98,.78),c,ever*.75);c=mix(c,mix(bare,vec3(.5,.52,.56)*(.35+min(1.,L*4.5)),.3+.4*up),leaf*mood.y);}
return c*mTint;}`;
