// Island Story: what is said in the street's small scenes (moments.js), and who says it. Everything here is made up. The two
// sides of an argument are each right about something, nobody's origin is ever the point, nobody is mocked for how they
// speak, and there is no crime in it. `cast`: the kinds of people (looks.js, KIN) each part may be given to; a line is
// [who, what they say, how they say it (a posture of characters.js, by default to talk)].

export const DISPUTES = [
  { id: 'porte', cast: [['toko', 'warung'], ['vacances', 'warga', 'nomade']], lines: [
    [0, 'Ton scooter bloque ma porte depuis ce matin.'], [1, 'Cinq minutes ! Je prends juste un café.'], [0, 'Tu as dit cinq minutes il y a deux heures.'], [1, 'Personne ne passe ici, de toute façon.'], [0, 'Mes clients, si. Enfin, ils passaient.']],
    peace: [[1, 'Bon… Pardon. Je le bouge tout de suite.', 'plead'], [0, 'Merci. Et le café est pour moi.', 'laugh']], split: [[1, 'Quelle histoire pour un scooter !'], [0, 'C’est ça. Bonne journée !']] },
  { id: 'monnaie', cast: [['resto', 'warung', 'toko'], ['vacances', 'surfeur', 'keluarga']], lines: [
    [0, 'Il manque vingt mille.'], [1, 'J’ai donné un billet de cent !'], [0, 'De cinquante. Il est encore dans ma main, regarde.'], [1, 'Alors il a rétréci.'], [0, 'On recompte ensemble. Doucement.']],
    peace: [[1, 'Ah. L’autre est dans ma poche. C’est moi.', 'plead'], [0, 'Tidak apa-apa. Ça arrive à tout le monde.', 'laugh']], split: [[1, 'Tiens, tes vingt mille. Voilà.'], [0, 'Suksma. Et bon appétit quand même.']] },
  { id: 'musique', cast: [['keluarga', 'warga'], ['nomade', 'creator', 'plage']], lines: [
    [0, 'Ta musique d’hier soir, toute la ruelle la connaît par cœur.'], [1, 'C’était un anniversaire !'], [0, 'Chez moi, on se lève à cinq heures.'], [1, 'On ne savait pas…'], [0, 'On a frappé trois fois. Vous avez cru que c’était la batterie.']],
    peace: [[1, 'À dix heures, on baisse. Promis.', 'plead'], [0, 'Dix heures. Et la prochaine fois, invite-nous.', 'laugh']], split: [[1, 'On verra.'], [0, 'C’est tout vu.']] },
  { id: 'vague', cast: [['surfeur', 'monitor'], ['surfeur', 'fit']], lines: [
    [0, 'La vague était à moi.'], [1, 'Tu étais derrière !'], [0, 'J’étais au pic, demande à n’importe qui.'], [1, 'Au pic de quoi ? Tu ramais encore.'], [0, 'Tu m’es parti devant. J’ai bu la moitié de la mer.']],
    peace: [[1, 'OK. La prochaine est pour toi.', 'plead'], [0, 'Et la noix de coco aussi.', 'laugh']], split: [[1, 'Apprends à ramer.'], [0, 'Apprends à regarder.']] },
  { id: 'chemin', cast: [['vacances'], ['vacances']], lines: [
    [0, 'Le temple, c’était à gauche.'], [1, 'Le téléphone disait à droite.'], [0, 'Le téléphone nous a mis dans une rizière.'], [1, 'Une très belle rizière.'], [0, 'J’ai de la boue jusqu’aux genoux !']],
    peace: [[1, 'D’accord. À gauche, alors.', 'plead'], [0, '…Elle était belle, c’est vrai.', 'laugh']], split: [[1, 'Vas-y à gauche. Moi, je vais manger.'], [0, 'Très bien. À gauche. Tout seul, à gauche.']] },
  { id: 'course', cast: [['supir'], ['vacances', 'nomade', 'plage']], lines: [
    [0, 'On avait dit trente mille.'], [1, 'On avait dit vingt-cinq.'], [0, 'Vingt-cinq jusqu’au carrefour. Après, il y avait la côte.'], [1, 'La côte n’était pas dans le contrat !'], [0, 'Elle n’était pas non plus dans mon réservoir.']],
    peace: [[1, 'Trente. Et merci pour la côte.', 'plead'], [0, 'Suksma ! La descente est gratuite.', 'laugh']], split: [[1, 'Vingt-sept, et on n’en parle plus.'], [0, 'On n’en parle plus. Mais on n’oublie pas.']] },
];
/// When it goes too far: what is said on the way there, and once somebody has parted the two.
export const HARD = { lines: [[1, 'Recule un peu, tu veux ?', 'argue'], [0, 'Ne me touche pas.', 'argue'], [1, 'Sinon quoi ?', 'argue']], stop: ['Stop ! Ça suffit, tous les deux !', 'Hé ! Cukup ! On se calme !', 'Oh, oh, oh ! Chacun de son côté !'], after: [[0, 'Il m’a poussé !', 'sore'], [2, 'Et maintenant c’est fini. Allez. Chacun chez soi.', 'plead'], [1, '…C’est bon. J’y vais.', 'sore']] };

