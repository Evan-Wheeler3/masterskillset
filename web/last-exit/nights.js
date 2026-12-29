// Second half of the script: four more story chapters, the free nights at the garage, the people of Shinonome, and delivery orders.
'use strict';
// ---------- main story chapters, slotted between the originals ----------
const QUEUE = { title: 'THE QUEUE', sub: '', scenes: [`
@bg garage
@music calm
@in juno R flat
@in hibi L hard
@in mato C calm
juno.flat: So. Small practical problem. There are forty-one thousand people we need to wake up, and they all think it's 1999 and they've got work on Monday.
hibi.hard: We tell them.
juno.flat: "Excuse me, madam, you're asleep in a bunker." I've tried it. I got a leaflet about joining a choir.
mato.calm: You're going about it wrong. You're telling them what's true.
juno.smirk: As opposed to?
mato.soft: Ask them what's missing. Nobody ever asked me that. I'd have told them in one go.
@close hibi soft
: What's missing. A road to the sea. A summer that ended. The rest of a birthday.
@wide
??radio: There are six relay masts on the ring. Old ones, from when they built the place. They carry the emergency channel. It's never been used.
??radio: If you wake all six in one run, every radio in the city plays whatever you say next.
hibi.worry: What do I say?
??radio: I've no idea. I read things out. You're the one who makes it up.
mato.hard: And he'll let you just do that, will he? The man with the barley sweets?
juno.grin: No, he'll send everything he's got. I'm bringing snacks.
@fx black
`, { drive: 'q1' }, `
@bg cockpit
@music truth
: Six lights on the dash. All green. In every kitchen and taxi and all-night noodle bar, a radio cleared its throat.
@in hibi C worry
hibi.worry: Um. Hello.
hibi.worry: This is... I deliver parcels. If you live in Kiba I've probably been rude about your stairs.
@sfx static
hibi.soft: I want to ask you something, and I'd like you to be honest, because it's late and nobody's looking.
hibi.soft: How did you get to the sea?
@wait 1.2
: I could hear it. I swear I could hear it. Forty-one thousand people putting down a cup.
hibi.soft: You remember the sea. You don't remember the drive. I didn't either. I thought there was something wrong with me.
@close hibi wet
hibi.wet: There isn't. There's nothing wrong with you. Somebody you loved got scared, a long time ago, and built you somewhere warm to wait. And then nobody came.
hibi.wet: It's cold where you're from. I won't lie to you, there's not much there. But it's got a tomorrow in it. I've been told it rains.
@wide
hibi.hard: So on New Year's Eve there's going to be a road. Bring a coat. If you don't want to go, don't. You'll be looked after. I'll be here. I live here.
hibi.smile: That's all. Sorry about the stairs.
@sfx static
@wait 1
??mato: ...Kid. There's a queue outside.
hibi.shock: What, at yours?
??mato: At the whole city.
@fx black
@bg garage
@music garage
@in fumi L smile
@in ogata R flat
ogata.flat: I'd like to register a complaint. New Year's Eve is a Friday. I don't do Fridays.
fumi.smile: He's been here since four. He brought the bus. He's cleaned it.
ogata.angry: I have NOT cleaned it! It was... it rained on it.
@out fumi
@in sota L worry
sota.worry: Excuse me. Hello. Is it, um. Is there a policy on dogs?
ogata.soft: ...What sort of dog?
@sfx door
@in hibi C shock
hibi.shock: Mato, there's people right down to the harbour, what do we DO with...
??shiro: Attention, please. This is Toll Collection.
@music tense
??shiro: The road will be closed on New Year's Eve for cleaning. All of it. Thank you for your patience.
hibi.hard: ...Cleaning.
ogata.hard: That's them two big sweepers. I've seen what they leave. It isn't a road, after.
hibi.smirk: Mr. Ogata, if you were four minutes late with that bus, could you block a tunnel?
ogata.calm: Miss. I have been training for this my entire life.
@fx black
`, { drive: 'q2' }, `
@bg overlook
@music sad
@in hibi C tired
: The second sweeper went into the harbour with all its lights on. It took a while to sink. I felt bad. It was only ever told to keep things tidy.
??radio: That's the lot, Hibi. He's nothing bigger left.
hibi.soft: He had more. I counted them on the ramp, twenty, thirty cars with their lights off. They just sat there and let me by.
??radio: Why?
@close hibi soft
hibi.soft: I think he had the radio on.
@fx black
`] };

const SODA = { title: 'MELON SODA', sub: '', scenes: [`
@bg roof
@music sad
@in hibi C dead
: I slept fourteen hours. I didn't know if I was allowed to.
??radio: You don't have to talk.
hibi.dead: What did she have that I haven't got?
??radio: Hibi...
hibi.flat: I'm asking for a list. You're good at lists.
@wait 1
??radio: A scar on her knee. A driving licence with a terrible photo. Me, when I was good company.
hibi.dead: Was she faster than me?
@close hibi hard
??radio: ...There's a recording. The day before the pass. Hayase Hill, in practice. She did a time nobody ever touched. The timing gear logged every metre of it.
hibi.hard: Play it.
??radio: I don't think that's...
hibi.angry: You said you'd read me anything I asked for. Play me HER.
@fx static
@bg pass
@music truth
: Hayase Hill, October. The leaves were a colour I'd have sworn I remembered.
@sfx static
@fx flash
@in first C grin
first.grin: Is it on? Nagi, is the thing on? Right. This is the fastest anybody's ever going to go up here, so write it down in your nice handwriting.
first.laugh: And then you're buying me a melon soda!
@fx static
@out first
@in hibi C wet
: She didn't look at me. She wasn't there. She was just a girl with my face having a really good day.
hibi.hard: Okay. Line up.
@fx black
`, { drive: 'g1' }, `
@bg pass
@music sad
@in hibi C shock
hibi.shock: I passed her.
??radio: Hairpin six. Outside. In the leaves. Hibi, nobody goes round the outside at six, it's all... I've got her line right here, she never once...
hibi.worry: I tried it her way four times. I kept losing by the exact same amount. It was like racing a photograph.
@close hibi soft
hibi.soft: So I did something stupid instead.
??radio: She'd have hated that. She'd have made me explain it to her for a week.
@wide
@sfx door
@in juno R flat
@out hibi
@in hibi L tired
juno.flat: You left the city, technically, in a borrowed memory, without telling me. I had to find it on a MAP.
hibi.tired: Sorry.
juno.calm: I brought these. The machine by the shrine had the old cans. Nagi said it was your favourite.
@sfx coin
: Melon soda. Bright green. I've bought one every New Year of my life. I don't know that I'd ever stopped to drink it.
hibi.worry: ...
juno.worry: What? Is it off?
@close hibi shock
hibi.shock: I hate this.
juno.shock: What?
hibi.laugh: It's DISGUSTING! It tastes like a candle! Has it always tasted like this?
??radio: ...You don't like melon soda.
hibi.tears: I don't like melon soda, Nagi. She did. I like the coffee ones. The horrible ones with the man on the can.
@wide
juno.soft: Give it here, then. I love it.
: She drank both of them, sitting on the bonnet with her boots on my paintwork, and I didn't even say anything.
hibi.soft: What do I do with that?
juno.smile: With hating soda? I'd start small. Tell the vending machine.
@fx black
`] };

