// The lessons, the opening film, the newspapers at the end, and how big things are said to be. All words, no pictures.
export const LESSONS = [
  { touch: 'Drag on the right to look. Drag on the left to walk.', keys: 'Mouse to look. WASD to walk.', done: (g, o) => o.turned > 1.1 && o.walked > 1.2 || g.s.digs > 4 },
  { touch: 'Hold Dig on the red line, right by the water.', keys: 'Hold the left button on the red line, right by the water.', way: 'line', done: g => g.s.digs > 3 || g.sea.got > 0 },
  { touch: 'Dig down to the waterline. Let the ocean in.', keys: 'Dig down to the waterline. Let the ocean in.', way: 'line', done: g => g.sea.got > 0 },
  { text: g => `Dirt is money. Dig ${g.next ? '$' + Math.ceil(g.next.cost) : 'some'} of it.`, done: g => g.s.tool > 0 || g.haul + g.s.cash >= (g.next?.cost ?? 0) },
  { touch: 'Go to the stand and press Sell and shop.', keys: 'Go to the stand and press E.', way: 'stand', done: (g, o) => o.shopped || g.s.tool > 0 },
  { text: () => 'Buy the wooden spoon.', way: 'stand', done: g => g.s.tool > 0 },
  { text: () => 'Follow the red line west. The sea comes with you.', way: 'line', done: g => g.sea.part > .025 },
];
// [second, line]. The opening, over the map
export const OPENING = [[.6, 'This is Florida.'], [3.2, 'Georgia has had enough.'], [6, 'They asked for volunteers. You were late to the meeting.'], [9.6, 'There are 495 miles of border.'], [12.2, 'Here is your hand.']], OPENING_M = [9.6, 'There are 797 kilometres of border.'], OPENED = 14.6;
// [second after Florida is out at sea, newspaper, headline, text]
export const PAPERS = [[3.4, 'The Georgia Gazette', 'Florida leaves', 'No note. Left the oven on'], [7.4, 'The Savannah Shore', 'Georgia opens beach resort', 'Ocean view, says sign. For once it is true'], [11.4, 'The Cuban Courier', 'Something large at the door', 'It asked for iced tea'], [15.4, 'The Atlantic Ferry Times', 'Ohio asks who is next', 'Man with golden spoon has no comment']], PAPER_FOR = 3.7, EPILOGUE = 20;