/// Several people with something to be glad about.
export const PARTIES = [
  { id: 'toit', cast: [['warga'], ['keluarga'], ['warga'], ['toko']], lines: [[0, 'Le toit tient ! La maison est finie !', 'cheer'], [1, 'Trois ans ! Trois ans, et il pleut dehors, plus dedans !'], [2, 'Un discours !'], [0, 'Pas de discours. On danse.', 'laugh']], thanks: 'Suksma ! Viens voir le toit, un jour de pluie.' },
  { id: 'diplome', cast: [['hotel'], ['keluarga'], ['resto'], ['tetua']], lines: [[1, 'Elle l’a eu ! Le diplôme !', 'cheer'], [0, 'Papa, toute la rue t’entend.'], [1, 'C’est fait pour !'], [2, 'Selamat ! Selamat !', 'cheer'], [3, 'Je l’avais dit. En l’an deux mille, je l’avais dit.', 'laugh']], thanks: 'Merci ! Je tremble encore un peu.' },
  { id: 'debout', cast: [['vacances'], ['monitor'], ['surfeur'], ['fit']], lines: [[0, 'Debout ! J’étais debout ! Quatre secondes !', 'cheer'], [1, 'Trois. Mais belles.', 'laugh'], [2, 'La première, on ne l’oublie pas.'], [0, 'Je veux la raconter à tout le monde !', 'cheer']], thanks: 'Quatre secondes ! Tu te rends compte ?' },
  { id: 'match', cast: [['bugar'], ['supir'], ['warga'], ['bugar']], lines: [[0, 'On n’a pas perdu ! Pour la première fois !', 'cheer'], [1, 'Zéro à zéro. Une légende.', 'laugh'], [2, 'Le gardien ! Portez le gardien !'], [3, 'Non, non, posez-moi !', 'laugh']], thanks: 'Merci ! On joue dimanche. On a besoin de bruit.' },
];

export const REUNIONS = [
  [[0, 'Non… C’est toi ?', 'hail'], [1, 'Trois ans ! Tu n’as pas changé.', 'hail'], [0, 'Toi, si. Tu souris, maintenant.', 'laugh'], [1, 'Viens, on mange un morceau et tu me racontes tout.']],
  [[0, 'Hé ! Je te cherchais partout !', 'hail'], [1, 'J’étais à la plage. Comme j’avais dit.'], [0, 'Il y a onze kilomètres de plage.', 'laugh'], [1, 'Et tu as commencé par le mauvais bout, je parie.', 'laugh']],
  [[0, 'Apa kabar ? Et la famille ?', 'hail'], [1, 'Baik, baik ! La petite marche. Vers tout ce qui casse.', 'laugh'], [0, 'La mienne parle. Contre tout ce que je dis.', 'laugh'], [1, 'Passe à la maison dimanche. On les laissera négocier entre elles.']],
];
export const NOMADS = { cast: [['nomade'], ['nomade'], ['creator', 'nomade'], ['nomade']], lines: [[
  [0, 'Quelqu’un capte, ici ?', 'phone'], [1, 'Deux barres si je lève le bras.', 'hail'], [2, 'J’ai une réunion à trois heures. Du matin.'], [0, 'Mon client croit que je suis au bureau.', 'laugh'], [1, 'On entend le coq, non ?'], [0, 'Je dis que c’est l’imprimante.', 'laugh']], [
  [1, 'Règle numéro un : qui dit « juste un mail » paie les cafés.'], [2, 'Juste un mail.', 'phone'], [0, 'Quatre cafés !', 'laugh'], [1, 'Un sans sucre, un avec, deux avec des regrets.', 'laugh'], [2, 'Il était vraiment court, ce mail…']]],
  join: 'Pose-toi avec nous ! Tu fais quoi, toi ? Non, ne dis rien : « ça dépend des jours » ?', bye: ['Bon. Je retourne faire semblant de travailler.', 'À demain, même arbre.'] };