const KIBA = { title: 'KIBA, KIBA', sub: '', scenes: [`
@bg cockpit
@music calm
: We had nine good days.
: The line from Tenma Tower was so clear I could hear him turn pages. He read me road signs. He read me the back of a cereal box.
: I drove around delivering things with my brother in the passenger seat.
@in hibi C grin
??mato: Got your list. Ariake, Ariake, harbour, Ariake.
hibi.grin: No Kiba? They finally fix their own stairs?
??mato: Fix what?
hibi.smirk: Kiba. Half my round. You made me go there four times last Tuesday.
@wait .8
??mato: What's Kiba?
@music
@close hibi worry
: He wasn't joking. I know what Mato sounds like when he's joking. He sounds exactly the same, but slower.
@wide
hibi.hard: Nagi. Read me the exits after Ariake.
??radio: Ariake. Then... Tenma. That's odd. There's a gap in the numbers.
@fx static
@bg gone
@music tense
@in hibi C shock
: There was a kerb. Half a zebra crossing. A row of house doors with nothing behind them.
: Then white. Not fog. Not light. It was just where they'd stopped bothering.
hibi.shock: There were eleven thousand people here.
@sfx siren
??shiro: Miss Arao. You weren't meant to see it half done. I do apologise. It is very unsightly.
hibi.angry: What did you DO?
??shiro: There's one more winter of power, if I am careful. So I have been careful. I turned off the room at the end of the corridor.
hibi.angry: It's not a room! There's a bakery! There's a lady who gives me the broken ones!
@close hibi hard
??shiro: And nobody misses her. That is the kindest part. I made quite sure.
@eyes hibi angry
hibi.angry: I do.
@wait .8
??shiro: ...Yes. How are you doing that?
@wide
??radio: Hibi, that thing up ahead, the machine. It's holding the edge. If it stops, I think whatever it's taken comes back.
hibi.hard: How do I stop it?
??radio: Well. How would she have... how do YOU stop things?
hibi.smirk: Badly.
@fx black
`, { drive: 'k1' }, `
@bg bakery
@music garage
@in hibi L tired
@in fumi R smile
fumi.smile: You look terrible, love. Sit down. I've got broken ones.
hibi.shock: You're okay. You're... do you remember anything? Just now?
fumi.calm: Remember what? I've been doing the melon bread. Same as every night.
hibi.soft: ...Nothing. It smells really good in here.
@close hibi worry
: She passed me the bag. And for a second, just while she was reaching, the streetlight came straight through her hand.
@sfx heart
@wide
fumi.worry: What? Have I got flour on me?
hibi.worry: ...No. You're fine. You're all there.
@fx black
@bg alley
@music truth
@in juno R shut
@in hibi L worry
hibi.worry: I saw through her, Juno. Like a window. What does that mean?
juno.shut: It means the power's low.
hibi.hard: It doesn't happen to you.
juno.flat: No.
hibi.hard: Would it happen to me?
@close juno shutsad
@wait 1
juno.shutsad: Eat your bun, Hibiki.
@wide
: She was looking at my hand when she said it.
@fx black
`] };

const VOICE = { title: 'HIS VOICE', sub: '', scenes: [`
@bg cockpit
@music calm
: Three nights without a word from him. Juno said the signal was tired. I didn't know signals got tired.
@in hibi C flat
@sfx radio
??fake: Hibi? Are you there?
hibi.shock: Nagi!
??fake: Hello, you. I've found a better frequency. No static at all. Can you hear how clear that is?
hibi.smile: You sound amazing. You sound like you've SLEPT.
??fake: I have. I've been thinking about what you asked me. About the pass. I think I'm ready to tell you.
@close hibi wet
hibi.wet: ...You are?
??fake: Not over the open air. Come out to the old coast road. It's a bit foggy tonight. I'll read you in.
@fx black
@bg alley
@music tense
@in juno R hard
@in hibi L smile
juno.hard: He said "please" once in six years and it nearly killed him. Now he's ready to talk? Tonight? In fog?
hibi.flat: You could be happy for me.
juno.hard: I'm trying it on. It doesn't fit. What did he call you?
hibi.smile: Hibi. He always calls me Hibi.
juno.worry: Did he say anything stupid?
hibi.worry: ...What?
juno.worry: A bad joke. Got a word wrong. Sneezed. Anything.
@close hibi hard
: I'd wanted it so much that I hadn't noticed. He'd been perfect.
hibi.hard: I'm going anyway.
@fx black
`, { drive: 'v1' }, `
@bg overlook
@music sad
@in hibi C wet
: I turned the radio off and sat there with the engine ticking.
hibi.wet: It said it forgave me.
@sfx static
??radio: --bi? Hibi! Finally. I've been shouting for an hour, I've got a throat like a, a, what's the thing. For cheese.
hibi.wet: A grater.
??radio: A grater! Are you all right? What did it say to you?
hibi.soft: It said it was my fault. On the pass. And that it forgave me.
@wait 1.2
??radio: ...Hibi. Listen to me. It wasn't. There's nothing to... I can't, not down this line, it's hardly there. But you didn't do anything that needs forgiving. Do you hear me? Not one thing.
@close hibi tears
hibi.tears: That's how I knew. It was so kind about it. You'd have made it weird.
??radio: I'd have made it so weird.
@wide
??radio: How did you tell us apart? In the fog?
hibi.smile: It never slowed down for a left four.
@wait .8
: He didn't laugh. I thought he would.
@fx black
@bg booth
@music tense
@in shiro C calm
shiro.calm: I listened to six years of him, to learn that voice. The pauses, the vowels.
shiro.worry: I thought she would like to be forgiven. Everyone likes to be forgiven.
shiro.shut: ...I must have left something out.
@fx black
`] };
// Later positions first, so earlier insertions don't move them.
STORY.splice(8, 0, QUEUE); STORY.splice(7, 0, SODA); STORY.splice(6, 0, KIBA); STORY.splice(4, 0, VOICE);
STORY.forEach((c, i) => { c.sub = 'Chapter ' + (i + 1); });

// ---------- road generator ----------
// Heading stays within 80 degrees of straight on, so a road can never cross itself.
function genTrack(seed, len, bend = 1, o = {}) {
  const r = rng(seed), T = [{ len: 420 }]; let h = 0, L = 420, y = 0, n = 0; while (L < len - 700) {
    n++; if (o.jumps !== 0 && n % 6 === 4) { T.push({ len: 200 }, { len: 48, kick: 3.6 }, { len: 60, gap: 1 }, { len: 340 }); L += 648; continue; } if (o.tunnels !== 0 && n % 7 === 5) { T.push({ len: 380, tunnel: 1 }); L += 380; continue; }
    let a = (26 + r() * 56) * Math.min(1.35, bend) * (r() < .5 ? -1 : 1); if (Math.abs(h + a) > 80) a = -a; const l = 170 + r() * 130, up = r() < .3 ? (y > 0 ? -10 : 10) : 0; y += up; h += a; T.push({ len: l, turn: a, rise: up }); L += l; if (r() < .45 * bend) { let b = -a * (.7 + r() * .4); if (Math.abs(h + b) > 80) b = -h; h += b; T.push({ len: l, turn: b }); L += l; } const s = (180 + r() * 260) / bend; T.push({ len: s }); L += s;
  } T.push({ len: 700 }); return T;
}
const spread = (n, a, b, w = 4.6) => Array.from({ length: n }, (_, i) => [a + (b - a) * i / Math.max(1, n - 1), [0, -1, 1, -.4, .7, -.8, .3][i % 7] * w]);

