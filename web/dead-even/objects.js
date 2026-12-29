// The objects. Each is drawn in a box of about 400 by 300, back to front.
//   d: SVG path   c: colour
//   rho: density in g/cm3. Only parts with a rho weigh anything; the rest is decoration. Where parts overlap, the front one counts.
//   t: how thick the part is, front to back: a number, or 'x' / 'y' for a shape turned like a pot around that axis.
//   wall: the part is hollow, with a wall this thick.   line: draw the path as a line this wide.
// poses: angles in degrees. The first two are for daily puzzles, the last two for endless.
// {0}, {1}... in a note become that part's share of the weight. After any change here, run: node weigh.mjs
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const DARK = '#221a36';
const OBJECTS = {
  pear: { name: 'Pear', hint: 'Solid fruit', bg: '#ff8f7d', inside: '#fdf6c8', poses: [72, 118, 40, 250], note: 'The fat end does nearly all the work.', parts: [
    { d: 'M194 66C192 46 198 34 212 24L221 31C209 42 206 52 208 66Z', c: '#6b4226', rho: .8, t: 10 },
    { d: 'M200 56C230 56 236 92 242 122C250 156 294 172 294 216C294 264 252 284 200 284C148 284 106 264 106 216C106 172 150 156 158 122C164 92 170 56 200 56Z', c: '#c3d63c', rho: 1, t: 'y' },
    { d: 'M214 42C232 18 262 20 276 34C258 52 232 56 214 42Z', c: '#3f9b4b' },
    { d: circle(152, 214, 4) + circle(176, 244, 3.5) + circle(226, 236, 4) + circle(196, 190, 3) + circle(250, 210, 3), c: '#93a724', flat: 1 }] },
  pizza: { name: 'Pizza slice', hint: 'Airy crust, dense cheese', bg: '#5fd6c4', inside: '#fff0c2', poses: [-14, 205, 28, 160], note: 'That puffy crust is mostly air. It is only {0}% of the weight.', parts: [
    { d: 'M62 36C96 28 110 62 110 150C110 238 96 272 62 264C32 244 32 56 62 36Z', c: '#d98a3d', rho: .35, t: 44 },
    { d: 'M98 56L372 140Q384 150 372 160L98 244C106 200 106 100 98 56Z', c: '#ffcb45', rho: 1, t: 16 },
    { d: circle(150, 116, 24) + circle(160, 190, 24) + circle(232, 146, 22) + circle(302, 154, 15), c: '#e0432f' },
    { d: circle(196, 108, 6) + circle(200, 180, 6) + circle(118, 156, 6) + circle(268, 132, 5), c: '#2f8f4e', flat: 1 }] },
  hammer: { name: 'Hammer', hint: 'Steel head, wooden handle', bg: '#ffcc33', inside: '#e9eef5', poses: [-34, 142, 24, 215], note: 'The steel head is {1}% of the weight.', parts: [
    { d: 'M34 128L292 134L292 166L34 172Q14 170 14 150Q14 130 34 128Z', c: '#c97a3a', rho: .75, t: 'x' },
    { d: 'M288 124L288 98L272 98L272 48L364 48L364 98L348 98L348 172C348 212 322 246 274 268C290 242 300 214 288 180Z', c: '#8996ab', rho: 7.8, t: 13 },
    { d: 'M34 128L120 130L120 170L34 172Q14 170 14 150Q14 130 34 128Z', c: '#e23f3f' },
    { d: 'M272 64L364 64', c: '#5f6c82', line: 5 }] },
  guitar: { name: 'Acoustic guitar', hint: 'Hollow body, solid neck, metal pegs', bg: '#8fb4ff', inside: '#ffe3b0', poses: [-22, 200, 34, 152], note: 'The big body is hollow, so the skinny end holds {1}% in the neck and {2}% in the head.', parts: [
    { d: 'M26 150C26 84 72 62 110 72C140 80 150 98 170 94C200 88 220 110 220 150C220 190 200 212 170 206C150 202 140 220 110 228C72 238 26 216 26 150Z', c: '#e8963a', rho: .16, t: 60 },
    { d: 'M170 139L336 141L336 159L170 161Z', c: '#5a3222', rho: .95, t: 16 },
    { d: 'M332 136L384 126Q390 150 384 174L332 164Z', c: '#7a4530', rho: 1.6, t: 14 },
    { d: circle(158, 150, 27), c: '#3a1d18', flat: 1 }, { d: 'M62 124L76 124L76 176L62 176Z', c: '#5a3222' },
    { d: 'M70 143L372 143M70 148L378 148M70 153L378 153M70 158L372 158', c: '#fff6e0', line: 1.4 },
    { d: circle(346, 125, 6) + circle(366, 121, 6) + circle(346, 175, 6) + circle(366, 179, 6), c: '#f4f4f8' }] },
  flamingo: { name: 'Flamingo', hint: 'Meat, feathers and one tired leg', bg: '#7fdcff', inside: '#ffd9e0', poses: [0, 24, 40, 200], note: 'The body is {0}% of the bird. That long neck is just {1}%.', parts: [
    { d: 'M70 122C112 92 190 74 232 104C264 128 252 168 214 182C160 198 104 172 70 122Z', c: '#ff6f91', rho: .7, t: 'x' },
    { d: 'M214 106C262 108 262 92 242 76C218 56 230 20 266 20C288 20 298 36 296 54L274 58C272 46 262 44 257 51C251 61 264 68 271 84C284 116 258 148 222 150Z', c: '#ff7f9e', rho: .9, t: 18 },
    { d: 'M292 36C314 40 320 60 306 78C302 66 290 64 276 60Z', c: '#fff1e2', rho: 1, t: 12 },
    { d: 'M176 178L186 178L188 270L218 280L170 280Z', c: '#d9486c', rho: 1.2, t: 10 },
    { d: 'M150 176L160 170L208 216L202 224Z', c: '#d9486c', rho: 1.2, t: 10 },
    { d: 'M306 78C314 70 318 62 316 54L302 62Z', c: DARK, flat: 1 }, { d: circle(272, 37, 5), c: DARK, flat: 1 },
    { d: 'M78 124C120 106 176 104 204 126C176 160 118 158 78 124Z', c: '#f2527a' }] },

  carrot: { name: 'Carrot', hint: 'Solid root, wispy greens', bg: '#7cc7ff', inside: '#ffcf8a', poses: [-16, 196, 38, 150], note: 'It thins out fast, so the pointy half has to be much longer.', parts: [
    { d: 'M66 142C44 104 18 92 2 100C16 116 12 128 -4 134C8 146 6 158 -6 170C12 172 16 186 6 202C28 204 50 184 66 160Z', c: '#3fa653', rho: .2, t: 24 },
    { d: 'M66 106C94 88 116 98 146 104C230 118 330 136 384 150C330 166 230 186 146 196C116 202 94 212 66 194C44 174 44 126 66 106Z', c: '#ff8a2b', rho: 1, t: 'x' },
    { d: 'M108 108C114 118 114 126 110 134M170 186C176 178 176 170 172 162M230 124C234 130 234 136 232 142M284 170C287 165 287 160 285 156', c: '#d9661a', line: 4 }] },
  icecream: { name: 'Ice cream cone', hint: 'Solid scoop, hollow cone', bg: '#ff9fc0', inside: '#fff', poses: [-28, 158, 26, 212], note: 'The cone is an empty shell: just {0}% of the weight.', parts: [
    { d: 'M158 80L376 143Q384 150 376 157L158 220Z', c: '#e0a04c', rho: .6, t: 'x', wall: 7 },
    { d: 'M206 94L186 211M250 107L230 199M294 120L274 186M186 88L330 168M170 124L260 193M250 107L352 152', c: '#b87a2e', line: 4 },
    { d: 'M118 66C166 62 196 92 192 122C208 134 208 166 192 178C196 208 166 238 118 234C66 230 36 194 36 150C36 106 66 70 118 66Z', c: '#fff3dc', rho: .6, t: 'x' },
    { d: 'M118 66C96 98 108 118 92 134C76 150 98 168 86 188C80 202 96 220 118 234C66 230 36 194 36 150C36 106 66 70 118 66Z', c: '#7a4a35' },
    { d: circle(28, 146, 19), c: '#e5243f' }] },
  bulb: { name: 'Light bulb', hint: 'Thin hollow glass, solid metal base', bg: '#a3aaff', inside: '#fffbe0', poses: [-20, 164, 32, 206], note: 'All that glass is a thin shell. The little metal end is {1}% of the weight.', parts: [
    { d: 'M34 150C34 82 92 54 146 62C200 70 218 114 266 120L266 180C218 186 200 230 146 238C92 246 34 218 34 150Z', c: '#fff0a0', rho: 2.5, t: 'x', wall: 2 },
    { d: 'M260 118L340 121L340 179L260 182Z', c: '#a9b2c4', rho: 2.6, t: 'x' },
    { d: 'M338 136L358 143L358 157L338 164Z', c: '#3b3350', rho: 3, t: 'x' },
    { d: 'M278 119L272 181M298 119L292 181M318 120L312 180', c: '#77829a', line: 5 },
    { d: 'M262 142L170 128L156 142L170 150L156 158L170 172L262 158', c: '#f28c1e', line: 5 }] },
  pan: { name: 'Frying pan', hint: 'Cast iron, handle and all', bg: '#ff9d57', inside: '#8b93a6', poses: [18, 205, -36, 148], note: 'The handle is only {2}% of the weight, but it drags the middle further than you think.', parts: [
    { d: circle(126, 150, 106), c: '#3a3f52', rho: 7.2, t: 34 },
    { d: circle(126, 150, 88), c: '#565d75', rho: 7.2, t: 9 },
    { d: 'M224 134L372 128Q396 132 396 150Q396 168 372 172L224 166Z' + circle(376, 150, 9), c: '#3a3f52', rho: 7.2, t: 20 },
    { d: 'M88 104C116 84 134 104 156 98C190 92 200 130 182 150C186 184 158 200 132 190C108 212 70 196 76 164C56 144 64 116 88 104Z', c: '#fff' },
    { d: circle(128, 146, 26), c: '#ffb81f' }] },
  snail: { name: 'Snail', hint: 'Soft body, heavy shell', bg: '#ffd84d', inside: '#ffe9c9', poses: [0, -18, 26, 164], note: 'The shell and what is packed inside come to {1}%.', parts: [
    { d: 'M34 252C80 226 230 244 272 218C302 200 292 156 308 124C320 102 360 106 362 142C364 192 346 240 312 260C282 270 90 268 34 266Q22 260 34 252Z', c: '#b9875f', rho: 1, t: 46 },
    { d: circle(166, 152, 92), c: '#e8663d', rho: 1.2, t: 110 },
    { d: 'M166 152C166 138 188 138 188 156C188 182 146 184 142 152C140 112 200 104 214 146C224 196 168 220 132 200C96 180 92 124 126 100', c: '#a93a24', line: 9 },
    { d: 'M322 116L312 72M346 118L356 74', c: '#b9875f', line: 8 }, { d: circle(311, 68, 10) + circle(357, 70, 10), c: '#fff', flat: 1 }, { d: circle(313, 67, 5) + circle(359, 69, 5), c: DARK, flat: 1 },
    { d: 'M330 176Q344 184 354 170', c: '#6e4427', line: 5 }] },

  drumstick: { name: 'Chicken drumstick', hint: 'Juicy meat, solid bone', bg: '#7adfd0', inside: '#ffe2c4', poses: [-24, 160, 34, 204], note: 'Bone is denser than meat, but there is only {0}% of it here.', parts: [
    { d: 'M250 136L334 134C334 104 374 104 374 132C396 140 396 162 374 168C374 196 334 196 334 166L250 164Z', c: '#fff3e0', rho: 1.6, t: 24 },
    { d: 'M24 150C24 74 98 48 160 70C218 92 238 128 280 134L280 166C238 172 218 208 160 230C98 252 24 226 24 150Z', c: '#c8682a', rho: 1.05, t: 'x' },
    { d: 'M62 118C76 94 100 86 122 88M88 196C104 206 124 206 140 200', c: '#e79a52', line: 8 }] },
  mug: { name: 'Coffee mug', hint: 'Empty. Solid clay handle', bg: '#ffb3a0', inside: '#fff', poses: [16, 172, -4, 200], note: 'The handle is {1}% of the weight, just enough to pull the middle sideways.', parts: [
    { d: 'M54 50L236 50L228 246Q226 262 210 262L80 262Q64 262 62 246Z', c: '#3f63f0', rho: 2.3, t: 'y', wall: 13 },
    { d: 'M233 86C338 72 340 236 229 220L230 190C292 200 292 108 232 118Z', c: '#3f63f0', rho: 2.3, t: 30 },
    { d: 'M55 74L235 74', c: '#dfe6ff', line: 8 },
    { d: 'M145 194C104 166 110 128 134 128Q143 129 145 140Q147 129 156 128C180 128 186 166 145 194Z', c: '#ffdf5e' }] },
  key: { name: 'Old key', hint: 'Solid brass, same thickness all over', bg: '#c6a8ff', inside: '#fff2b8', poses: [-26, 150, 32, 208], note: 'Nothing hidden here, just an awkward shape. The ring is {0}%.', parts: [
    { d: circle(92, 150, 78) + circle(92, 150, 38), c: '#e6ac2e', rho: 8.5, t: 12 },
    { d: 'M164 135L372 135Q384 150 372 165L164 165Z', c: '#e6ac2e', rho: 8.5, t: 12 },
    { d: 'M286 160L286 222L310 222L310 200L326 200L326 230L354 230L354 160Z', c: '#e6ac2e', rho: 8.5, t: 12 },
    { d: 'M178 124L196 124L196 176L178 176Z', c: '#f5c955' }] },
  cactus: { name: 'Potted cactus', hint: 'Water-filled cactus, pot full of soil', bg: '#ffc46b', inside: '#d6f5b0', poses: [68, -58, 112, 34], note: 'Most of the weight is down in the pot.', parts: [
    { d: 'M168 206L168 66C168 20 232 20 232 66L232 206Z', c: '#3fa45b', rho: .95, t: 'y' },
    { d: 'M170 156L128 156C98 156 92 134 92 98C92 74 126 74 126 98L126 122L170 122Z', c: '#3fa45b', rho: .95, t: 32 },
    { d: 'M230 134L266 134L266 72C266 48 300 48 300 74L300 130C300 160 286 168 262 168L230 168Z', c: '#3fa45b', rho: .95, t: 32 },
    { d: 'M142 218L258 218L244 292L156 292Z', c: '#d2603a', rho: 1.6, t: 'y' },
    { d: 'M130 196L270 196L270 222L130 222Z', c: '#e87a4e', rho: 1.6, t: 'y' },
    { d: 'M188 56L188 190M212 56L212 190M109 94L109 136M283 70L283 144', c: '#2b7d43', line: 4 },
    { d: circle(200, 32, 13) + circle(184, 26, 9) + circle(216, 26, 9), c: '#ff5f8d' }] },
  whale: { name: 'Blue whale', hint: 'All whale, right to the tail', bg: '#ffd0db', inside: '#ffc2c2', poses: [-10, 194, 30, 156], note: 'The front end is where the whale is. The whole tail fin is {1}%.', parts: [
    { d: 'M16 158C12 88 90 66 172 80C244 92 292 138 340 138L340 166C284 194 222 238 130 238C66 238 20 216 16 158Z', c: '#3c74d6', rho: 1, t: 'x' },
    { d: 'M328 142C340 106 362 88 396 84C394 112 384 136 370 151C386 166 398 190 396 214C362 210 338 188 328 164Z', c: '#3c74d6', rho: 1, t: 16 },
    { d: 'M20 178C80 196 170 196 262 200C220 224 176 238 130 238C72 238 30 220 20 178Z', c: '#dbe8ff' },
    { d: 'M48 194L70 230M84 198L104 236M122 200L140 237M160 200L176 232', c: '#a9c1ee', line: 4 },
    { d: 'M150 188C170 196 196 226 190 252C166 246 140 222 134 194Z', c: '#2f5fb8' }, { d: circle(72, 152, 8), c: '#fff', flat: 1 }, { d: circle(71, 153, 5), c: DARK, flat: 1 }] },
};
// Five a day, easy to odd. Add a line to add a day. After the last line the list repeats in the second pose.
const DAYS = [
  ['pear', 'pizza', 'hammer', 'guitar', 'flamingo'],
  ['carrot', 'icecream', 'bulb', 'pan', 'snail'],
  ['drumstick', 'mug', 'key', 'cactus', 'whale'],
];
