// Island Story: what is said in the street's small scenes (moments.js), and who says it. Everything here is made up. The two
// sides of an argument are each right about something, nobody's origin is ever the point, nobody is mocked for how they
// speak, and there is no crime in it. `cast`: the kinds of people (looks.js, KIN) each part may be given to; a line is
// [who, what they say, how they say it (a posture of characters.js, by default to talk)].

export const DISPUTES = [
  { id: 'porte', cast: [['toko', 'warung'], ['vacances', 'warga', 'nomade']], lines: [
    [0, 'Your scooter has been blocking my door since this morning.'], [1, 'Five minutes! I’m just having a coffee.'], [0, 'You said five minutes two hours ago.'], [1, 'Nobody comes through here anyway.'], [0, 'My customers do. Well, they did.']],
    peace: [[1, 'All right… Sorry. I’ll move it straight away.', 'plead'], [0, 'Thank you. And the coffee’s on me.', 'laugh']], split: [[1, 'All this fuss over a scooter!'], [0, 'That’s right. Have a nice day!']] },
  { id: 'monnaie', cast: [['resto', 'warung', 'toko'], ['vacances', 'surfeur', 'keluarga']], lines: [
    [0, 'It’s twenty thousand short.'], [1, 'I gave you a hundred note!'], [0, 'A fifty. It’s still in my hand, look.'], [1, 'Then it shrank.'], [0, 'Let’s count again together. Slowly.']],
    peace: [[1, 'Ah. The other one’s in my pocket. My mistake.', 'plead'], [0, 'Tidak apa-apa. It happens to everyone.', 'laugh']], split: [[1, 'Here, your twenty thousand. There.'], [0, 'Suksma. And enjoy your meal all the same.']] },
  { id: 'musique', cast: [['keluarga', 'warga'], ['nomade', 'creator', 'plage']], lines: [
    [0, 'Your music last night: the whole alley knows it by heart.'], [1, 'It was a birthday!'], [0, 'At my place we get up at five.'], [1, 'We didn’t know…'], [0, 'We knocked three times. You thought it was the drums.']],
    peace: [[1, 'At ten we turn it down. Promise.', 'plead'], [0, 'Ten o’clock. And next time, invite us.', 'laugh']], split: [[1, 'We’ll see.'], [0, 'Oh, we’ve seen.']] },
  { id: 'vague', cast: [['surfeur', 'monitor'], ['surfeur', 'fit']], lines: [
    [0, 'That wave was mine.'], [1, 'You were behind!'], [0, 'I was at the peak, ask anyone.'], [1, 'The peak of what? You were still paddling.'], [0, 'You dropped in on me. I drank half the sea.']],
    peace: [[1, 'OK. The next one’s yours.', 'plead'], [0, 'And so is the coconut.', 'laugh']], split: [[1, 'Learn to paddle.'], [0, 'Learn to look.']] },
  { id: 'chemin', cast: [['vacances'], ['vacances']], lines: [
    [0, 'The temple was on the left.'], [1, 'The phone said right.'], [0, 'The phone took us into a chicken coop.'], [1, 'A very fine chicken coop.'], [0, 'I have feathers up to my knees!']],
    peace: [[1, 'All right. Left, then.', 'plead'], [0, '…It was a fine one, that’s true.', 'laugh']], split: [[1, 'You go left. I’m going to eat.'], [0, 'Very well. Left. All alone, to the left.']] },
  { id: 'course', cast: [['supir'], ['vacances', 'nomade', 'plage']], lines: [
    [0, 'We said thirty thousand.'], [1, 'We said twenty-five.'], [0, 'Twenty-five to the crossroads. After that there was the hill.'], [1, 'The hill wasn’t in the contract!'], [0, 'It wasn’t in my tank either.']],
    peace: [[1, 'Thirty. And thank you for the hill.', 'plead'], [0, 'Suksma! The way down is free.', 'laugh']], split: [[1, 'Twenty-seven, and not another word.'], [0, 'Not another word. But we won’t forget.']] },
];
/// When it goes too far: what is said on the way there, and once somebody has parted the two.
export const HARD = { lines: [[1, 'Step back a little, would you?', 'argue'], [0, 'Don’t touch me.', 'argue'], [1, 'Or what?', 'argue']], stop: ['Stop! That’s enough, both of you!', 'Hey! Cukup! Calm down!', 'Whoa, whoa, whoa! Each to your own side!'], after: [[0, 'He pushed me!', 'sore'], [2, 'And now it’s over. Come on. Everybody home.', 'plead'], [1, '…Fine. I’m going.', 'sore']] };