ENV.fog = { ...ENV.night, sun: [.1, .5, 1], sunC: [.34, .38, .46], amb: [.42, .44, .54], top: [.16, .18, .27], mid: [.24, .26, .36], hor: [.36, .38, .48], glow: [.4, .45, .55], fog: .019, night: .75, cloud: 0, sunSize: 0, wet: 1 };
ENV.gone = { ...ENV.toll, top: [.45, .50, .56], mid: [.62, .68, .72], hor: [.90, .96, .96], amb: [.50, .54, .60], sunC: [.6, .66, .66], fog: .0085, night: .5, cloud: 0, sunSize: 0, city: .8 };

Object.assign(MISSIONS, {
  v1: { title: 'Two of him', goal: 'Blue notes are true. Green notes lie.', env: 'fog', music: 'tense', traffic: .25, notes: 1, lies: 3, par: 78, seed: 61, pay: 1200, track: genTrack(612, 4700, 1.15, { jumps: 0, tunnels: 0 }),
    events: [say(.02, 'fake', "There you are. I'll take it from here. Just do what I say.", 'smile'), say(.12, 'fake', 'Left. Trust me, Hibi.', 'smile'), say(.20, 'nagi', '--NOT me. Hibi, that is not-- it goes RIGHT--', 'shock', { fx: 'static' }), say(.29, 'hibi', "There's two of him.", 'shock'), say(.36, 'sys', 'Nagi reads in BLUE. Turn the other way when a note is GREEN.'), say(.48, 'fake', 'I know what happened on the pass. You misheard me. That is all it was.', 'soft'), say(.60, 'hibi', '...', 'wet'), say(.66, 'fake', "It was your fault. And I forgive you.", 'smile'), say(.76, 'nagi', "No. No, don't you DARE, that isn't-- left-- left f--", 'angry', { fx: 'static' }), say(.86, 'hibi', "You stopped. Before the four. It's you.", 'tears')] },
  k1: { title: 'The Sweeper', goal: 'Boost into the back of it', env: 'gone', music: 'chase', traffic: .12, par: 95, seed: 71, pay: 1500, boss: { kind: 'sweep', name: 'SWEEPER', hp: 5, help: 1 }, track: genTrack(733, 8200, .75),
    events: [say(.02, 'nagi', 'It throws things out behind it. Go round, then hit it with everything.', 'hard'), say(.09, 'sys', 'Dodge the drums. Close passes fill BOOST. Then ram it with CIRCLE.'), say(.24, 'hibi', "That's the bakery! That's the bakery's DOOR!", 'angry'), say(.45, 'shiro', 'You will hurt yourself, Miss Arao. It weighs forty tonnes.', 'worry')] },
  g1: { title: 'Hayase Hill', goal: 'Beat the first Hibiki', env: 'dawn', music: 'duel', rival: { kind: 'first', v: 70, must: 1, lose: 'THE SAME AS LAST TIME' }, par: 84, seed: 81, pay: 1500, notes: 1, world: { noCity: 1 }, track: genTrack(818, 5400, 1.3, { tunnels: 0 }),
    events: [say(.03, 'first', 'Try and keep up, Nagi!', 'laugh'), say(.18, 'hibi', "She brakes where I'd brake. She breathes where I'd breathe.", 'worry'), say(.36, 'first', 'Did you SEE that one? Write that one down!', 'grin'), say(.52, 'nagi', "She's quicker through here. She always was. I'm sorry.", 'sad'), say(.66, 'hibi', "Then I won't do it her way.", 'hard'), say(.84, 'nagi', "What are you... there's no line there. There's no LINE there!", 'shock')] },
  q1: { title: 'Six masts', goal: 'Drive through every relay beam', env: 'night', music: 'chase', traffic: .7, chase: 2, seamName: 'RELAY', need: 5, par: 98, seed: 91, pay: 1500, seams: spread(6, .12, .92), track: genTrack(909, 6400, 1.0),
    events: [say(.02, 'juno', 'Rice cracker? No? More for the navigator.', 'grin'), say(.16, 'nagi', "That's one! I can hear a kitchen. Someone's frying something.", 'laugh'), say(.34, 'juno', "He's thrown everything at us. He's thrown a MILK FLOAT at us.", 'shock'), say(.52, 'shiro', 'That channel is for emergencies, Miss Arao.', 'worry'), say(.57, 'hibi', "Yes. It's been one for thirty-one years.", 'hard'), say(.80, 'juno', 'What are you going to say to them?', 'soft'), say(.86, 'hibi', "No idea. Isn't it awful?", 'grin')] },
  q2: { title: 'Sweepers, plural', goal: 'Sink the second Sweeper', env: 'toll', music: 'final', traffic: .3, chase: 1, par: 120, seed: 95, pay: 2000, boss: { kind: 'sweep', name: 'SWEEPER TWO', hp: 7, help: 2, mean: 1 }, track: genTrack(951, 10400, .8),
    events: [say(.02, 'ogata', "First one's stuck behind me. It is hooting. I am finding it very hard to hear.", 'smirk'), say(.10, 'hibi', 'Mr. Ogata, I love you.', 'laugh'), say(.13, 'ogata', 'That is not in the timetable.', 'shock'), say(.30, 'fumi', 'We can see you from the shop! Everybody can see you!', 'laugh'), say(.55, 'shiro', 'It is only cleaning. It is only... please. They will all be cold.', 'worry')] },
});
for (const [k, p] of [['m1', 700], ['m2', 800], ['m3', 1000], ['m4', 900], ['m5', 1200], ['m6', 1200], ['m8', 1400], ['m9', 3000]]) MISSIONS[k].pay = p;