export const CREATORS = { cast: [['creator'], ['creator', 'plage']], lines: [[0, 'On la refait. La dernière, promis.', 'photo'], [1, 'C’est la onzième dernière.', 'laugh'], [0, 'Tu souris avec la bouche, pas avec les yeux.', 'photo'], [1, 'Mes yeux ont faim.'], [0, 'Voilà ! Garde exactement cette tête !', 'photo'], [1, 'C’est ma vraie tête, là.', 'laugh']],
  way: ['Attention, tu es dans le champ !', 'Hop, tu passes dans l’image ! …Attends, c’était pas mal.'], held: ['Oh ! Enfin quelqu’un qui cadre droit.', 'Attends… mais c’est la bonne, celle-là !'] };
export const DANCERS = { cast: [['plage', 'surfeur'], ['monitor', 'resto'], ['creator', 'hotel']], lines: [[0, 'Plus fort, le téléphone !', 'cheer'], [1, 'Il est à fond. C’est une petite boîte !', 'laugh'], [2, 'Alors on danse plus près !', 'cheer']], bye: ['Batterie vide. Fin du concert !', 'Suksma ! À demain, même trottoir.'] };
export const LEAVERS = { cast: [['plage'], ['vacances'], ['hotel', 'resto'], ['surfeur']], lines: [[0, 'On y va ? On y va.'], [1, 'Attends, mes tongs.'], [0, 'Tu les as aux pieds.', 'laugh'], [2, 'Rentrez doucement ! Pelan-pelan !', 'hail'], [0, 'Bonne nuit, tout le monde !', 'hail']] };

/// The one everybody in town has a story about: a visitor who drinks too much, too often, and too loudly. People step aside,
/// tell him so, and see him home; a good word is not wasted on him either. Always clothed, never cruel, never admired.
export const GILA = {
  name: 'Buzz', what: 'le visiteur au débardeur de bière', job: 'en vacances depuis trop longtemps',
  shouts: ['WOUUUH ! Bonsoir, l’île !', 'Qui fait la course jusqu’à la mer ?', 'C’est quelle rue, ici ? C’est MA rue !', 'Personne ne danse ? PERSONNE ?', 'Je connais une chanson ! Je connais… le début !'],
  pesters: [[0, 'Hé ! Danse avec moi ! Rien qu’une !', 'argue'], [1, 'Non merci. Va boire de l’eau.'], [0, 'Allez ! Une toute petite !', 'argue'], [1, 'J’ai dit non. Recule.', 'plead']],
  scolds: ['Laisse les gens tranquilles.', 'Encore lui. Va te coucher, va.', 'Ça suffit, maintenant. Pulang !'],
  sorry: ['…Pardon. Pardon, tout le monde.', 'D’accord. D’accord. Je m’assieds. Où est le sol ?'],
  met: { good: 'Hé… c’est toi. Toi, tu m’as aidé, l’autre soir. Je m’en souviens. Je crois.', bad: 'Ah non. Pas toi. Toi, tu cries plus fort que moi.', first: 'Hé ! Toi ! T’es mon meilleur ami ! Comment tu t’appelles ?' },
  water: 'De l’eau ? …C’est ça que je buvais, avant ? C’est pas mal, en fait.', home: ['L’hôtel… c’est par là. Ou par là. Merci, chef.', 'T’es quelqu’un de bien. Je te revaudrai ça. Rappelle-moi pourquoi.'],
  told: 'Ouais… Je suis lourd, hein ? On me le dit. Souvent. Ce soir aussi.',
  fell: ['Ça va ! Ça va ! C’était voulu !', 'Qui a bougé la route ?'], after: 'Rien de cassé. Sauf… non, rien. Le scooter fait un drôle de bruit. Moi aussi.', keys: 'Mes clés ? …Garde-les. Garde-les jusqu’à demain. Ou jusqu’à dimanche.', witness: ['Il est tombé tout seul ! Ça va, monsieur ?', 'Aduh ! Encore lui ! Rien de cassé ?'],
};