/// Several people with something to be glad about.
export const PARTIES = [
  { id: 'toit', cast: [['warga'], ['keluarga'], ['warga'], ['toko']], lines: [[0, 'The roof holds! The house is finished!', 'cheer'], [1, 'Three years! Three years, and it rains outside, no longer inside!'], [2, 'A speech!'], [0, 'No speech. We dance.', 'laugh']], thanks: 'Suksma! Come and see the roof, some rainy day.' },
  { id: 'diplome', cast: [['hotel'], ['keluarga'], ['resto'], ['tetua']], lines: [[1, 'She got it! Her diploma!', 'cheer'], [0, 'Papa, the whole street can hear you.'], [1, 'That’s the idea!'], [2, 'Selamat! Selamat!', 'cheer'], [3, 'I said so. Back in the year two thousand, I said so.', 'laugh']], thanks: 'Thank you! I’m still shaking a little.' },
  { id: 'debout', cast: [['vacances'], ['monitor'], ['surfeur'], ['fit']], lines: [[0, 'Standing! I was standing! Four seconds!', 'cheer'], [1, 'Three. But good ones.', 'laugh'], [2, 'You never forget the first one.'], [0, 'I want to tell everybody about it!', 'cheer']], thanks: 'Four seconds! Can you imagine?' },
  { id: 'match', cast: [['bugar'], ['supir'], ['warga'], ['bugar']], lines: [[0, 'We didn’t lose! For the first time!', 'cheer'], [1, 'Nil nil. A legend.', 'laugh'], [2, 'The keeper! Carry the keeper!'], [3, 'No, no, put me down!', 'laugh']], thanks: 'Thank you! We play on Sunday. We need noise.' },
];

export const REUNIONS = [
  [[0, 'No… Is that you?', 'hail'], [1, 'Three years! You haven’t changed.', 'hail'], [0, 'You have. You smile now.', 'laugh'], [1, 'Come on, let’s grab a bite and you’ll tell me everything.']],
  [[0, 'Hey! I’ve been looking for you everywhere!', 'hail'], [1, 'I was at the beach. Like I said.'], [0, 'There are eleven kilometres of beach.', 'laugh'], [1, 'And you started at the wrong end, I bet.', 'laugh']],
  [[0, 'Apa kabar? And the family?', 'hail'], [1, 'Baik, baik! The little one walks. Towards everything that breaks.', 'laugh'], [0, 'Mine talks. Against everything I say.', 'laugh'], [1, 'Come over on Sunday. We’ll let them negotiate with each other.']],
];
export const NOMADS = { cast: [['nomade'], ['nomade'], ['creator', 'nomade'], ['nomade']], lines: [[
  [0, 'Does anyone have a signal here?', 'phone'], [1, 'Two bars if I raise my arm.', 'hail'], [2, 'I have a meeting at three. In the morning.'], [0, 'My client thinks I’m at the office.', 'laugh'], [1, 'You can hear the rooster, can’t you?'], [0, 'I say it’s the printer.', 'laugh']], [
  [1, 'Rule number one: whoever says “just one email” pays for the coffees.'], [2, 'Just one email.', 'phone'], [0, 'Four coffees!', 'laugh'], [1, 'One without sugar, one with, two with regrets.', 'laugh'], [2, 'It was a really short one, that email…']]],
  join: 'Sit down with us! What do you do? No, don’t say it: “it depends on the day”?', bye: ['Right. Back to pretending to work.', 'See you tomorrow, same tree.'] };
export const CREATORS = { cast: [['creator'], ['creator', 'plage']], lines: [[0, 'Let’s do it again. The last one, promise.', 'photo'], [1, 'That’s the eleventh last one.', 'laugh'], [0, 'You’re smiling with your mouth, not your eyes.', 'photo'], [1, 'My eyes are hungry.'], [0, 'There! Keep exactly that face!', 'photo'], [1, 'That is my real face.', 'laugh']],
  way: ['Careful, you’re in the frame!', 'Hop, straight through the picture! …Wait, that wasn’t bad.'], held: ['Oh! At last, someone who holds it straight.', 'Wait… but that’s the good one!'] };
export const DANCERS = { cast: [['plage', 'surfeur'], ['monitor', 'resto'], ['creator', 'hotel']], lines: [[0, 'Louder, that phone!', 'cheer'], [1, 'It’s as loud as it goes. It’s a small box!', 'laugh'], [2, 'Then we dance closer!', 'cheer']], bye: ['Battery’s dead. End of the concert!', 'Suksma! Tomorrow, same pavement.'] };
export const LEAVERS = { cast: [['plage'], ['vacances'], ['hotel', 'resto'], ['surfeur']], lines: [[0, 'Shall we go? Let’s go.'], [1, 'Wait, my flip-flops.'], [0, 'They’re on your feet.', 'laugh'], [2, 'Get home safe! Pelan-pelan!', 'hail'], [0, 'Good night, everybody!', 'hail']] };