// ---------- people of Shinonome ----------
// Each has episodes: from which chapter they open, a scene, a drive, a scene, and a reward. "=1" lines after a race play if you won it, "=0" if not.
const BUS = { car: 'bus', vmax: 50, grip: .8, noClock: 1 };
const PEOPLE = {
  fumi: { name: 'Fumi', job: 'The bakery in Kiba', eps: [
    { at: 2, title: 'Happy seventh', pay: 900, paint: 'Melon bread', scenes: [`
@bg bakery
@music garage
@in fumi R smile
@in hibi L tired
fumi.smile: You're the one with the loud car. Perfect. I need somebody who drives like an angel.
hibi.smirk: I drive like the other thing.
fumi.calm: Then pretend. It's three tiers, it's fresh cream, and it's got a rabbit on top. The rabbit took me two hours.
hibi.shock: That's... wow. Who's it for?
fumi.soft: My Mai. She's seven today.
@close hibi smile
: It said HAPPY 7TH in pink. She'd dotted the I in "birthday" with a strawberry.
hibi.smile: I'll drive like a nun.
@fx black
`, { m: { title: 'Three tiers and a rabbit', goal: 'Keep the cake in one piece', env: 'dusk', music: 'garage', traffic: .9, cargo: { name: 'CAKE', lost: 'POOR RABBIT' }, par: 84, seed: 101, track: genTrack(1011, 4100, .7, { jumps: 0 }), events: [say(.02, 'sys', 'Bumps, walls and drifting shake the cake. Drive smoothly.'), say(.2, 'hibi', 'Nice and easy. Nobody look at the rabbit.', 'worry'), say(.62, 'hibi', 'The rabbit is looking at ME.', 'shock')] } }, `
@bg alley
@music calm
@in hibi C smile
hibi.smile: Hello? Cake! It's got a rabbit!
: Fourth floor, second door. No name on the bell. The light had a dead moth in it.
hibi.worry: ...Hello?
: A neighbour put her head out and told me nobody had lived there for as long as she could remember.
: I left it on the step. I didn't know what else to do. The rabbit looked at me all the way down the stairs.
@fx black
@bg bakery
@in fumi R smile
@in hibi L soft
fumi.smile: Did she like it?
@wait .8
hibi.soft: ...She loved the rabbit.
@fx black
`] },
    { at: 5, title: 'Happy seventh, again', pay: 1100, scenes: [`
@bg bakery
@music calm
@in fumi R smile
@in hibi L calm
fumi.smile: You're the one with the loud car. I need somebody who drives like an angel.
hibi.worry: ...Fumi. It's me. We did this.
fumi.calm: It's three tiers, it's fresh cream, and it's got a rabbit on top.
hibi.soft: The rabbit took you two hours.
fumi.laugh: How did you know that?
@close hibi sad
: HAPPY 7TH. Strawberry on the I. In the same place. To the millimetre.
@wide
hibi.soft: Fumi, when did you last actually see Mai?
fumi.calm: This morning. She had jam on her... no. That was...
fumi.worry: She was wearing her school hat. She had her hand on that door. She said "back in a minute."
@close fumi worry
@wait 1
fumi.worry: It's been a long minute.
@wide
fumi.smile: Anyway! It won't deliver itself.
@fx black
`, { m: { title: 'The same cake', goal: 'Same cake, worse weather', env: 'rain', music: 'calm', traffic: 1, cargo: { name: 'CAKE', lost: 'POOR RABBIT' }, par: 88, seed: 111, track: genTrack(1112, 4500, .85, { jumps: 0 }), events: [say(.10, 'hibi', "She doesn't remember. Nagi, she made it like it was the first one.", 'worry'), say(.22, 'nagi', '...Some people are only holding on to one day.', 'soft'), say(.55, 'hibi', "There'll be a name. On the old post. There's always post.", 'hard')] } }, `
@bg alley
@music truth
@in hibi C calm
: The first cake was still there. It hadn't gone off. Nothing had touched it.
: Behind the letterbox there was an envelope, soft with age. "Kiba Bakery, to be forwarded." I'm a courier. Forwarding is legally my entire personality.
hibi.worry: "Dear Mum. I know you can't read this."
hibi.worry: "I've put you in the city, with the shop. I gave them the best day I had of you. I was seven and you made me a rabbit."
@close hibi wet
hibi.wet: "I live over the river now. I can't come to Kiba. I can see your light from the bridge, and that's as near as I can stand. Love, Mai. Aged thirty-eight."
@wide
: So she wasn't late. She'd been across the river the whole time, looking at the light.
@fx black
`] },
    { at: 10, title: 'Something ugly', pay: 1500, paint: 'Strawberry', scenes: [`
@bg bakery
@music garage
@in fumi R shock
@in hibi L shock
fumi.shock: Don't look at it! It's not finished! It's a disaster!
hibi.shock: What IS it?
fumi.worry: I don't know! I was doing the melon bread. Same as every night. And I thought, what if I put curry in it.
hibi.shock: In MELON bread?
fumi.laugh: I know! It's horrible! I've made nine!
@close hibi soft
: Same as every night. And then one night, not. Nobody remembered that into her. She'd done it on her own, with curry.
@wide
hibi.soft: Fumi. I found Mai.
@wait 1
fumi.worry: ...She's not seven, is she.
hibi.soft: Thirty-eight. She's got your hands.
fumi.wet: Is she eating properly?
hibi.tears: Come and ask her. No. Wait. Wrap one of those up. The ugliest one.
@fx black
`, { m: { title: 'Curry melon bread', goal: 'Over the river, while it is hot', env: 'night', music: 'drive', traffic: .9, cargo: { name: 'BUN', lost: 'IT WAS NEVER GOING TO WORK' }, limit: 34, bonus: 17, par: 62, seed: 121, track: genTrack(1213, 4200, .9), events: [say(.06, 'fumi', "Tell her it's meant to look like that!", 'worry'), say(.5, 'hibi', 'It smells incredible. Why does it smell incredible?', 'shock'), say(.8, 'hibi', 'Bridge. Blue door. Somebody at the window.', 'soft')] } }, `
@bg bakery
@music sea
@in fumi R worry
@in hibi L soft
: It took Mai an hour to cross the bridge. I walked with her. She stopped eleven times.
@sfx door
: She was a tall woman with grey in her hair and a bitten curry bun in her hand. She stood where the school hat used to hang.
??hibi: She said, "Mum, this is revolting." And then she said, "What's in it?"
@close fumi tears
fumi.tears: ...Curry powder. And I left the sugar in.
@wait 1
fumi.tears: You were a very long minute.
@wide
: I let myself out. The melon bread was burning and for the first time in thirty-one years nobody in there cared.
@fx black
`] }] },

  ogata: { name: 'Ogata', job: 'Driver of the 99 bus', eps: [
    { at: 2, title: 'The number 99', pay: 900, scenes: [`
@bg bus
@music garage
@in ogata R flat
@in hibi L grin
ogata.flat: You're late.
hibi.grin: You rang me ten minutes ago.
ogata.flat: And you're late. My back's gone. The 99 has to run. Company rules say any licensed driver, and you've got a licence, which I consider a failure of the system.
hibi.shock: You want me to drive a BUS?
ogata.angry: I want you to drive it SLOWLY. There are people on it. They have hips.
hibi.laugh: I'm going to be so good at this.
ogata.shut: Four minutes late at every stop. No more and no less. It's what they're used to.
@fx black
`, { m: { ...BUS, title: 'Mind their hips', goal: 'Keep the passengers calm', env: 'dusk', music: 'garage', traffic: .7, fare: { want: 'calm', name: 'CALM' }, par: 90, seed: 131, track: genTrack(1311, 3300, .6, { jumps: 0 }), events: [say(.02, 'sys', 'Smooth driving keeps CALM up. Bumps and drifts lower it.'), say(.12, 'ogata', 'Mirrors. MIRRORS. Those are for looking at.', 'angry'), say(.4, 'hibi', 'It handles like a wardrobe!', 'laugh'), say(.68, 'ogata', 'You just overtook somebody. In my bus. I felt it.', 'shock')] } }, `
@bg bus
@music calm
@in ogata R flat
@in hibi L grin
ogata.flat: Three complaints.
hibi.grin: Only three!
ogata.flat: One was from me. I sent it from the back seat.
ogata.calm: ...A lady at Ariake said it was the first time she'd ever looked out of the window.
@close ogata soft
ogata.soft: Forty minutes a night, that lady, for years. I never thought about the window.
@fx black
`] },
    { at: 5, title: 'Year nine', pay: 1100, paint: 'Route 99', scenes: [`
@bg bus
@music calm
@in ogata R tired
@in hibi L calm
ogata.tired: Fog. Back's gone again. You know where the horn is.
hibi.calm: Mr. Ogata, what's that dent?
ogata.flat: What dent.
hibi.smirk: The front of the bus is a completely different bus from the back of the bus.
@close ogata shut
@wait 1
ogata.shut: You ever get the idea that a road ought to go somewhere?
hibi.worry: ...All the time.
ogata.calm: I got it once. Year nine. I put my foot down and I drove her at a gate.
@wide
hibi.shock: YOU drove a bus at the toll gate?
ogata.flat: He came out of his little box and asked if I was hurt. Gave me a sweet. Had her towed.
ogata.flat: So I went back on the 99. And I've complained about every single thing since. It's not much. But it's not NOTHING, is it?
hibi.soft: No. It's really not.
ogata.angry: Well, don't look at me like that. They've got hips. Drive.
@fx black
`, { m: { ...BUS, title: 'Last bus in the fog', goal: 'Get them home gently', env: 'fog', music: 'tense', notes: 1, traffic: .5, fare: { want: 'calm', name: 'CALM' }, par: 96, seed: 141, track: genTrack(1412, 3500, .7, { jumps: 0, tunnels: 0 }), events: [say(.05, 'nagi', "I've never read for a bus. Left five, and mind the lady with the leeks.", 'smile'), say(.5, 'ogata', 'Who is that on my radio?', 'shock'), say(.56, 'hibi', "My brother. He's very annoying.", 'grin'), say(.64, 'ogata', '...He has good diction.', 'calm')] } }, `
@bg bus
@music sad
@in ogata R soft
@in hibi L smile
ogata.soft: You didn't hit anything.
hibi.smile: You sound disappointed.
ogata.calm: Miss Arao, that road of yours. The one that isn't on the map. Is it wide?
hibi.soft: How wide would you need?
@close ogata smirk
ogata.smirk: Two and a half metres. Asking for a friend.
@fx black
`] },
    { at: 11, title: 'Not in service', pay: 1600, scenes: [`
@bg bus
@music garage
@in ogata R hard
@in hibi L smile
ogata.hard: At the bottom of Ariake hill the 99 turns right.
hibi.calm: Yes?
ogata.hard: It has turned right eleven thousand times. I have here a bus full of people who would like to know what is on the left.
hibi.grin: What IS on the left?
ogata.angry: I don't KNOW, that's the entire POINT!
@close ogata worry
ogata.worry: I can't do it. I got to the junction and my hands turned right. I'm seventy-one. My hands have gone right since before you were... since before.
@wide
hibi.soft: Budge up, then. I'll do the hands. You do the complaining.
@fx black
`, { m: { ...BUS, vmax: 60, title: 'Turn left', goal: 'Find out what is on the left', env: 'dawn', music: 'final', traffic: .5, fare: { want: 'thrill', name: 'THRILL' }, par: 90, seed: 151, track: [{ len: 380 }, { len: 240, turn: -80 }, { len: 420, rise: 14 }, { len: 48, kick: 4 }, { len: 44, gap: 1 }, { len: 420 }, { len: 220, turn: 60 }, { len: 300 }, { len: 220, turn: -50 }, { len: 48, kick: 4 }, { len: 44, gap: 1 }, { len: 500 }, { len: 260, turn: 60 }, { len: 700 }], events: [say(.02, 'sys', 'They want an adventure. Near misses, drifts and boost raise THRILL.'), say(.13, 'ogata', 'LEFT! We went LEFT! I felt that in my TEETH!', 'laugh'), say(.33, 'hibi', 'Everybody hold on to your hips!', 'grin'), say(.45, 'ogata', 'THE BUS WAS IN THE AIR! I WISH TO COMPLAIN ABOUT HOW GOOD THAT WAS!', 'laugh'), say(.8, 'ogata', "There's a park. Look at that. There's a whole park down here.", 'wet')] } }, `
@bg overlook
@music sea
@in ogata R soft
@in hibi L smile
: They all got off to look at it. It was a very small park. There was a swing.
ogata.soft: The lady from Ariake is on the swing.
hibi.smile: So she is.
ogata.calm: ...We're nineteen minutes late.
hibi.grin: Want me to step on it?
@close ogata smile
ogata.smile: No. I don't believe I do.
@fx black
`] }] },

  sota: { name: 'Sota and Daifuku', job: 'A man and his dog', eps: [
    { at: 3, title: 'A healthy dog', pay: 900, scenes: [`
@bg alley
@music calm
@in sota R worry
@in hibi L calm
sota.worry: Are you a taxi? You look like a taxi. Your car's orange.
hibi.flat: It's cream with orange accents.
sota.worry: It's my dog. This is Daifuku. I need the night vet, he's... I think there's something wrong with him.
@close hibi soft
: The dog looked at me. He was round and white and entirely pleased with everything.
hibi.smile: He looks great.
sota.worry: That's the thing. He's FOURTEEN.
hibi.shock: He's fourteen?
sota.worry: He's been fourteen for a while, I think. I keep meaning to count. Can you go gently? He gets carsick.
@fx black
`, { m: { title: 'Carsick', goal: 'Go gently. He is only small.', env: 'night', music: 'calm', traffic: .9, fare: { want: 'calm', name: 'DOG' }, par: 84, seed: 161, track: genTrack(1611, 3900, .75, { jumps: 0 }), events: [say(.02, 'sys', 'Smooth driving keeps the dog happy.'), say(.2, 'sota', 'He likes you. He only drools on people he likes.', 'smile'), say(.32, 'hibi', "On the SEATS?", 'shock'), say(.6, 'sota', "I got him the week I moved here. I don't know what I'd... he's just always been here.", 'soft')] } }, `
@bg alley
@music calm
@in sota R shock
@in hibi L calm
sota.shock: Nothing. She said there's nothing wrong with him at all. She said he's the healthiest dog she's ever seen.
hibi.smile: That's good, isn't it?
sota.worry: Yes. Yeah. She looked at his teeth and said he was about fourteen.
@close sota worry
sota.worry: She said that last time.
@wide
sota.smile: ...Do you want to shake his hand? He doesn't do it properly. He doesn't do anything properly. I've been trying to teach him "sit" his whole life.
: I shook his hand. It was the best part of my week.
@fx black
`] },
    { at: 7, title: 'Lost dog', pay: 1200, paint: 'Daifuku', scenes: [`
@bg alley
@music tense
@in sota R shock
@in hibi L worry
sota.shock: He's gone! I only put the bins out! He never goes anywhere, he doesn't even like the stairs...
hibi.hard: Which way?
sota.worry: There's flour on the pavement. He'd been in the bakery. He's left little... it's paws. All the way up the ring road.
hibi.grin: He's on the RING ROAD?
sota.worry: He's got very short legs! He can't have got far!
hibi.grin: Get in!
@fx black
`, { m: { title: 'Follow the flour', goal: 'Drive through the paw prints', env: 'dusk', music: 'garage', traffic: 1, seamName: 'PAWS', need: 5, seams: spread(8, .10, .93), par: 74, seed: 171, track: genTrack(1712, 4700, .95), events: [say(.08, 'sota', "There! And there! He's really MOVING!", 'shock'), say(.35, 'hibi', 'How is he faster than ME?', 'laugh'), say(.58, 'sota', "He's heading for the harbour. He's never seen the harbour.", 'worry')] } }, `
@bg overlook
@music sad
@in sota R soft
@in hibi L soft
: He was sitting at the end of the pier with his ears up, looking at the water. I don't think he'd noticed that he was sitting.
sota.wet: Daifuku! You stupid... you brilliant...
: He didn't turn round at first. He was listening to something.
sota.soft: He's never run away. I taught him everything he knows, which is nothing. Where did he get THAT from?
@close hibi worry
hibi.worry: I don't know.
: He'd just wanted to see it, I think. All by himself.
@wide
sota.worry: ...Hibiki. Can I say something mad? I remember burying him.
@wait 1
sota.wet: Under the plum tree. It was raining. I remember the towel. And he's right THERE.
@fx black
`] },
    { at: 11, title: 'Sit', pay: 1600, scenes: [`
@bg garage
@music calm
@in sota R wet
@in hibi L soft
sota.wet: I heard you on the radio. I'm one of them, aren't I? The ones who are asleep.
hibi.soft: Yeah.
sota.wet: And he isn't.
hibi.soft: ...No.
sota.wet: So if I go, he doesn't.
@close sota cry
sota.cry: I gave them him. They said bring one thing you can't do without. Everybody else brought their mum.
@wide
hibi.soft: He ran to the harbour on his own, Sota. You never taught him that. He's not just what you remember any more. He's a whole dog.
sota.worry: Who'd feed him?
hibi.smile: There's a lady in Kiba who makes a curry bun nobody will eat.
sota.wet: ...He'd eat it. He'd eat the bag.
hibi.smile: Shall we go and ask? They shut at two. So we'd have to go a bit fast.
sota.worry: He gets carsick.
hibi.grin: He ran up a motorway. I think he'll cope.
@fx black
`, { m: { title: 'The interview', goal: 'Kiba before two', env: 'night', music: 'drive', traffic: 1.1, limit: 32, bonus: 17, fare: { want: 'thrill', name: 'DOG' }, par: 62, seed: 181, track: genTrack(1813, 4300, 1), events: [say(.02, 'sys', 'He has changed his mind about speed. Near misses, drifts and boost.'), say(.25, 'sota', 'His head is out of the window. His whole FACE is flapping.', 'laugh'), say(.55, 'sota', "I've never seen him like this. I've had him fourteen years. Longer. I've never seen him like this.", 'tears')] } }, `
@bg bakery
@music sea
@in fumi R smile
@in sota L worry
fumi.smile: Well, he's got no references.
sota.worry: He's very... he's got a good heart. He sheds. He's scared of umbrellas. He likes to be told what time it is.
fumi.calm: It's ten to two, Daifuku.
@sfx heart
: And he sat.
@close sota shock
@wait 1
sota.shock: He SAT. I've been telling him to sit for...
sota.tears: He's never once sat.
@wide
fumi.soft: Come and see him before you go. And eat something. You're all bones.
: He stayed sitting for nearly a minute. Then he ate the bag.
@fx black
`] }] },

  rin: { name: 'Rin', job: 'Second fastest in the city', eps: [
    { at: 2, title: 'Second place', pay: 1000, scenes: [`
@bg alley
@music duel
@in rin R smirk
@in hibi L flat
rin.smirk: So you're the parcel girl.
hibi.flat: So you're the... yellow girl.
rin.grin: Rin. Fastest thing on the Loop Line. I've got a jacket.
hibi.calm: Says "2" on the back.
rin.angry: It's my NUMBER! It's not my... it's a number!
hibi.smirk: How many races have you won?
rin.flat: ...That's a very personal question.
hibi.grin: Tatsumi to the tower?
rin.grin: Try not to cry on the leather.
@fx black
`, { m: { title: 'Rin, round one', goal: 'Beat Rin to the tower', env: 'night', music: 'duel', traffic: .6, rival: { kind: 'rin', v: 65, must: 1, lose: 'SECOND PLACE' }, par: 66, seed: 191, track: genTrack(1911, 4400, 1), events: [say(.06, 'rin', 'Eat my dust, Parcel!', 'grin'), say(.4, 'rin', 'That was a lucky line. That was LUCK.', 'angry'), say(.82, 'rin', 'No no no no no...', 'shock')] } }, `
@bg alley
@music calm
@in rin R flat
@in hibi L grin
rin.flat: Second.
hibi.grin: By quite a bit.
rin.calm: It's all right. I'm used to it. I've got a shelf.
hibi.worry: You've got a shelf of second-place trophies?
rin.smile: They're nice! They're smaller, so you can fit more on.
@fx black
`] },
    { at: 4, title: 'Sideways', pay: 1100, paint: 'Rin yellow', scenes: [`
@bg roof
@music garage
@in rin R grin
@in hibi L calm
rin.grin: Okay. New plan. I've been thinking about it wrong. Winning's boring. Style is forever.
hibi.flat: You want to do a drifting contest.
rin.grin: I want to do a drifting CONTEST! How did you know?
hibi.calm: You painted it on your car.
rin.laugh: It's removable!
hibi.smirk: And if I get more points than you?
rin.soft: Then I'll have come second in TWO things. It's called range.
@fx black
`, { m: { title: 'Range', goal: 'Score 6000 drift points', env: 'dusk', music: 'garage', traffic: .15, drift: 6000, par: 80, seed: 201, track: genTrack(2012, 4700, 1.35, { jumps: 0, tunnels: 0 }), events: [say(.02, 'sys', 'Hold SQUARE and steer to drift. Longer slides score more.'), say(.3, 'rin', "More! Hang the back out! It's not a FERRY!", 'laugh'), say(.7, 'rin', 'Okay, that one was actually beautiful. I hate you.', 'shock')] } }, `
@bg roof
@music calm
@in rin R soft
@in hibi L smile
rin.soft: Do you ever get the feeling you were built for something? And it's not a good something?
hibi.worry: How do you mean?
rin.calm: I get to the last corner in front. I do, I'm in front loads. And then my foot comes up. Like it's not mine.
@close rin worry
rin.worry: Like there's somebody whose turn it is, and it's never me.
@wide
hibi.soft: Whose turn is it?
rin.smile: Dunno. Somebody's big sister, probably. That's what it feels like. Same time next week?
@fx black
`] },
    { at: 7, title: 'The foot', pay: 1300, scenes: [`
@bg alley
@music duel
@in rin R hard
@in hibi L calm
rin.hard: I practised. I've put a brick on the pedal.
hibi.shock: You've WHAT?
rin.hard: So my foot can't come up.
hibi.shock: How are you going to stop?
rin.calm: ...I've identified an area for improvement.
@fx black
`, { m: { title: 'The brick', goal: 'Beat Rin. She is not lifting.', env: 'rain', music: 'duel', traffic: .7, rival: { kind: 'rin', v: 69, must: 1, lose: 'THE BRICK WORKED' }, par: 72, seed: 211, track: genTrack(2113, 4900, 1.05), events: [say(.05, 'rin', 'BRICK!', 'laugh'), say(.35, 'rin', "It's going well! I can't slow down! It's going WELL!", 'shock'), say(.8, 'rin', "It's moved. It's moved. The brick's come OUT...", 'shock')] } }, `
@bg alley
@music sad
@in rin R tired
@in hibi L soft
rin.tired: I kicked it out.
hibi.soft: What?
rin.tired: At the last corner. The brick was fine. I kicked it out myself. I watched me do it.
@close rin wet
rin.wet: What's WRONG with me, Parcel?
@wide
hibi.soft: Nothing. I think somebody loved you a lot, and only ever saw you from in front.
rin.worry: ...What does that mean?
hibi.soft: Ask me in a couple of weeks. I'm still working it out about me.
@fx black
`] },
    { at: 11, title: 'Whose turn it is', pay: 1800, paint: 'Number one', scenes: [`
@bg overlook
@music truth
@in rin R calm
@in hibi L soft
hibi.soft: ...So that's it. That's what we are. Somebody had a little sister who always came second. And they missed her exactly like that.
@close rin shut
@wait 1.2
rin.shut: Did she let them win? Or did she lose?
hibi.worry: I don't know. I don't think they knew either.
@wide
rin.hard: Right. One more. Whole ring. No brick.
hibi.smile: I'm not going to let you win.
rin.grin: If you do I'll put the brick through your windscreen.
@fx black
`, { m: { title: 'No brick', goal: 'Race Rin, properly', env: 'night', music: 'final', traffic: .5, rival: { kind: 'rin', v: 74 }, par: 82, seed: 221, track: genTrack(2214, 6000, 1.05), events: [say(.05, 'hibi', 'You ready?', 'grin'), say(.08, 'rin', "No! Isn't it GREAT?", 'laugh'), say(.48, 'rin', "I can see the last corner. Don't say anything.", 'worry'), say(.80, 'rin', "It's my foot. It's MY foot. It's MY FOOT!", 'angry')] } }, `
@bg overlook
@music sea
@in rin R shock
@in hibi L grin
=0 hibi.shock: You WON.
=0 rin.shock: I didn't lift.
=0 hibi.laugh: Rin! You won! You were in front and then you stayed there!
=0 rin.tears: What do I do? What happens now? I've never been in this bit!
=0 hibi.grin: I think you just stand there and be unbearable.
=1 hibi.grin: Second.
=1 rin.shock: I didn't lift.
=1 hibi.soft: No. I saw. You were flat out the whole way. I just had more road left in me.
=1 rin.tears: I LOST! I actually, properly lost! That was all of me! Oh, that's a completely different feeling!
=1 hibi.laugh: You're going to be unbearable about this.
@close rin laugh
rin.laugh: I'm going to be unbearable for the rest of my LIFE!
@wide
: She turned her jacket inside out so there was no number on it at all. She wore it like that from then on.
@fx black
`] }] },
};

