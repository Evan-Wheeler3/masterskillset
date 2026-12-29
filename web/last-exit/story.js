// The whole script. Lines read "who.mood: text"; lines that start with @ are staging; "? key | a | b" is a choice and "=n" lines follow it.
'use strict';
const STORY = [
{ title: 'DEAD AIR', sub: 'Chapter 1', scenes: [`
@bg cockpit
@music calm
: Shinonome City. The last week of December, 1999.
: Eleven at night is the best time to deliver a parcel. Nobody asks who you are. They're just glad you came.
@in hibi C flat
hibi.flat: Kiba, Kiba, Ariake, Kiba. Why does nobody ever order anything to somewhere interesting?
@sfx radio
??mato: Because interesting doesn't tip. You're four minutes behind, kid.
hibi.smirk: I'm four minutes behind your idea of me, Mato. My idea of me is doing great.
??mato: Your idea of you owes me for a clutch.
hibi.soft: ...Put it on Nagi's tab.
: He doesn't laugh. Two years, and it still isn't a joke. I keep checking.
??mato: Last one's the harbour. Refrigerated. If it melts, you bought it.
hibi.grin: Then I'd better not let it melt.
@fx black
`, { drive: 'm1' }, `
@bg cockpit
@music
: The parcel made it. I should have gone home.
@in hibi C calm
hibi.calm: Long way round, then. One lap. Clear my head.
@sfx static
@fx static
hibi.shock: ...?
??radio: --dred. Over crest. Into left four...
hibi.worry: Pirate station?
??radio: ...tightens. Don't cut.
@close hibi shock
: Rally pace notes. A co-driver reads them so the driver knows the road before she sees it.
: Distance. Direction. How bad it's going to be.
: I knew them before I knew my times tables. Because of who used to read them to me.
??radio: Hibi. You're braking early again.
@eyes hibi wet
@sfx heart
: My brother has been dead for two years.
hibi.wet: ...Nagi?
@sfx static
@fx static
: And then it was just the weather.
@fx black
`] },

{ title: 'LOOP LINE', sub: 'Chapter 2', scenes: [`
@bg garage
@music garage
@in mato R calm
@in hibi L tired
mato.calm: You look like something I'd charge extra to tow.
hibi.tired: Didn't sleep. Mato, does the radio in the Kestrel pick up anything... odd?
mato.smile: It's a 1984 radio in a 1984 car. It picks up everything odd.
hibi.worry: I heard him.
mato.calm: ...
mato.soft: Kid.
hibi.hard: He was reading notes. A road I don't know. "Three hundred over crest into left four." There's no left four in this city. I'd know. I've driven all of it.
mato.shut: Lots of roads outside the city.
hibi.calm: Yeah. That's what I thought. So I got the map out, to see where.
@close hibi worry
hibi.worry: Mato. When did you last leave Shinonome?
mato.calm: Went to the sea. With my daughter.
hibi.worry: When?
mato.worry: ...Summer.
hibi.worry: How did you get there?
@close mato worry
mato.worry: We just... We were there.
@wide
: He picked up a wrench, looked at it, and put it down in the same place.
hibi.hard: I've been to the sea too. I remember the sand. I remember Nagi buying me a melon soda. I don't remember one single metre of road.
hibi.hard: I remember every road I have ever been on.
mato.flat: Leave it alone, Hibiki.
hibi.shock: You never call me that.
mato.shutsad: ...Take a jacket, then. It gets cold out by the edge.
@fx black
`, { drive: 'm2' }, `
@bg overlook
@music tense
: I drove away from the city for eleven minutes in a straight line.
@in hibi C shock
: And there it was. In front of me.
hibi.shock: That's the harbour. That's the harbour I just left.
hibi.hard: Okay. Okay. Signs lie. Odometers don't. I went out. I went OUT.
??radio: You found the seam. Good. Now you know what it looks like when it's hiding something.
hibi.shock: Nagi?!
??radio: Can't hold this long. It costs... never mind what it costs. Are you eating?
@close hibi wet
hibi.wet: You're DEAD. You don't get to ask me if I'm eating!
??radio: ...Yeah. That's fair.
??radio: Listen. There's a road out. It isn't built yet. I'll read, you drive. Like always.
@eyes hibi tears
??radio: And Hibi, there's a man who's going to come and be very polite to you. Don't take the sweets.
@fx static
@sfx static
@fx black
`] },

{ title: 'EXACT CHANGE', sub: 'Chapter 3', scenes: [`
@bg booth
@music tense
: They closed one lane of the Loop Line at 2 a.m. Mine.
@in shiro R calm
@in hibi L flat
shiro.smile: Good evening. Toll collection. This won't take a moment.
hibi.flat: The Loop Line's free.
shiro.smile: It is! People are always so pleased when I tell them. Would you like a barley sweet?
hibi.hard: ...No. Thanks.
shiro.calm: Ah. Somebody warned you about the sweets.
@close shiro glare
shiro.glare: I give them to everybody, you know. There isn't anything in them. I just like to see people have one.
@wide
shiro.calm: Miss Arao. Last night you drove eleven minutes past the end of the city. How did it make you feel?
hibi.hard: Like asking who decided where the end was.
shiro.soft: I did. A long time ago. I put it exactly where people stop looking.
shiro.calm: Everyone here is warm. No one is hungry. It's nearly New Year, and it is always nearly New Year, and people love nearly New Year.
@close hibi worry
hibi.worry: What do you mean, always?
shiro.smile: Drive safely, Miss Arao. I would so hate for there to be a second accident.
@eyes hibi angry
hibi.angry: Say that again.
@sfx siren
@fx flash
@music duel
@wide
@out shiro
@in juno R smirk
juno.smirk: Don't bother. He only knows about nine sentences. He's just very good at them.
hibi.shock: Who are YOU?
juno.smile: Somebody who's been listening to your brother for six years. He's got a nice voice. Terrible jokes.
hibi.angry: Where is he? How do you...
juno.smirk: Ah, ah. I don't tell things to people who can't keep up with me.
juno.grin: Harbour ramp to Tenma Tower. If you can see my tail lights at the end, I'll buy you a coffee and ruin your life.
hibi.smirk: And if I'm in front?
juno.laugh: Oh, I LIKE her.
@fx black
`, { drive: 'm3' }, `
@bg alley
@music calm
@in juno R smirk
@in hibi L grin
hibi.grin: How do my tail lights look?
juno.flat: Smug. Black or milk?
hibi.smile: Milk.
@sfx coin
juno.calm: I'm Juno. It's not my name, but I left my name with my body, and I'd like to stay on good terms with both.
hibi.flat: ...You're going to have to go slower than that.
juno.soft: Yeah. That's what everyone says about this part.
@fx black
`] },

{ title: 'SIDE B', sub: 'Chapter 4', scenes: [`
@bg roof
@music truth
@in juno R calm
@in hibi L worry
juno.calm: What happened on New Year's Eve last year?
hibi.calm: Fireworks at the harbour. Mato fell asleep in a chair. We turned the calendar over and it was...
@close hibi shock
hibi.shock: ...It was January first. 1999.
juno.soft: And the year before that?
hibi.shock: ...1999.
@wide
juno.calm: Thirty-one times. Take a breath. Look at the city, not at me. It helps to look at something big.
juno.calm: Outside, the lights went out and didn't come back on. Forty-one thousand people lay down in a building by the sea, and somebody built them a year to wait in. The last good one.
juno.calm: It was meant to be for ten years. Nobody came to wake us.
hibi.worry: Us.
juno.smirk: I'm twenty-seven. I've been twenty-seven for ages. I'm really very good at it now.
hibi.hard: And Nagi? He's in that building too? He's alive?
@close juno worry
: She was quick about everything. Talking, driving, lying. That was the first time I saw her be slow.
juno.worry: He's alive, Hibiki. Yes.
@close hibi tears
hibi.tears: He's alive.
@wide
hibi.cry: He's ALIVE! I thought I... I was driving. That night on the pass. He called the corner and I heard it wrong, and I...
juno.sad: Hey. Hey. You should ask him about that. Not me. Promise you'll ask him.
@sfx tape
: She put a cassette in my hand. No label. Somebody had written "SIDE B" on it in my brother's awful handwriting.
juno.calm: Side A is the city. You go home, Mato burns the rice, and it's a nice life. I mean that. I've lived it.
juno.calm: Side B is the road out. He reads it. Nobody's ever been able to build it. You have to hear a corner and put it there, in the dark, before you've seen it.
juno.smile: You know anybody like that?
? tape | Play it. | Will it hurt people?
=0 hibi.hard: Give me the keys to whatever this plays in.
=0 juno.grin: It plays in you, sweetheart. Shut your eyes.
=1 hibi.worry: If the road gets built. Does anyone get hurt?
=1 juno.shutsad: ...That's the right question. I should have asked it six years ago. Shut your eyes.
@fx flash
@bg blank
@music build
: No ground. No sky. Just somewhere for a road to be.
??radio: There she is. Okay, Hibi. I read it, you lay it down. Then we drive it. In that order, please.
@in hibi C smile
hibi.smile: You always say that like it was ME who started without you.
??radio: Portsmouth stage. You left me in a car park.
@fx black
`, { build: 'b1' }, { drive: 'm4', road: 'b1' }, `
@bg blank
@music sad
@in hibi C smile
hibi.laugh: It held! Nagi, it HELD! Did you see that?
??radio: I saw it. ...I'd forgotten what it's like when you laugh.
hibi.soft: You sound tired.
??radio: It's late here.
hibi.worry: Nagi, that night on the pass...
??radio: Not yet. Ask me when it's finished. Please.
: He never said please. That should have told me.
@fx black
`] },

{ title: 'THE TOLL', sub: 'Chapter 5', scenes: [`
@bg booth
@music tense
@in shiro C calm
shiro.calm: Section one of an unauthorised road. It is remarkable work. The camber is exquisite.
shiro.calm: I check the weather outside each morning, you know. That is what I am for. When it is safe, I raise the barrier.
shiro.soft: It has never once been safe.
shiro.glare: So I must ask everyone to please stay in their lanes.
@fx black
@bg garage
@music garage
@in mato R worry
@in hibi L grin
@in juno C flat
juno.flat: They're outside. All of them. He's sent the whole motor pool.
mato.hard: Out the back. Through the car wash. Mind my begonias.
hibi.shock: You have begonias?
mato.angry: I have had begonias for THIRTY-ONE YEARS, now GO!
@close hibi shock
: Thirty-one.
@wide
@music
hibi.shock: ...You know.
mato.shutsad: First year I noticed, I smashed every clock in this shop. Second year, I made tea.
mato.soft: Go on, kid. I'll still be here. That's sort of the trouble with me.
@fx black
`, { drive: 'm5' }, `
@bg alley
@music calm
@in hibi L grin
@in juno R laugh
hibi.grin: Did you SEE the one that went over the...
juno.laugh: The one that WAVED! He waved! He was upside down and he waved!
@sfx heart
juno.shock: ...
@close juno shutsad
: She put her hand on the vending machine like it was an ordinary thing to do, and slid down it.
hibi.shock: Juno!
juno.shutsmile: It's fine. It does this. Give me a second and I'll be horrible to you again.
@fx black
`] },

{ title: 'TEA, THE SECOND YEAR', sub: 'Chapter 6', scenes: [`
@bg garage
@music sad
@in mato L calm
@in juno R tired
mato.calm: Drink. It's mostly sugar.
juno.tired: It's not real sugar.
mato.smile: It's not a real complaint.
juno.shutsmile: ...Ha.
juno.calm: I went in sick, Mr. Mato. Did I tell you? It was in my blood. They said sleep on it. In ten years there'll be something for it.
mato.sad: And there isn't.
juno.calm: There's a lovely view. The building's running out of power. One more winter, Nagi thinks. Then it doesn't matter who's sick.
mato.calm: So you can die in there or you can die out there.
juno.smile: You make it sound so bad. I want to get rained on. Real rain. The kind that hasn't been arranged.
@close mato soft
mato.soft: My daughter gave me to this place. I worked that out around year six. They asked every family for somebody to fill the streets with.
mato.soft: She must have remembered me very carefully. I've even got my bad knee.
@wide
juno.worry: Mr. Mato... does Hibiki know? About her...
mato.hard: No. And it's not going to be me, and it's not going to be you.
@sfx door
@in hibi C smile
hibi.smile: Not going to be you what?
juno.smirk: Washing up.
: Juno lied fast. Mato looked at his begonias.
??radio: Hibi. The antenna on Tenma Tower. If you get me to it, I can hold a line for hours. But it's raining, and he's closing the bridges at midnight.
juno.smirk: I'll navigate. I've always wanted to sit still while someone else crashed.
@fx black
`, { drive: 'm6' }, `
@bg roof rain
@music calm
@in juno R smile
@in hibi L smile
juno.smile: Two minutes to midnight. You're annoying. Has anyone told you that you're annoying?
hibi.grin: He used to put it in the pace notes. "Left three, long, you're annoying."
@sfx link
??radio: I heard that. ...I can hear all of that. It's so clear. Hello, Tenma Tower.
juno.soft: Hello, Nagi. She looks like the picture.
@close hibi worry
hibi.worry: What picture?
@wide
: Neither of them answered. It's funny how loud rain gets.
@fx black
`] },

{ title: 'LEFT FOUR', sub: 'Chapter 7', scenes: [`
@bg booth
@music truth
: He asked me to come alone. He put the kettle on. I hated how clean the cups were.
@in shiro R calm
@in hibi L hard
shiro.calm: You are going to finish it. I have done the arithmetic. I would like you to know what it is, first. That's only manners.
hibi.hard: It's a way out.
shiro.calm: For forty-one thousand people. Yes.
shiro.soft: There are three hundred and sixty thousand people in Shinonome, Miss Arao.
@close hibi worry
hibi.worry: ...What?
shiro.calm: A city needs more than sleepers. It needs a baker. A man who complains about the bus. Families gave us people they had lost, just as they remembered them.
shiro.calm: We call them echoes. They run on the dreaming of the ones asleep. When the sleepers wake...
shiro.shut: Well. The lights go off when you leave a room.
@wide
hibi.angry: Then I'll find another way. Nagi will know. He's lying in that building right now, and when he...
@close shiro soft
shiro.soft: Mr. Arao is not asleep, Miss Arao. He is the night watchman. He never went in at all.
@eyes hibi shock
shiro.soft: What does your name mean?
@music
@sfx heart
: Hibiki.
@sfx heart
: It means echo.
@fx static
@sfx static
@bg black
@music sad
@in hibi C dead
hibi.dead: Nagi.
??radio: ...I'm here.
hibi.dead: That night on the pass. I said I'd ask you when it was finished. I'm asking now.
??radio: Hibi...
hibi.dead: Which one of us died?
@wait 1.6
??radio: You turned nineteen that October. You had the whole car smelling of melon soda.
??radio: It was a left four. I'd turned two pages at once. I read you a five.
@close hibi wet
??radio: You did exactly what I said. You always did exactly what I said.
hibi.wet: ...I thought I heard it wrong. All this time. I thought it was me.
??radio: I know. I gave them the memory, and I got that part wrong too. I never could stand to look straight at it.
??radio: They wanted someone to fill the streets. I just wanted there to be a road somewhere with you on it.
@eyes hibi cry
hibi.cry: How old are you?
??radio: ...Fifty-five.
hibi.cry: You got OLD. You got old without me, you absolute...
??radio: I know. I know. It was awful. You'd have hated my hair.
@close hibi shutsad
hibi.shutsad: I need to drive. Don't read me anything. Just... don't hang up.
??radio: I won't hang up.
@fx black
`, { drive: 'm7' }] },

{ title: "NOBODY'S ROAD", sub: 'Chapter 8', scenes: [`
@bg garage
@music calm
@in mato R calm
@in hibi L tired
: He'd made two cups. He'd made two cups before I got there.
hibi.tired: What did you do? The second year. After the clocks.
mato.calm: Tea.
hibi.flat: Be serious.
mato.soft: I am. I thought, this isn't my shop. It's a memory of my shop. Then the kettle boiled, and somebody had to pour it, and it was me.
mato.calm: Then I planted a begonia. My daughter never knew I liked them. I didn't know I liked them. Nobody remembered that into me.
@close hibi worry
hibi.worry: ...Say that again.
mato.worry: I like begonias?
@wide
hibi.shock: Nobody remembered it. So who's dreaming it?
@sfx door
@in juno C shock
juno.shock: The road. Hibiki. I ran the numbers on your road. Section one's been drawing no power. None. No one's dreaming it. It just STAYS there.
hibi.hard: Because it wasn't in anybody's head. I made it. Me.
mato.shock: ...Thirty-one begonias.
hibi.grin: Echoes don't need a dreamer. We just need to stop repeating ourselves!
@music build
??radio: Forty-one thousand beds. If they all get up, that's forty-one thousand beds' worth of power with nobody using it.
??radio: That would light one small city for... Hibi. That would light it for a very long time.
juno.wet: So nobody has to...
hibi.smile: Everybody out who wants out. And we keep the lights on. Us. On purpose.
@close hibi hard
hibi.hard: But it can't be your road, Nagi. Not your notes. If I only build what you remember, it goes when you go.
??radio: So what do I read?
hibi.soft: Nothing. This time you listen, and I'll read it to you.
@fx black
`, { build: 'b2' }, { drive: 'm8', road: 'b2' }, `
@bg blank
@music sad
@in hibi C soft
??radio: Right three, over crest, long, long... and then you just made something up.
hibi.grin: I made ALL of it up.
??radio: It was better than mine.
hibi.soft: Nagi. I heard you fine. That night. I need you to know it. You said five, and I'd have taken it at five for you a hundred times.
??radio: ...
hibi.tears: So put it down now. You've been carrying it since before I was born.
@fx black
@bg station
@in nagi2 C cry
: Six hundred metres under a sea I have never seen, a man in a cold room put his head on a desk.
@fx black
`] },

{ title: 'EXIT 0', sub: 'Chapter 9', scenes: [`
@bg overlook
@music truth
: December thirty-first, 1999. Eleven forty-one at night. For the thirty-second time.
@in juno R smile
@in hibi L calm
juno.smile: They're all down there, look. Forty-one thousand people in borrowed cars. I told them in the queue for fireworks. Did you know you can just TELL people things?
hibi.smile: Were they scared?
juno.calm: A man asked if he could bring his dog. The dog's an echo. The dog's staying with the baker. There was a whole negotiation.
@close juno soft
juno.soft: I'm not going to be out there long, Hibiki. A summer, if I'm rude to it.
hibi.wet: You could stay. There'd be power. You could...
juno.shutsmile: Be twenty-seven again? I've done it. I was brilliant at it.
juno.soft: I want a day that I can't have twice.
@wide
? juno | Then don't you dare be late. | I'll miss you.
=0 hibi.tears: Then don't you dare be late for it.
=0 juno.laugh: Me? I'll be in front of you the whole way.
=1 hibi.tears: I'm going to miss you. So much. You were so horrible to me.
=1 juno.tears: ...It was the most fun I've had in thirty-one years.
juno.smile: My real name's Yuki. In case you name a street.
@sfx bell
@out juno
@out hibi
: Somewhere behind us the shrine bell started. A hundred and eight, to ring the old year out.
??radio: Okay. Last stage. All the sections, end to end. I've got my own notes for the finish. I walked it. It's the pass, Hibi.
??radio: They built the exit where I remembered an ending.
@in hibi C hard
hibi.hard: So there's a left four.
??radio: There's a left four.
hibi.soft: Then read it to me.
@fx black
`, { drive: 'm9' }, `
@bg gate
@music truth
: One man, one booth, one barrier. And a road behind me lit from end to end with headlights.
@in shiro R calm
@in hibi L calm
shiro.calm: It's eleven fifty-eight. You've brought rather a lot of people.
hibi.calm: You could have stopped me. Back there. You had the cars.
shiro.shut: ...Your left four was very beautiful.
shiro.calm: It isn't safe out there. The air is thin. There is so little of anything. Some of them will not see spring.
hibi.calm: I know.
shiro.worry: I was to open when it was safe. I look every morning. I have looked eleven thousand times.
@close shiro worry
shiro.worry: They came at my gate with hammers. With computer viruses. A man once used a bus. In thirty-one years...
hibi.soft: Did anybody ever just ask you?
@eyes shiro wet
@sfx heart
@wait 1
@wide
hibi.soft: Who were you? Before. Somebody gave you to this place too.
@close shiro soft
shiro.soft: ...Exit Nine. A little girl came through each summer in the back of her parents' car, on the way to the sea. I used to give her a barley sweet.
shiro.tears: She grew up and she built a city. And out of everyone she had ever met, she remembered me to look after it.
@wide
hibi.tears: Then you know what the job is. It was never to keep them in.
hibi.soft: Excuse me, sir. We'd like to go to the sea, please.
@close shiro shutsmile
@wait 1.2
shiro.tears: ...Of course, miss. Mind how you go.
@sfx door
@sfx bell
@fx flash
@out shiro
@out hibi
@bg gate open
@music sea
: And he raised the barrier. And he stood there, and gave a sweet to every single car.
@fx black
`] },

{ title: 'DAYBREAK', sub: 'Chapter 10', scenes: [`
@music sea
@car {"env":"sea","track":[{"len":900},{"len":500,"turn":-20},{"len":900}],"world":{"noCity":1,"noPillars":0,"start":0,"finish":0},"v":40,"pal":"juno","shot":"heli"}
: They went by for forty minutes. Taxis. Vans. A bus, driven quite well this time.
@shot side
: Juno kept pace with me as long as there was road to do it on.
??juno: This is where it gets bright for you, isn't it.
??hibi: Yeah. This is me.
@shot front
??juno: You were in front, you know. That first night. By about a foot. I've been furious for weeks.
??hibi: Go get rained on, Yuki.
@pass
@sfx boost
@shot ahead
: She flashed her lights twice. Then she was just light.
@fx black
@bg sea
@in hibi C calm
@sfx wave
: I stopped where I stop. It's not a wall. It's only where the remembering runs out.
@sfx bell
: A hundred and seven.
@wait 1
@sfx bell
: A hundred and eight.
: Behind me, somebody in the city started to cheer, and then everybody did, and it was a sound I had never heard before.
@close hibi shock
hibi.shock: ...Two thousand.
hibi.laugh: It's the year TWO THOUSAND! Nagi! NAGI! It's a new year! It's a new one!
??radio: Happy New Year, Hibi.
@wide
hibi.smile: Where are you? You sound echoey.
??radio: Bottom of the stairs. There's a door. The first ones are awake, they're holding each other up, and one of them got it open.
??radio: I haven't been outside in nineteen years. I've got as far as the door.
@fx black
@bg station open
@in nagi2 C worry
nagi2.worry: ...I don't think I can, Hibi. I read things. I was always the one who read things. You were the one who went.
??hibi: Okay. So swap.
nagi2.shock: What?
??hibi: I'll read. You drive.
@close nagi2 wet
??hibi: Straight. Ten. Over a step. Caution, step.
nagi2.wet: ...Step.
??hibi: Into right three, opens. There'll be wind.
nagi2.tears: There's wind.
??hibi: Two hundred. Soft underfoot. That's sand. Don't cut.
nagi2.tears: I'm not cutting.
@fx white
@bg sea
@in nagi2 C tears
@wait 1.4
: It was grey, he told me. It was cold and it stank, and a woman with white hair was standing in the shallows with her arms out, because it had started to rain.
??hibi: What's it look like? Nagi? What's next?
@close nagi2 shutsmile
@wait 1.2
nagi2.tears: ...Straight on.
nagi2.smile: Straight on, Hibi. As far as I can see.
@eyes nagi2 tears
nagi2.tears: And it opens.
@fx black
`, { credits: 1 }] },
];