/// Somebody who has been in the sun since the morning, and the one who is with them.
export const STRUCK = { cast: [['vacances', 'plage'], ['vacances', 'warga', 'keluarga']], what: 'someone who has had too much sun', lines: [[1, 'Are you all right? You’ve gone the colour of a plate.', 'plead'], [0, 'I only need a minute. Is the road moving, or is that me?'], [1, 'That’s you. Nine o’clock this morning, no hat, no water. I said so.'], [0, 'You did say so. My head is a drum.'], [1, 'Has anybody got some water? Please?', 'hail']],
  more: [[0, 'I’m cold. How can I be cold?'], [1, 'Don’t get up. Do not get up.', 'plead'], [1, 'Excuse me! A bottle of water, or some shade!', 'hail']],
  ask: 'Burning, dry skin, and answers that come a little late. Sunstroke is no joke, not even on holiday.', water: 'Slowly… Oh. That’s the best thing I’ve ever drunk, and I’ve been to Bordeaux.', shade: 'Under the trees. Yes. The ground has stopped, thank you.', call: 'They’re on their way. Stay with us, breathe, look at me.', thanks: 'Thank you. We’d still be standing here arguing about the hat.', alone: 'We’ll manage… I think. Come on, one step, then another.' };
/// Somebody who has swallowed something, and the friend who would like to go to bed. What it was nobody knows, and that is the
/// whole of it: only what one sees of it from outside, what it costs, and what a friend does about it.
export const WIRED = { cast: [['vacances', 'plage', 'creator'], ['surfeur', 'vacances', 'nomade']], what: 'someone with enormous pupils', lines: [[0, 'Can you feel that? The pavement is breathing. It’s BREATHING.', 'cheer'], [1, 'It’s a pavement. Sit down. Please.', 'plead'], [0, 'I love you. I love this wall. Have you ever really looked at a wall?', 'laugh'], [1, 'You’ve been awake since yesterday morning.'], [0, 'My teeth are cold. Is that normal, for teeth?']],
  more: [[1, 'Your hands are shaking.', 'plead'], [0, 'They’re dancing! Everything is dancing!', 'cheer'], [1, 'Drink something. One sip, for me.', 'plead'], [0, 'My heart is so fast. Listen. No, LISTEN.']], fall: [[0, 'I don’t… feel… very…'], [1, 'Hey. Hey! Look at me! Somebody, help!', 'plead']],
  ask: 'Enormous pupils, a clenched jaw, soaked in sweat. The friend looks at you: tired, and frightened.', what_: 'A pill, from a man who knew a man. That’s all anyone ever knows, isn’t it?', water: 'Small sips. There. Now sit with your back against the wall, the one you love so much.', stay: 'You sit on the kerb, all three. They talk about walls, then about their mother, then not at all.', call: 'Good. I should have called an hour ago. I was afraid of the trouble.', thanks: 'Thank you. Really. Nobody else stopped.', bye: ['Come on. Water, then bed. The wall will still be here tomorrow.', 'Goodbye, wall.'] };

/// The one everybody in town has a story about: a visitor who drinks too much, too often, and too loudly. People step aside,
/// tell him so, and see him home; a good word is not wasted on him either. Always clothed, never cruel, never admired.
export const GILA = {
  name: 'Buzz', what: 'the visitor in the beer singlet', job: 'on holiday for too long',
  shouts: ['WOOOOH! Good evening, island!', 'Who’ll race me to the sea?', 'Which street is this? It’s MY street!', 'Nobody’s dancing? NOBODY?', 'I know a song! I know… the beginning!'],
  pesters: [[0, 'Hey! Dance with me! Just one!', 'argue'], [1, 'No, thank you. Go and drink some water.'], [0, 'Come on! Just a tiny one!', 'argue'], [1, 'I said no. Step back.', 'plead']],
  scolds: ['Leave people alone.', 'You again. Go to bed, will you.', 'That’s enough now. Pulang!'],
  sorry: ['…Sorry. Sorry, everyone.', 'All right. All right. I’m sitting down. Where’s the ground?'],
  met: { good: 'Hey… it’s you. You helped me the other night. I remember. I think.', bad: 'Oh no. Not you. You shout louder than I do.', first: 'Hey! You! You’re my best friend! What’s your name?' },
  water: 'Water? …Is that what I used to drink, before? It’s not bad, actually.', home: ['The hotel… it’s that way. Or that way. Thanks, boss.', 'You’re a good one. I’ll pay you back for this. Remind me what for.'],
  told: 'Yeah… I’m a pain, aren’t I? People tell me. Often. Tonight too.',
  fell: ['I’m fine! I’m fine! I meant to do that!', 'Who moved the road?'], after: 'Nothing broken. Except… no, nothing. The scooter’s making a funny noise. So am I.', keys: 'My keys? …Keep them. Keep them until tomorrow. Or until Sunday.', witness: ['He fell over all by himself! Are you all right, sir?', 'Aduh! Him again! Anything broken?'],
};
