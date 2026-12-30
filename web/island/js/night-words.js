// Island Story: what is said at night in the lane (nights.js), and who says it. Everything here is made up. Whoever has had
// one too many is somebody: funny, clumsy, too close, sorry in the morning; from here or from elsewhere, and where they come
// from is never the point. Nobody says a thing about anybody's body, nobody is worn down into a yes, and a no is the end of it,
// for them as for the visitor. `cast`: the kinds of people (looks.js, KIN) a part may be given to. `temper`: soft, a kind no is
// enough; slow, it takes two; stubborn, it takes a clear one, or whoever minds the door.

export const SUITORS = [
  { id: 'lagu', cast: ['nomade', 'vacances'], temper: 'soft', open: 'Hey. Hey, you. I wrote you a song. It has one word in it and I’ve forgotten the word.',
    push: ['It rhymed with “eyes”. What rhymes with “eyes”?', 'Fries. I’ve been singing about fries.'],
    no: 'No? Fair. That’s fair. I’d have said no to that song too.', water: 'Water. Yes. You’re very wise, and there are two of you.', jeer: '…Right. I know I’m drunk. You didn’t have to say it like that.' },
  { id: 'supir', cast: ['supir'], temper: 'slow', open: 'You have the smile of someone who needs a driver. For life. I have four seats.',
    push: ['Five, if nobody minds the spare wheel.', 'For you I’d turn the meter off. I’ve never said that to anybody.'],
    no: 'No to the ride, or no to the driver?', sure: 'To both. All right. That’s clear. Meter back on.', water: 'The driver walks tonight. Yes. The driver walks and drinks water.', jeer: 'I’m off duty. I thought tonight I was allowed to be silly. My mistake.' },
  { id: 'setengah', cast: ['vacances'], temper: 'stubborn', open: 'Dance with me. One song. Half a song! The half with the words.',
    push: ['Say yes and I’ll stop talking. Nobody has ever made me stop talking.', 'My friends are looking. Look as if you’re laughing.', 'You’re still here. That’s nearly a yes!'],
    no: 'One little no? I’ve had bigger ones this week.', firm: 'Oh. That’s a big one. That’s the real one. Sorry. I heard it that time.', water: 'If I drink it, will you dance? No. Understood. I’ll drink it anyway.', jeer: 'Wow. All right. I was only going to ask you to dance.' },
  { id: 'ombak', cast: ['surfeur', 'monitor'], temper: 'slow', open: 'Do you know what you are? You’re a clean set at dawn, and nobody out.',
    push: ['That’s the best thing I can say about anything.', 'I’d paddle for you all night. That came out wrong. I’d paddle beside you. That’s worse.'],
    no: 'So… like a no, or like wait for the next one?', sure: 'Like a no. Got it. I know how to let a wave go by.', water: 'Water’s good. I like water. I’m from the water.', jeer: 'You don’t have to drown me, I’m already going under.' },
  { id: 'sate', cast: ['toko', 'warga'], temper: 'soft', open: 'I told my friends that you looked at me. Did you look at me? Be kind.',
    push: ['You were looking at the satay behind me. I know. It’s good satay.', 'We could look at it together. For a long time.'],
    no: 'No. Good. Clear. I’ll go and tell them I turned you down.', water: 'My mother says that too. Water first, then the feelings.', jeer: 'Ha. Yes. Very funny. They’re laughing too, look. Everybody’s laughing.' },
  { id: 'koper', cast: ['hotel'], temper: 'stubborn', open: 'All day I carry suitcases. Let me carry your evening.',
    push: ['It can’t be heavier than room twelve’s. That one had stones in it. She collects them.', 'People say I’m charming. My mother says it. She was sober.', 'You haven’t said no. You’ve said nothing. Nothing is nearly yes!'],
    no: 'That was a very polite no. I also say yes very politely, and I don’t mean it.', firm: 'No, no, you’re right. No is no, it’s on the wall. I helped to hang it.', water: 'You’re serving me? Nobody ever serves me. I may cry. I’m going to cry.', jeer: 'Tomorrow I’ll carry somebody’s bags and smile. Tonight you could have, too.' },
  { id: 'angkat', cast: ['fit'], temper: 'soft', open: 'I could lift you. I’m not going to. I’m only saying that it’s available.',
    push: ['People usually laugh at that one.', 'I practised it in the mirror. The mirror laughed.'],
    no: 'No lifting. No. I’ll lift myself home, then.', water: 'Hydration. Finally somebody understands me.', jeer: 'It was a joke. I thought it was a joke. It’s all right.' },
  { id: 'foto', cast: ['creator'], temper: 'slow', open: 'You’re in all my photos tonight. Not on purpose. Nearly not on purpose.',
    push: ['I’ll delete them. After we’ve chosen the best one.', 'What if the best one is us?'],
    no: 'No to the photo, or no to me in the photo?', sure: 'To all of it. Deleted. Look: gone, gone, gone. Now I have eleven pictures of the floor.', water: 'Can I film the water? No. I’ll just drink it. Like people did.', jeer: 'I’d post that. If it didn’t hurt, I’d post it.' },
];
/// When one walks on: once or twice they come after, then they understand.
export const FOLLOWS = ['Wait, wait, I walk slowly!', 'You walk very well! Where are we going?', 'I’m not following you. We’re both going there. Where is it?'];
export const LOST = ['…And there goes the love of my evening.', 'All right! Walking away! That’s an answer too!', 'Gone. Well. The noodles never leave me.'];
/// To a clear no.
export const CLEAR = ['No. Yes. I mean: understood. Good night.', 'That’s a no. I know that word. Sorry.', 'Understood. Sorry. It’s the third glass talking. The fourth one is worse.'];
/// After one dance that both of them wanted.
export const DANCED = [[0, 'Best dance of my life! Which hasn’t been long. Thank you.', 'laugh'], [0, 'And now I’m going to sit down before the floor does.', 'hail']];