// ---------- missions ----------
const say = (at, who, text, mood = 'calm', extra = {}) => ({ at, who, text, mood, ...extra });
const MISSIONS = {
  m1: { title: 'The last parcel', goal: 'Reach the harbour in time', env: 'night', music: 'drive', limit: 38, bonus: 17, traffic: 1, par: 68, seed: 3, signs: [[.12, [0, 2]], [.5, [2, 1]], [.8, [0, 7]]],
    track: [{ len: 420 }, { len: 260, turn: 34 }, { len: 300 }, { len: 280, turn: -46, rise: 8 }, { len: 360 }, { len: 220, turn: 40 }, { len: 220, turn: -40 }, { len: 420, tunnel: 1 }, { len: 300, turn: 60, rise: -10 }, { len: 400 }, { len: 260, turn: -70 }, { len: 240, turn: 30 }, { len: 700 }],
    events: [say(0, 'sys', 'R2 accelerates. Steer with the left stick. L2 brakes.'), say(.10, 'mato', 'Cut it close past the traffic. Nerves are free fuel.', 'smile'), say(.19, 'sys', 'Near misses and drifts fill BOOST. Hold CIRCLE to use it.'), say(.30, 'sys', 'Hold SQUARE and steer to drift. Let go to shoot out of it.'), say(.44, 'hibi', 'Come on, Kestrel. Show off a little.', 'grin'), say(.60, 'sys', 'Hold TRIANGLE for FOCUS. The world slows down. You do not.'), say(.86, 'mato', "I can hear the ice cream sweating from here.", 'flat')] },
  m2: { title: 'Straight out of town', goal: 'Drive through the seams', env: 'dusk', music: 'drive', traffic: .8, par: 70, seed: 9, signs: [[.08, [0, 1]], [.25, [1, 0]], [.42, [4, 4]], [.60, [4, 4]], [.78, [4, 4]]], seams: [[.18, -3], [.30, 4], [.42, 0], [.52, -5], [.63, 5], [.74, -2], [.86, 3]],
    track: [{ len: 500 }, { len: 300, turn: 24, rise: 10 }, { len: 420 }, { len: 260, turn: -50 }, { len: 260, turn: 50 }, { len: 400, tunnel: 1 }, { len: 360, turn: -40, rise: -10 }, { len: 380 }, { len: 300, turn: 66 }, { len: 420 }, { len: 260, turn: -36 }, { len: 260, turn: 36 }, { len: 600 }],
    events: [say(.04, 'hibi', 'Straight out. Past the last sign, past the last lamp.'), say(.16, 'hibi', 'What is THAT? Is the air torn?', 'shock', { fx: 'static' }), say(.32, 'hibi', "They're in the gaps. Like the road's been stitched.", 'worry'), say(.45, 'hibi', '"No exit." That sign is new.', 'hard'), say(.62, 'hibi', '"No exit." Same sign. Same sticker on it.', 'shock', { env: ENV.night }), say(.80, 'hibi', "I'm not turning. I am NOT turning.", 'angry', { fx: 'static' })] },
  m3: { title: 'Coffee', goal: 'Beat Juno to Tenma Tower', env: 'night', music: 'duel', traffic: .7, rival: { kind: 'juno', v: 68, must: 1 }, par: 72, seed: 14, signs: [[.3, [2, 0]]],
    track: [{ len: 460 }, { len: 200, turn: -58 }, { len: 200, turn: 58 }, { len: 340 }, { len: 300, turn: 100, rise: 12 }, { len: 300 }, { len: 48, kick: 3.5 }, { len: 62, gap: 1 }, { len: 360 }, { len: 260, turn: -80 }, { len: 420, tunnel: 1 }, { len: 180, turn: 48 }, { len: 180, turn: -48 }, { len: 180, turn: 48 }, { len: 320, rise: -12 }, { len: 280, turn: -90 }, { len: 640 }],
    events: [say(.05, 'juno', "That's Nagi's car. He said it was faster.", 'smirk'), say(.25, 'juno', 'Jump coming up. Commit to it or be a cautionary tale.', 'grin'), say(.47, 'hibi', 'Do you ever stop talking?', 'flat'), say(.52, 'juno', 'I was unconscious for thirty-one years. Let me have this.', 'smile'), say(.82, 'juno', "Oh, you're actually GOOD.", 'shock')] },
  m4: { title: 'The first thing I ever built', goal: 'Drive the road you laid', env: 'blank', music: 'build', notes: 1, noClock: 1, par: 60, chapterRoad: 1, events: [say(.05, 'nagi', 'Trust the notes. The number is how open it is. Low is tight.', 'smile'), say(.45, 'hibi', "It's solid. I drew it, and it's solid!", 'laugh'), say(.8, 'nagi', 'Flat to the end. Go on. Show me.', 'soft')] },
  m5: { title: 'Mind the begonias', goal: 'Shake off the Toll', env: 'toll', music: 'chase', traffic: .45, chase: 2, par: 77, seed: 21, tolls: [.5], gates: [[.22, -3.6], [.30, 3.6], [.485, 0], [.58, 4.6], [.66, -4.6], [.84, 2], [.875, -3]],
    track: [{ len: 520 }, { len: 260, turn: 44 }, { len: 360 }, { len: 240, turn: -60 }, { len: 240, turn: 30 }, { len: 460 }, { len: 300, turn: 80, rise: 10 }, { len: 420 }, { len: 48, kick: 4 }, { len: 70, gap: 1 }, { len: 420 }, { len: 260, turn: -90, rise: -10 }, { len: 380, tunnel: 1 }, { len: 240, turn: 40 }, { len: 800 }],
    events: [say(.03, 'juno', 'They ram from the side. Boost into them or drift into them. Be ruder than they are.', 'smirk'), say(.18, 'sys', 'Barriers: aim for the gap between the amber lights.'), say(.36, 'mato', 'I can see you on the news. Sit up straight.', 'laugh'), say(.55, 'hibi', "How many cars does one toll road NEED?", 'angry'), say(.78, 'juno', 'Last stretch! Lose them in the lights!', 'grin')] },
  m6: { title: 'Unarranged rain', goal: 'Tenma Tower before midnight', env: 'rain', music: 'drive', traffic: 1.1, limit: 36, bonus: 18, par: 68, chase: 1, seed: 33, soft: .8,
    track: [{ len: 380 }, { len: 240, turn: 50 }, { len: 240, turn: -80 }, { len: 360, rise: 14 }, { len: 260, turn: 60 }, { len: 340 }, { len: 200, turn: -40 }, { len: 200, turn: 60 }, { len: 48, kick: 4 }, { len: 66, gap: 1 }, { len: 400, rise: -8 }, { len: 280, turn: -100 }, { len: 360, tunnel: 1 }, { len: 240, turn: 70 }, { len: 700, rise: 20 }],
    events: [say(.05, 'juno', "Left. No, my left. There's only one left, isn't there.", 'tired'), say(.20, 'hibi', 'You okay?', 'worry'), say(.24, 'juno', "Eyes on the road. I'm decorative.", 'shutsmile'), say(.42, 'juno', 'He timed this rain. Eleven to one, every Tuesday. I looked it up.', 'flat'), say(.55, 'hibi', 'Where do you want to go? When you get out?', 'soft'), say(.62, 'juno', '...Somewhere it might not rain. And then it does.', 'soft'), say(.85, 'nagi', 'I can see your lights. Hibi, I can see your LIGHTS.', 'wet')] },
  m7: { title: 'Do not hang up', goal: 'Just drive', env: 'dawn', music: 'sad', traffic: .15, safe: 1, noClock: 1, noFocus: 1, noRank: 1, vmax: 54, par: 999, seed: 40, checks: [],
    track: [{ len: 600 }, { len: 500, turn: 30 }, { len: 500, turn: -40, rise: 12 }, { len: 600 }, { len: 500, turn: 50 }, { len: 600, rise: -10 }, { len: 700 }],
    events: [say(.08, 'nagi', '...', 'shutsad'), say(.16, 'hibi', "Did I like it? Being alive? The other me.", 'dead'), say(.24, 'nagi', 'You were cross about most of it. You sang in the car.', 'soft'), say(.33, 'hibi', 'I sing in the car.', 'wet'), say(.40, 'nagi', 'I know. I leave the line open sometimes. I should have asked.', 'soft'), say(.52, 'hibi', "The melon soda's not a real memory of mine, is it. It's yours.", 'sad'), say(.61, 'nagi', 'It was mine. You had it for thirty-one years. I think it might be yours by now.', 'soft'), say(.74, 'hibi', '...The light on the water tanks. Did you give me that?', 'worry'), say(.82, 'nagi', "No. I've never seen it. What does it look like?", 'worry'), say(.90, 'hibi', "It looks like somebody left the morning on.", 'soft')] },
  m8: { title: 'All of it made up', goal: 'Drive it before they erase it', env: 'blank', music: 'chase', notes: 0, chase: 2, par: 90, chapterRoad: 1, soft: .8, events: [say(.04, 'hibi', "Okay. I'll read. You listen.", 'grin'), say(.22, 'hibi', "Long, long, don't brake, trust me!", 'laugh'), say(.42, 'nagi', "I don't know this road. Hibi, I don't KNOW this road!", 'laugh'), say(.68, 'hibi', 'Nobody does! Isn\'t it brilliant?', 'grin')] },
  m9: { title: 'The last stage', goal: 'Lead them to Exit 0', env: 'toll', music: 'final', traffic: 0, chase: 2, notes: 1, par: 106, seed: 50, tail: 60, tolls: [.985], checks: [.2, .4, .6, .8], gates: [[.10, 3.6], [.17, -3.6], [.33, 0], [.37, 4.5]], world: { convoy: 1 }, env2: 1,
    track: [{ len: 560 }, { len: 260, turn: 50 }, { len: 420 }, { len: 260, turn: -70, rise: 10 }, { len: 420 }, { len: 48, kick: 4 }, { len: 70, gap: 1 }, { len: 460 }, { len: 280, turn: 90 }, { len: 420, style: 1 }, { len: 260, turn: -60, style: 1 }, { len: 300, style: 1, boost: 1 }, { len: 48, kick: 5, style: 1 }, { len: 84, gap: 1 }, { len: 420, style: 1 }, { len: 240, turn: 60, style: 1 }, { len: 240, turn: -90, style: 1, rise: 12 }, { len: 500 }, { len: 300, turn: 40 }, { len: 420, rise: 14 }, { len: 260, turn: -92 }, { len: 700 }],
    events: [say(.03, 'mato', 'Hibiki! Look behind you!', 'shock', { fn: d => { d.lookT = 3.4; } }), say(.07, 'hibi', "It's everyone. It's the whole CITY.", 'tears'), say(.13, 'mato', "Baker's here. Bus man's here. He's complaining. We're keeping the lights on, kid. On purpose.", 'laugh'), say(.28, 'shiro', 'Please return to your lanes. Please. I am asking.', 'worry'), say(.43, 'juno', "Your road's coming up. Section one. God, look at it glow.", 'wet', { env: { ...ENV.blank, city: .6 } }), say(.56, 'hibi', 'Nobody remembered this. Nobody but us!', 'grin'), say(.70, 'nagi', "That's the pass. That's... Hibi. I don't think I can read this one.", 'wet', { env: { ...ENV.dawn, city: 0 }, fn: d => { d.enemies = []; d.o.chase = 0; } }), say(.755, 'hibi', "Yes you can. I'm right here. Read it.", 'soft'), say(.805, 'nagi', '...Three hundred. Over crest.', 'shutsad'), say(.85, 'nagi', 'Into left FOUR. Left four, Hibi, tightens, DO NOT CUT!', 'cry'), say(.912, 'hibi', 'Left four. Copy.', 'smile'), say(.94, 'nagi', '...You made it. You made it. You made it.', 'cry')] },
};
// Boards: cells are [x, z, level]. Pieces: S straight, L, R, U up, D down, J jump, B boost.
const BOARDS = {
  b1: { title: 'Section one', w: 5, d: 6, start: [1, 0, 0], goal: [3, 5, 0], nodes: [[1, 2, 0], [3, 3, 0]], block: [[1, 4, 0], [2, 4, 0], [1, 5, 0]], stock: { S: 5, L: 2, R: 2 }, help: 1, talk: [['nagi', 'Pick a piece, press CROSS. Touch both lamps, reach the gate. I can read you the next one: press TRIANGLE.', 'smile']] },
  b2: { title: "Nobody's road", w: 7, d: 7, start: [1, 0, 0], goal: [5, 6, 1], nodes: [[1, 3, 0], [4, 2, 0], [5, 4, 1]], block: [[2, 0, 0], [2, 2, 0], [1, 5, 0], [3, 3, 0], [3, 3, 1], [4, 5, 0], [4, 5, 1], [6, 3, 0], [6, 3, 1]], stock: { S: 5, L: 4, R: 4, U: 1, J: 1, B: 2 }, talk: [['nagi', "No notes from me. Read it out as you go. I'm writing it down.", 'soft'], ['hibi', 'Wherever feels good. Then wherever feels better.', 'grin']] },
};