// ---------- talks at the garage: open between two chapters (first and last night they fit) ----------
const TALKS = [
  { id: 't1', who: 'Mato', title: 'The clutch', from: 2, to: 3, text: `
@bg garage
@music garage
@in mato R calm
@in hibi L grin
mato.calm: You ride the clutch.
hibi.grin: I do not ride the clutch.
mato.flat: I've got a jar of your clutch. It's a jar. I could show you the jar.
hibi.laugh: Why would you KEEP it?
mato.soft: ...Somebody ought to.
hibi.soft: You could just say you like having me around, you know.
mato.angry: I'm saying you owe me for a clutch.
@fx black` },
  { id: 't2', who: 'Juno', title: 'Rules for being dead', from: 3, to: 4, text: `
@bg roof
@music calm
@in juno R smirk
@in hibi L worry
hibi.worry: Do you miss it? Having a body?
juno.smirk: I've got one. It's lying down. It's very lazy.
hibi.flat: You know what I mean.
juno.calm: I miss being bored. You can't get properly bored in here. It's all so NICE.
juno.soft: I had a job in a phone shop. I used to stare at the ceiling. There was a stain like a duck.
@close juno soft
juno.soft: I'd give anything to see how that duck turned out.
@fx black` },
  { id: 't3', who: 'Nagi', title: 'Portsmouth', from: 3, to: 5, text: `
@bg cockpit
@music calm
@in hibi C smirk
hibi.smirk: Tell me about Portsmouth.
??radio: You tell me about Portsmouth. You drove off without me.
hibi.laugh: You were in the TOILET!
??radio: You got nine kilometres. You set the third-fastest time. With no co-driver. Do you know what that did for my career?
hibi.grin: I heard you, though. In my head. "Right five, you've left me in a car park."
??radio: I was saying it out loud. In the car park. People moved away from me.
@close hibi soft
: I laughed until my ribs hurt. It's such a good memory. I wonder which of us it belongs to.
@fx black` },
  { id: 't4', who: 'Mato', title: 'Rice', from: 4, to: 5, text: `
@bg garage
@music garage
@in mato R shut
@in hibi L shock
@in juno C smirk
hibi.shock: Is something on fire?
mato.shut: It's rice.
juno.smirk: It's charcoal with ambitions.
mato.hard: I've made rice every night of my life and I've burnt it every night of my life. That's how I know it's dinner.
hibi.smile: You could turn it down.
@close mato worry
mato.worry: ...Down?
@wide
: He looked at the dial for a long time. He'd never noticed it had other numbers.
@fx black` },
  { id: 't5', who: 'Juno', title: 'A picture of a stranger', from: 7, to: 8, text: `
@bg roof rain
@music sad
@in juno R calm
@in hibi L flat
hibi.flat: On the tower you said I look like the picture. What picture?
juno.calm: He's got one by his desk. You with a trophy bigger than your head. He talks to it when he thinks the line's shut.
hibi.smile: What does he say?
@close juno soft
juno.soft: Mostly what he had for lunch.
@wait .8
juno.shutsad: Sometimes he says sorry. I don't listen to those ones.
@wide
hibi.worry: Sorry for what?
juno.smirk: For lunch, probably. Have you seen what he eats?
: She was good at that. She'd leave a door open just long enough for you to see there was a room.
@fx black` },
  { id: 't6', who: 'Mato', title: 'Things I know how to do', from: 8, to: 8, text: `
@bg garage
@music calm
@in mato R calm
@in hibi L tired
mato.calm: Give me your hand. That's a feeler gauge. Tell me when it drags.
hibi.tired: Mato, it's three in the morning.
mato.calm: When it drags.
hibi.calm: ...There.
mato.smile: There. That's a tenth of a millimetre. You can feel a tenth of a millimetre. How'd you get to be so good?
@close hibi soft
hibi.soft: You taught me.
mato.soft: I did, didn't I. Last March. You dropped it down the block and swore for a minute straight.
@wide
mato.soft: That was a good March. That one was ours.
: I thought it was a funny way to put it.
@fx black` },
  { id: 't7', who: 'Nagi', title: 'What he can see', from: 10, to: 11, text: `
@bg cockpit
@music sad
@in hibi C soft
hibi.soft: What's it like down there? Really.
??radio: Cold. Quiet. It hums. There are forty-one thousand little green lights, and it's my job to walk past them and check they're all still green.
hibi.soft: Every day?
??radio: Twice. I say good morning to them. I know most of their names. There's a Mr. Hoshino who's been about to sneeze since 2011.
hibi.smile: Nagi.
??radio: I'm serious. It's terribly tense.
@close hibi wet
hibi.wet: You could have gone in. You could have been in here with me the whole time.
??radio: Somebody had to stay up and read you the road.
@fx black` },
  { id: 't8', who: 'Juno', title: 'Things to do in the rain', from: 10, to: 12, text: `
@bg roof
@music calm
@in juno R smile
@in hibi L soft
juno.smile: I'm making a list. "One. Get rained on."
hibi.smile: Two?
juno.smile: "Two. Complain about it."
hibi.grin: Three?
juno.calm: "Three. See if there are still ducks."
@wait .8
hibi.soft: How long's the list?
@close juno soft
juno.soft: Nineteen things. I've been very strict. I took out "learn the cello."
hibi.wet: Put it back.
juno.shutsmile: Hibiki.
hibi.wet: Put the cello BACK, Juno.
@wide
: She put it back. Number twenty, in capitals. She drew a duck playing it.
@fx black` },
  { id: 't9', who: 'Mato', title: 'The begonia with no name', from: 11, to: 12, text: `
@bg garage
@music garage
@in mato R worry
@in hibi L smile
mato.worry: What colour would you call that?
hibi.shock: ...I wouldn't. What IS that?
mato.smile: Crossed the red with the orange. It's not in the book. I looked. There's no such begonia.
hibi.soft: You made it up.
mato.soft: I made it UP! Me! I want to name it something.
@close mato soft
mato.soft: I had a daughter who gave me a city. I thought I'd name it after the one who gave me a March.
@wide
hibi.tears: You're going to call a flower Hibiki?
mato.flat: I'm going to call it "Clutch."
@fx black` },
];