/// Somebody who will not leave somebody else alone: 0 has had too many, 1 has already said no.
export const BOTHERS = [
  { id: 'mie', cast: [['vacances', 'plage'], ['nomade', 'creator']], temper: 'soft', lines: [
    [0, 'You look sad. I could help with that. I’m very helpful.'], [1, 'I’m not sad. I’m waiting for my noodles.', 'phone'], [0, 'I’ll wait with you! What’s your name? What’s your star sign? Which hotel?'], [1, 'I’d rather wait on my own, thanks.'], [0, 'Nobody would rather that. Move over a little.'], [1, 'I said no. Please.', 'plead']],
    sorry: 'I… yes. You said it. I heard it and I went on. Sorry.' },
  { id: 'tas', cast: [['supir', 'warga', 'toko'], ['hotel', 'resto']], temper: 'stubborn', lines: [
    [0, 'Sing with me! Room two, the sad songs!'], [1, 'I’m going home. I start work at six.'], [0, 'Six! It’s still early! What time is it?'], [1, 'It’s one o’clock.'], [0, 'Then you’re already late. One song. I’ll hold your bag, so you can’t leave.', 'laugh'], [1, 'Give me my bag back, please.', 'argue']],
    sorry: 'The bag. Yes. Here. I thought it was funny. It was only funny for me.' },
  { id: 'lagi', cast: [['creator', 'nomade'], ['fit', 'surfeur']], temper: 'soft', lines: [
    [0, 'We’ve met. We’ve definitely met. In another life!'], [1, 'In this one. Five minutes ago. I said no then too.'], [0, 'Yes, but since then I’ve thought about it.'], [1, 'So have I.'], [0, 'Give me one reason. One good reason.', 'argue'], [1, 'I don’t owe you a reason.', 'argue']],
    sorry: 'No. You don’t. “No” was the reason. Sorry, I’m being that person tonight.' },
  { id: 'gelas', cast: [['vacances', 'surfeur'], ['resto', 'warung']], temper: 'stubborn', lines: [
    [0, 'You smiled at me all night. That means something.'], [1, 'It means I work here.'], [0, 'You put a flower in my glass!'], [1, 'Everybody gets a flower.'], [0, 'So take the apron off and come and dance.', 'cheer'], [1, 'My shift is over and I’m going home. Excuse me. Excuse me!', 'plead']],
    sorry: 'Everybody gets a flower… Oh no. Everybody gets a flower. I’m sorry. Go home. Safely.' },
];
/// The other one, once somebody has stepped in, laughed, or looked at their shoes.
export const RELIEVED = ['Thank you. I’d run out of ways of saying it.', 'Suksma. Really. I was looking for the door and there was a person in it.', 'That was kind. And quick. Thank you.', 'Thank you. It’s silly, how much easier it is with two.'];
export const FRIEND = [[1, 'There you are! Yes! I’ve been waiting for you for ages!', 'hail'], [0, 'Oh. You have people. Good. It’s good to have people.']];
export const LET_DOWN = { laugh: 'I’m glad somebody’s having fun.', away: 'Yes. Look at your shoes. They’re lovely shoes.' };
export const GRUMBLE = ['And who are you, the police of evenings?', 'We were having a conversation! I was having a conversation.'];

/// Bu Puspa, who has minded the lane since it was one cart and a radio. Nobody has ever seen her raise her voice, or a hand.
export const MINDER = {
  id: 'kunang', name: 'Bu Puspa', what: 'the lady who minds the lane', job: 'minding the lane', does: 'Eleven years at this door. I don’t throw people out. I walk them to the noodles. Nobody shouts with noodles in their mouth.', likes: ['village', 'cuisine'],
  hello: ['Selamat malam. The rules are on the wall, the water is free. Have a good evening, all of you.', 'Evening! Songs on the left, games on the right, noodles in the middle. If somebody bothers you, I’m here.', 'Come in, come in. If you see me smiling, everything’s fine. I’m smiling.'],
  good: ['You again! Good. I sleep better on the nights you’re here. The first one is on the house.', 'Ah, the one who steps in. Come, come. Your first game’s paid for.'], bad: ['You can come in. The games can wait until you’ve said sorry.', 'Evening. I remember you. So does the lane. Behave.'],
  parts: ['Come on, champion. That’s enough. Noodles, then water, then your friends.', 'Thank you, that will be all for tonight. This way. Mind the step, there isn’t one.', 'You’ve had your answer. I heard it from the door, and I’m half deaf.'], going: ['Yes, Bu Puspa. Sorry, Bu Puspa. Sorry, everyone.', 'I was only… Yes. I’m going. Sorry. To all of you.'],
  asks: 'Is this one still talking to you? You don’t have to be polite for me.', kind: ['Water before words. You’ve done this before.', 'That’s how it’s done. Suksma.'], saw: ['I saw what you did. That’s how a lane stays open. The next game is on me.', 'I was on my way, and you were already there. Suksma. Your next song’s on me.'],
  cruel: 'They were drunk and you were unkind. Only one of those is gone by morning.', shoes: 'You saw that. And I saw you see it.', insist: 'They’ve said no to you. Now I’m saying it too. Go and get some air.', hands: 'Not in my lane! Hands down, everybody!', engine: 'Engine off in the lane, please! It’s ten metres. Your legs will manage.',
};