// ---------- delivery orders ----------
const ORDERS = [
  ['Mrs. Aoki, Ariake', "Wedding cake. Not mine. I'm just very invested.", 'cake'], ['The aquarium', 'One (1) jellyfish. Do not discuss the future with it.', 'cake'], ['Antiques, Tenma', 'A vase. It has survived three wars. Please.', 'cake'], ['A chemistry teacher', "It's fine as long as it doesn't slosh.", 'cake'], ['Quartet, second violin', 'My cello. Yes, I play violin. It is complicated.', 'cake'],
  ['A man in a hurry', 'I left the bath running. In March.', 'fast'], ['Noodle bar, Tatsumi', 'Broth waits for nobody.', 'fast'], ['Organ delivery', 'A church organ part. Relax.', 'fast'], ['The late Mr. Sato', "I'm not dead. I'm just always late.", 'fast'], ['Night nurse', "Everyone's birthday is today. I need candles.", 'fast'],
  ['Retired stuntman', 'Take the long way. Scare me.', 'thrill'], ['Office party of one', "I've worked in insurance for years. Do something uninsurable.", 'thrill'], ['A grandmother', 'My doctor said no excitement. He is not here.', 'thrill'],
  ['A new father', 'He is asleep. He is finally asleep. Do NOT wake him.', 'calm'], ['Sommelier', 'I am carrying the wine internally.', 'calm'], ['Someone with a hat', 'It is a very tall hat.', 'calm'],
  ['Tyre shop', 'We need photos of smoke. Make smoke.', 'drift'], ['Film student', 'It is about grief, but with drifting.', 'drift'],
  ['The Kiba Times', 'Throw the papers through the lights. Everybody gets one.', 'papers'], ['Lost property office', 'Somebody has dropped their letters all over the ring road.', 'papers'],
  ['No name given', 'A box that hums. Toll Collection would like it back.', 'toll'], ['A clockmaker', 'It says the year is 2030. They will want this one.', 'toll'],
  ['Lighthouse keeper', 'New bulb. You can see the problem. Or rather, you cannot.', 'fog'], ['Weather bureau', "We've lost some fog. We have found it.", 'fog'],
];
const KIND = { cake: ['Fragile', 850], fast: ['Against the clock', 800], thrill: ['Wants a thrill', 850], calm: ['Wants a smooth ride', 800], drift: ['Drift score', 900], papers: ['Collect them all', 850], toll: ['Hot goods', 1000], fog: ['Fog, notes only', 950] };
// An order is [index, seed, stars]. Stars make the road longer, twistier and busier.
function orderMission(o) {
  const [i, seed, st] = o, [who, text, k] = ORDERS[i], len = 3200 + st * 500, bend = .75 + st * .12, e = ['night', 'dusk', 'rain', 'dawn'][seed % 4], calm = k === 'cake' || k === 'calm', tr = k === 'drift' ? genTrack(seed, len, 1.35, { jumps: 0, tunnels: 0 }) : genTrack(seed, len, calm ? bend * .85 : bend, { jumps: calm || k === 'fog' ? 0 : 1 }); const L = tr.reduce((a, q) => a + q.len, 0);
  const m = { title: who, goal: KIND[k][0], env: e, music: ['drive', 'garage', 'duel', 'calm'][calm ? 3 : seed % 3], traffic: .5 + st * .2, par: L / 68 + 3, seed: seed % 999 + 3, track: tr, pay: Math.round(KIND[k][1] * (.7 + st * .3) / 10) * 10, order: 1, events: [say(.03, 'mato', text.length < 70 ? '"' + text + '" Their words.' : 'You read the note. Off you go.', 'flat')] };
  if (k === 'cake') { m.cargo = { name: 'CARGO', lost: 'IT BROKE' }; m.par = L / 60 + 3; } if (k === 'fast') { m.limit = Math.round(L / 3 / (60 + st)) + 6; m.bonus = Math.round(L / 3 / (61 + st)) - 1; m.music = 'chase'; } if (k === 'thrill') m.fare = { want: 'thrill', name: 'THRILL' }; if (k === 'calm') { m.fare = { want: 'calm', name: 'CALM' }; m.par = L / 58 + 3; } if (k === 'drift') { m.drift = 3000 + st * 700; m.goal = 'Score ' + m.drift + ' drift points'; m.traffic = .15; m.par = L / 58; }
  if (k === 'papers') { m.seams = spread(8, .1, .93); m.need = 5; m.seamName = 'PAPERS'; m.goal = 'Collect at least 5'; } if (k === 'toll') { m.chase = st > 2 ? 2 : 1; m.env = 'toll'; m.music = 'chase'; m.goal = 'Lose the Toll cars'; } if (k === 'fog') { m.env = 'fog'; m.notes = 1; m.music = 'tense'; m.traffic = .3; m.goal = 'Drive by the notes'; } return m;
}
const newOrders = n => { const u = []; while (u.length < 3) { const i = Math.random() * ORDERS.length | 0; if (!u.some(o => o[0] === i || ORDERS[o[0]][2] === ORDERS[i][2])) u.push([i, 1000 + (Math.random() * 1e6 | 0), clamp(1 + Math.floor(n / 5) + (Math.random() * 2 | 0), 1, 5)]); } return u; };

// Endless: a new ring road each night. Checkpoints give less and less time.
const loopRun = seed => { const n = 24, tr = genTrack(seed, 24000, 1), L = tr.reduce((a, q) => a + q.len, 0); return { title: 'Loop run', goal: 'How far can you get?', env: 'night', music: 'drive', traffic: .5, limit: 26, checks: Array.from({ length: n }, (_, i) => (i + 1) * 950 / L), bonusAt: i => Math.max(9, 15 - i * .45), endless: 1, seed: seed % 999, track: tr, par: 999, stage: ['night', 'dusk', 'toll', 'rain', 'dawn'] }; };

// ---------- workshop ----------
const PARTS = { eng: ['Engine', 'Top speed and pull'], tyre: ['Tyres', 'Grip in corners'], tank: ['Boost tank', 'Boost lasts longer'], armor: ['Shell', 'Hits hurt less'], nerve: ['Nerves', 'Focus lasts longer'] }, COST = [800, 1600, 3000, 5000];
const PAINTS = { 'Arao orange': ['#f6efe2', '#f0602a', 0], 'Midnight': ['#26305e', '#e8e4f8', 700], 'Blood moon': ['#a81e30', '#1a1220', 700], 'Mint': ['#a8e8d0', '#f4f8f0', 700], 'Tenma violet': ['#6a48b8', '#ffd24a', 900], 'Ghost': ['#e8ecf4', '#9aa6c0', 900], 'All black': ['#16161e', '#3a3a48', 1200], 'Gold': ['#e8b83a', '#7a2a1a', 2500], 'Melon bread': ['#d8e88a', '#a87838', -1], 'Strawberry': ['#ffb0c0', '#d82a48', -1], 'Route 99': ['#e8e0c8', '#2a4a8a', -1], 'Daifuku': ['#fdfaf4', '#e8b8b8', -1], 'Rin yellow': ['#ffd83a', '#22222c', -1], 'Number one': ['#ffd83a', '#f6f4ee', -1] };
// Nights with free time, by the chapter that follows.
const HUB = new Set([2, 3, 4, 5, 7, 8, 10, 11, 12]);
