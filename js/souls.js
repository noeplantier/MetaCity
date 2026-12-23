// Island Story: who people are. A neighbour or a regular of the town has a trade, a past, people they care about, things
// they like to talk of and a temper; a passer-by gets a lighter one, always the same for the same person. All of them are
// made up. Nothing here moves or speaks: lives.js makes them live, parley.js makes them talk.
//
// temper, 0 to 1: warm (goes towards people), calm (forgives), curious (asks back), busy (has things to do).
// ties: how one stands with someone else and what one says of them. `about`: what one has to say on a subject.

export const SUBJECTS = ['riz', 'cuisine', 'surf', 'mer', 'temple', 'musique', 'marche', 'scooter', 'famille', 'touristes', 'meteo', 'animaux', 'travail', 'village', 'sport', 'soir'];
export const CALLED = { riz: 'la rizière', cuisine: 'la cuisine', surf: 'le surf', mer: 'la mer', temple: 'le temple', musique: 'le gamelan', marche: 'le marché', scooter: 'la route', famille: 'la famille', touristes: 'les visiteurs', meteo: 'le temps', animaux: 'les bêtes du quartier', travail: 'le travail', village: 'le village', sport: 'le sport', soir: 'les soirées' };

const temper = (warm, calm, curious, busy) => ({ warm, calm, curious, busy });

export const SOULS = {
  wayan: {
    job: 'paysan', does: 'Je garde trois parcelles et leur eau. Le matin les canaux, ensuite les mauvaises herbes, et le soir les canards.',
    from: 'Je suis né dans la maison derrière la digue. Je n’ai jamais eu de raison de partir plus loin que Tabanan.', temper: temper(0.6, 0.9, 0.4, 0.6), likes: ['riz', 'meteo', 'animaux'], bores: ['touristes'],
    ties: { ayu: ['cliente', 0.7, 'Ayu m’achète le riz avant qu’il soit sec. Elle dit que c’est de l’amitié. C’est surtout qu’elle est pressée.'], gede: ['ami', 0.8, 'Gede et moi, on s’échange le riz contre le poisson depuis vingt ans. Personne ne compte.'], ketut: ['cousin', 0.6, 'Ketut parle bien du temple. Il oublie juste de réparer sa digue.'] },
    about: { riz: 'Le riz, tu le regardes tous les jours et il ne bouge pas. Puis tu tournes le dos deux jours et il est mûr.', meteo: 'Quand les libellules volent bas, je rentre les outils. Elles se trompent moins que la radio.', animaux: 'Les canards font le travail de trois personnes : ils mangent les escargots et ne demandent pas de pause.', famille: 'Ma fille étudie à Denpasar. Elle m’appelle quand elle a faim.', village: 'Avant, d’ici, on voyait la mer. Maintenant on voit des villas. L’eau, elle, passe toujours au même endroit.' },
  },
  ayu: {
    job: 'gérante du warung', does: 'Je cuisine depuis cinq heures ce matin : le riz, les légumes, le sambal. Après, je sers et j’écoute tout le monde.',
    from: 'Je viens de Pererenan, de l’autre côté de la rivière. J’ai repris le warung de ma mère, avec ses casseroles et ses clients.', temper: temper(0.9, 0.6, 0.8, 0.7), likes: ['cuisine', 'famille', 'village'], bores: ['sport'],
    ties: { nengah: ['tante', 0.9, 'Nengah, c’est ma tante. Elle me garde les meilleurs fruits et me gronde si je ne passe pas.'], putu: ['livreur', 0.6, 'Putu livre mes commandes. Il arrive toujours chaud, comme le riz.'], agus: ['habitué', 0.5, 'Agus boit trois cafés et en paie deux. Il répare mon scooter gratuitement, alors je ne dis rien.'], dewi: ['employée', 0.8, 'Dewi m’aide au service. Elle étudie le soir. Un jour, c’est elle qui me donnera du travail.'] },
    about: { cuisine: 'Le secret, c’est le base genep : curcuma, galanga, ail, piment, et quinze minutes de patience. Personne n’a quinze minutes.', touristes: 'Certains demandent « pas trop épicé » et reviennent le lendemain pour l’épicé. Ceux-là, je les aime bien.', famille: 'Ma mère goûte encore ma soupe tous les dimanches. Elle ne dit jamais qu’elle est bonne. Elle se ressert.', village: 'Ici, une nouvelle met dix minutes pour faire le tour. Sept si elle passe par mon warung.', marche: 'Je fais le marché à cinq heures. À huit heures, il ne reste que les avocats durs.' },
  },
  made: {
    job: 'shaper de planches', does: 'Je ponce, je regarde la courbe, je ponce encore. Une planche, c’est quarante heures et deux regrets.',
    from: 'D’ici, d’Echo Beach. Mon père pêchait là où les gens prennent des cours maintenant.', temper: temper(0.55, 0.7, 0.5, 0.6), likes: ['surf', 'mer', 'sport'], bores: ['marche'],
    ties: { gede: ['ancien voisin', 0.7, 'Gede m’a appris à lire la mer. Moi, je lui ai appris à ne plus crier sur les surfeurs.'], jonas: ['client', 0.4, 'Jonas a cassé deux de mes planches. Il dit que c’est la vague.'], wira: ['ami', 0.8, 'Wira surveille l’eau, moi les planches. À nous deux, on sauve à peu près tout.'] },
    about: { surf: 'À marée descendante, la droite devant les rochers tient bien. Mais si tu débutes, va plus au nord, sur le sable.', mer: 'Elle a changé. Le sable s’en va, il revient ailleurs. On dessine les planches d’après ça.', travail: 'La machine fait une planche en une heure. Elle est parfaite, et elle ne plaît à personne.', touristes: 'Ils veulent une petite planche parce que c’est joli. Je leur en donne une grande et ils me remercient après.' },
  },
  ketut: {
    job: 'guide du temple', does: 'J’accueille, j’explique, je prête les sarongs. Et je balaie, parce que les feuilles ne lisent pas le règlement.',
    from: 'De ce banjar. Mon grand-père sonnait déjà le kulkul de cette tour.', temper: temper(0.8, 0.9, 0.7, 0.3), likes: ['temple', 'musique', 'village'], bores: ['soir'],
    ties: { luh: ['voisine', 0.8, 'Luh mène la procession. Quand elle lève le menton, quarante personnes se taisent.'], nyoman: ['oncle', 0.9, 'Le vieux Nyoman m’a tout appris. Il fait semblant de dormir pour voir si on travaille.'], wayan: ['cousin', 0.6, 'Wayan est mon cousin. Il parle à l’eau plus qu’à moi.'] },
    about: { temple: 'La porte fendue sépare deux mondes : on entre en laissant dehors ce qui pèse. On ne passe pas devant quelqu’un qui prie, et on garde les pieds loin des offrandes.', musique: 'Deux gangsa jouent la même note, un peu décalée. C’est ce frottement qui fait vibrer. Seule, une note est triste.', touristes: 'Je préfère une question maladroite à une photo muette.', famille: 'Quatrième enfant, donc Ketut. S’il y en a un cinquième, on recommence à Wayan. C’est pratique, et ça embrouille tout le monde.' },
  },
  putu: {
    job: 'livreur', does: 'Quarante livraisons par jour quand tout va bien. Du riz, des colis, une fois une chèvre.',
    from: 'De Mengwi. Je fais la route tous les matins, avant que les camions se réveillent.', temper: temper(0.7, 0.4, 0.6, 0.9), likes: ['scooter', 'cuisine', 'soir'], bores: ['temple'],
    ties: { ayu: ['cliente', 0.7, 'Ayu me donne à manger quand je suis en retard. Du coup, je suis souvent en retard.'], agus: ['mécano', 0.7, 'Agus a sauvé mon moteur deux fois. La troisième, il m’a dit de prier.'], eka: ['frère', 0.9, 'Eka, c’est mon petit frère. Il joue du gamelan, moi du klaxon.'] },
    about: { scooter: 'Le raccourci par les rizières ? Deux scooters ne s’y croisent pas. Regarde les roues des autres, pas leur clignotant.', travail: 'On est payé à la course. Quand il pleut, on gagne plus et on tombe plus.', soir: 'Le soir, je livre surtout des gens qui ont oublié de dîner.', village: 'Je connais toutes les portes et presque aucun nom de rue. Personne ne s’en sert.' },
  },
  nengah: {
    job: 'marchande de fruits', does: 'Je choisis, je trie, je vends. Et je dis aux gens quand manger ce qu’ils achètent, parce qu’ils ne savent jamais.',
    from: 'De Baturiti, dans la montagne. Les fruits descendent, et moi je suis descendue avec eux.', temper: temper(0.75, 0.6, 0.6, 0.6), likes: ['marche', 'cuisine', 'famille'], bores: ['surf'],
    ties: { ayu: ['nièce', 0.9, 'Ayu, ma nièce, travaille trop. Dis-lui de s’asseoir. Elle ne m’écoute pas.'], sari: ['concurrente', 0.3, 'Sari vend aussi des mangoustans, avec son panier. Les siens sont petits. Je n’ai rien dit.'], kadek: ['cliente', 0.7, 'Kadek m’achète les fleurs et les fruits des offrandes. Toujours les plus beaux, et elle a raison.'] },
    about: { marche: 'Le prix du matin n’est pas celui de midi. Demande toujours, et souris en demandant.', cuisine: 'Une mangue, on la mange debout, au-dessus de l’évier. Le reste, c’est de la décoration.', meteo: 'Trop de pluie, et les ramboutans éclatent. Pas assez, et ils sont secs. Il faut aimer l’inquiétude pour vendre des fruits.', famille: 'Trois fils, zéro qui aime les légumes.' },
  },
  gede: {
    job: 'pêcheur', does: 'Je sors avant l’aube avec le jukung. L’après-midi, je répare ce que la mer a abîmé : le filet, ou le dos.',
    from: 'De cette plage. Ma maison était là, à la place du bar.', temper: temper(0.5, 0.8, 0.4, 0.5), likes: ['mer', 'meteo', 'animaux'], bores: ['soir'],
    ties: { wayan: ['ami', 0.8, 'Wayan me donne du riz, je lui donne du poisson. On n’a jamais su qui devait quoi à l’autre.'], made: ['ancien voisin', 0.7, 'Made, je l’ai vu nager avant de marcher. Il vend des planches, c’est presque un bateau.'], wira: ['neveu', 0.7, 'Wira court après les baigneurs. Quand il siffle, sors de l’eau sans discuter.'] },
    about: { mer: 'Le courant part au large à côté des rochers. S’il te prend, ne lutte pas : nage le long de la plage, puis reviens.', meteo: 'Vent d’est le matin, je sors. Vent d’ouest, je répare. C’est tout mon calendrier.', surf: 'Ils attendent la vague une heure pour rester dessus dix secondes. Moi, au moins, je rapporte un poisson.', village: 'On a vendu la terre près de l’eau. On aurait dû vendre celle d’à côté.' },
  },
  luh: {
    job: 'meneuse de procession', does: 'Je règle le pas, l’ordre et les gebogan. Et je rappelle aux téléphones de se taire.',
    from: 'De ce banjar, deux rues derrière le temple.', temper: temper(0.6, 0.8, 0.5, 0.6), likes: ['temple', 'musique', 'famille'], bores: ['soir', 'scooter'],
    ties: { ketut: ['voisin', 0.8, 'Ketut explique tout très bien. Il explique même pendant la prière.'], kadek: ['amie', 0.9, 'Kadek tresse les offrandes avec moi depuis l’école. Elle va deux fois plus vite.'], rina: ['élève', 0.7, 'Rina apprend la danse. Elle a les mains, il lui manque le regard.'] },
    about: { temple: 'Un gebogan pèse parfois dix kilos. On ne le montre pas. C’est même toute la question.', musique: 'Quand le gong tombe, on pose le pied. Le reste du temps, on respire.', famille: 'Ma grand-mère menait la procession, ma mère aussi. Ma fille préfère le basket. On verra.', touristes: 'Restez sur le côté et tout le monde sera heureux, vous compris.' },
  },
};

/// The regulars: people of no errand, who live here or stay a while. `outfit` is one of crowd.js, `what` is how one speaks
/// of them before knowing their name, `haunt` where they spend the day, the sunset and the evening.
export const REGULARS = { Canggu: [
  { id: 'sari', name: 'Sari', what: 'la vendeuse au panier', outfit: 'pasar', load: 'basket_mangosteen', haunt: ['pasar', 'pasar', 'pasar'], loves: { round: 3, watch: 1 }, pace: 0.85,
    job: 'vendeuse ambulante', does: 'Je fais le tour du marché avec mon panier. Pas de table, pas de loyer, juste un bon cou.', from: 'De Kerobokan. Je viens à pied, le panier plein ; je rentre à pied, le panier vide.', temper: temper(0.7, 0.6, 0.5, 0.7), likes: ['marche', 'famille'], bores: ['surf'],
    ties: { nengah: ['concurrente', 0.3, 'Nengah a une table et une balance. Moi, j’ai de meilleurs mangoustans.'], ayu: ['cliente', 0.6, 'Ayu m’achète ce qui reste en fin de matinée, sans discuter le prix.'] },
    about: { marche: 'On vend mieux en marchant : les gens pensent que tu vas partir.', famille: 'J’ai deux petites. Elles font leurs devoirs derrière l’étal de Nengah. Oui, on s’aide quand même.', sport: 'Vingt kilos sur la tête, huit kilomètres par jour. La salle de sport, je la laisse aux autres.' } },
  { id: 'clara', name: 'Clara', what: 'la voyageuse', outfit: 'voyageuse', haunt: ['pasar', 'pantai', 'pasar'], loves: { shop: 2, photo: 2, eat: 1.4, chat: 1.3 }, pace: 1,
    job: 'infirmière en congé', does: 'Je me repose, enfin j’essaie. Hier j’ai quand même recousu le genou d’un surfeur.', from: 'De Nantes. J’ai pris six mois après dix ans d’hôpital.', temper: temper(0.8, 0.7, 0.9, 0.2), likes: ['cuisine', 'marche', 'touristes'], bores: ['scooter'],
    ties: { luca: ['ami de voyage', 0.8, 'Luca et moi, on s’est rencontrés dans une file d’attente. On y est restés amis.'], maya: ['prof', 0.6, 'Maya donne le cours du matin. Je suis la seule qui tombe.'] },
    about: { cuisine: 'Le nasi campur d’Ayu, tous les midis. J’ai arrêté de lire la carte.', touristes: 'J’essaie d’apprendre dix mots par jour. J’en oublie neuf, mais les gens rient avec moi, pas de moi.', scooter: 'J’ai travaillé dix ans aux urgences. Alors moi, je marche.', sport: 'Le yoga, c’est très calme tant qu’on ne tombe pas sur la voisine.' } },
  { id: 'luca', name: 'Luca', what: 'le voyageur à la casquette', outfit: 'lin', haunt: ['pasar', 'pantai', 'pasar'], loves: { eat: 1.6, phone: 1.5, drink: 1.5, chat: 1.2 }, pace: 0.95,
    job: 'développeur à distance', does: 'Je travaille quand il fait nuit ici et jour chez mon client. Donc là, je suis censé dormir.', from: 'De Turin. Ma mère croit que je suis à la plage tout le temps. Elle a un peu raison.', temper: temper(0.6, 0.6, 0.6, 0.5), likes: ['soir', 'cuisine', 'travail'], bores: ['sport'],
    ties: { clara: ['amie de voyage', 0.8, 'Clara soigne tout le monde, même ceux qui n’ont rien. Surtout ceux-là.'], agus: ['mécano', 0.5, 'Agus m’a réparé un pneu et il a refusé l’argent. Je lui dois un café à vie.'] },
    about: { travail: 'Le secret, c’est une bonne connexion et un warung patient.', soir: 'Le soir, tout le monde a un projet génial. Le matin, il reste l’addition.', cuisine: 'Ne le dis pas en Italie, mais le mie goreng, c’est très bien.' } },
  { id: 'dewi', name: 'Dewi', what: 'la serveuse', outfit: 'gadis', haunt: ['pasar', 'pasar', 'pasar'], loves: { serve: 4, sweep: 1.2, phone: 1.2, chat: 1 }, pace: 1.15,
    job: 'serveuse et étudiante', does: 'Je sers chez Ayu la journée, et j’étudie le droit le soir. Demande-moi l’addition ou le code civil.', from: 'De Singaraja, au nord. Là-bas, la mer est plate et on dort mieux.', temper: temper(0.75, 0.6, 0.6, 0.8), likes: ['cuisine', 'travail', 'musique'], bores: ['surf'],
    ties: { ayu: ['patronne', 0.8, 'Ayu crie sur les casseroles, jamais sur moi.'], rina: ['colocataire', 0.9, 'Rina et moi, on partage une chambre et une rizière de linge.'], rai: ['ancien prof', 0.7, 'Pak Rai corrige mes dissertations sur les nappes en papier.'] },
    about: { travail: 'Deux métiers, un seul réveil. Il n’est pas content.', cuisine: 'Prends le sambal matah à part. Tu me remercieras.', touristes: 'Ceux qui disent « tolong » et « suksma » ont toujours leur plat en premier. Ce n’est pas une règle. Enfin, si.' } },
  { id: 'agus', name: 'Agus', what: 'le mécano', outfit: 'tukang', haunt: ['pasar', 'pasar', 'pasar'], loves: { drink: 2.2, chat: 1.6, tinker: 2.4, phone: 0.8 }, pace: 0.95,
    job: 'mécano', does: 'Je répare les scooters. Souvent la même vis, sur le même scooter, avec le même client.', from: 'De Java, de Banyuwangi. Un ferry, une valise, et onze ans plus tard je suis encore là.', temper: temper(0.7, 0.7, 0.5, 0.4), likes: ['scooter', 'cuisine', 'soir'], bores: ['surf'],
    ties: { putu: ['client', 0.7, 'Putu ne vidange jamais. Il dit que le moteur connaît la route.'], ayu: ['patronne du café', 0.7, 'Le café d’Ayu tient debout tout seul. Moi aussi, après.'] },
    about: { scooter: 'Vérifie les freins avant la photo. Et si ça sent le brûlé, ce n’est pas l’encens.', travail: 'Un bon mécano écoute. Le moteur dit tout, le client jamais.', famille: 'Ma fille est à Banyuwangi avec sa mère. Je rentre pour Lebaran, les bras pleins.' } },
  { id: 'rai', name: 'Pak Rai', what: 'le monsieur au sarong', outfit: 'bapak', haunt: ['pasar', 'pasar', 'pasar'], loves: { sit: 2.5, drink: 1.5, chat: 2, watch: 1 }, pace: 0.8,
    job: 'instituteur à la retraite', does: 'J’ai appris à lire à la moitié de ce marché. Maintenant je les regarde faire leurs comptes, et je me tais.', from: 'De ce village, de l’école en face du terrain de foot.', temper: temper(0.7, 0.95, 0.8, 0.05), likes: ['village', 'famille', 'temple'], bores: ['scooter'],
    ties: { dewi: ['ancienne élève', 0.9, 'Dewi écrit très bien et trop long. Je lui dis de couper. Elle coupe les virgules.'], nyoman: ['frère', 0.8, 'Nyoman, mon frère, balaie la cour du temple. Il dit que c’est de la philosophie.'], nengah: ['voisine', 0.6, 'Nengah comptait déjà plus vite que moi à dix ans.'] },
    about: { village: 'Canggu, c’était un nom que personne ne trouvait sur la carte. Maintenant, on le trouve trop bien.', famille: 'Nos prénoms disent l’ordre de naissance : Wayan, Made, Nyoman, Ketut. Pour le reste, il faut demander.', touristes: 'Un visiteur qui pose une question vaut une journée d’école.' } },
  { id: 'kadek', name: 'Kadek', what: 'la tresseuse d’offrandes', outfit: 'ibu', haunt: ['pasar', 'pura', 'pasar'], loves: { shop: 2, pray: 1.4, chat: 1.6, watch: 0.8 }, pace: 0.95,
    job: 'tresseuse d’offrandes', does: 'Des canang, trois cents par jour, davantage pour Galungan. Une feuille de coco, quatre couleurs, un peu de riz.', from: 'D’Ubud, mais je me suis mariée ici. L’air sent le sel, on s’y fait.', temper: temper(0.75, 0.8, 0.5, 0.6), likes: ['temple', 'famille', 'marche'], bores: ['soir'],
    ties: { luh: ['amie', 0.9, 'Luh et moi, on tresse ensemble. Elle parle, je tresse.'], nengah: ['fournisseuse', 0.7, 'Nengah me garde les fleurs jaunes. Elle dit que c’est pour les dieux, alors elle ne triche pas sur le poids.'] },
    about: { temple: 'Blanc à l’est, rouge au sud, jaune à l’ouest, bleu ou vert au nord. Une fois posée, l’offrande n’est plus à nous.', famille: 'Mes deux garçons tressent très bien. Ils font semblant que non devant leurs copains.', travail: 'Les doigts savent. Si je réfléchis, je me trompe.' } },
  { id: 'nyoman', name: 'Kakek Nyoman', what: 'le vieux balayeur', outfit: 'kakek', haunt: ['pura', 'pura', 'pura'], loves: { sweep: 3, sit: 1.5, watch: 1.4, chat: 1.2 }, pace: 0.7,
    job: 'gardien de la cour', does: 'Je balaie la cour du temple. Les feuilles retombent. On s’entend bien.', from: 'D’ici. J’ai vu arriver la première moto. On a couru derrière.', temper: temper(0.65, 1, 0.4, 0.2), likes: ['temple', 'village', 'animaux'], bores: ['travail'],
    ties: { ketut: ['neveu', 0.9, 'Ketut m’appelle « tonton » quand il veut le grand balai.'], rai: ['frère', 0.8, 'Rai, mon frère, a lu tous les livres. Moi, j’ai balayé autour.'] },
    about: { temple: 'On balaie de l’intérieur vers l’extérieur. Dans l’autre sens, on fait rentrer les soucis.', village: 'Il y avait un seul téléphone, chez le chef du banjar. On faisait la queue pour ne rien dire d’important.', animaux: 'Le chien du temple dort sur la troisième marche. C’est la plus fraîche. Il a essayé les autres.' } },
  { id: 'rina', name: 'Rina', what: 'la danseuse', outfit: 'gadis', haunt: ['pura', 'pura', 'pasar'], loves: { stretch: 1.6, chat: 2, phone: 1.4, pray: 0.8 }, pace: 1.05,
    job: 'danseuse', does: 'J’apprends le legong depuis mes six ans. Les yeux, les doigts, le cou : tout danse sauf le visage. Enfin, on croit.', from: 'De ce banjar. On répète trois soirs par semaine.', temper: temper(0.8, 0.5, 0.8, 0.4), likes: ['musique', 'soir', 'famille'], bores: ['riz'],
    ties: { eka: ['partenaire de répétition', 0.7, 'Eka joue un peu trop vite quand il est content. Donc toujours.'], dewi: ['colocataire', 0.9, 'Dewi étudie, je répète. Les voisins préfèrent quand elle étudie.'], luh: ['professeure', 0.7, 'Luh me corrige sans parler. C’est pire.'] },
    about: { musique: 'On ne compte pas les temps, on écoute le tambour. Il te dit où tomber.', sport: 'Tiens les genoux pliés dix minutes, les coudes hauts, et souris. Voilà le legong.', soir: 'On sort après la répétition. Pour manger, surtout.' } },
  { id: 'eka', name: 'Eka', what: 'le jeune musicien', outfit: 'pemuda', haunt: ['pura', 'pura', 'pasar'], loves: { phone: 2, chat: 2, watch: 1 }, pace: 1.1,
    job: 'musicien', does: 'Je joue du gangsa au banjar, et je mixe des trucs sur mon téléphone. Mon oncle ne sait pas pour la deuxième partie.', from: 'De Mengwi, comme mon frère Putu. Je dors chez mon oncle, près du temple.', temper: temper(0.7, 0.5, 0.7, 0.3), likes: ['musique', 'soir', 'scooter'], bores: ['travail'],
    ties: { putu: ['frère', 0.9, 'Putu me dépose quand il a une livraison par ici. J’ai déjà voyagé avec des poulets.'], rina: ['amie', 0.8, 'Rina danse mieux que je joue. Ne lui dis pas, elle le sait.'], ketut: ['oncle', 0.6, 'Ketut me prête son udeng. Et il le réclame tout de suite après.'] },
    about: { musique: 'Seul, mon morceau n’a aucun sens : il manque une note sur deux. C’est l’autre joueur qui les a.', soir: 'Le meilleur concert, c’est la répétition du mardi. Gratuit, et avec des beignets.', scooter: 'J’attends d’avoir le permis. Enfin, d’avoir l’argent du permis.' } },
  { id: 'jonas', name: 'Jonas', what: 'le surfeur', outfit: 'peselancar', haunt: ['pantai', 'pantai', 'pasar'], loves: { watch: 2.4, stretch: 1.4, chat: 1.2, rest: 1 }, pace: 1.15,
    job: 'surfeur, menuisier l’hiver', does: 'J’attends la marée. C’est un vrai travail, demande à mon dos.', from: 'De Bergen, en Norvège. Là-bas je surfe avec des gants.', temper: temper(0.65, 0.6, 0.5, 0.2), likes: ['surf', 'mer', 'sport'], bores: ['marche'],
    ties: { made: ['shaper', 0.7, 'Made fait des planches magnifiques. Je les casse, il soupire, il recommence.'], wira: ['sauveteur', 0.6, 'Wira m’a sorti de l’eau une fois. Il ne l’a raconté qu’à tout le monde.'] },
    about: { surf: 'Regarde dix vagues avant d’entrer dans l’eau. Si tu ne sais pas où elles cassent, n’entre pas.', mer: 'Vingt-huit degrés. Chez moi, à cette température, on appelle ça un bain.', touristes: 'On est cinquante sur la même vague et chacun cherche la solitude.' } },
  { id: 'maya', name: 'Maya', what: 'la prof de yoga', outfit: 'yogi', haunt: ['pantai', 'pantai', 'pantai'], loves: { stretch: 3, sit: 1, chat: 1.2, jog: 1.2 }, pace: 1.05,
    job: 'professeure de yoga', does: 'Cours à six heures, cours à dix-sept heures. Entre les deux, j’étire ce que j’ai promis de détendre.', from: 'De Jakarta. J’étais comptable. Je compte toujours, mais des respirations.', temper: temper(0.8, 0.9, 0.6, 0.4), likes: ['sport', 'meteo', 'mer'], bores: ['scooter'],
    ties: { clara: ['élève', 0.7, 'Clara tombe avec beaucoup de grâce. C’est déjà une posture.'], malik: ['ami', 0.8, 'Malik danse sur le sable à l’heure où je demande le silence. On a trouvé un accord : il est en retard.'] },
    about: { sport: 'Respire d’abord. La souplesse, c’est ce qui arrive quand on arrête de se battre.', travail: 'J’ai quitté un bureau avec vue sur un autre bureau.', meteo: 'Le matin, l’air est neuf. À midi, même les chiens suspendent le cours.' } },
  { id: 'malik', name: 'Malik', what: 'le danseur', outfit: 'danseur', haunt: ['pantai', 'pantai', 'pasar'], loves: { jog: 2, stretch: 1.4, chat: 1.8, photo: 0.8 }, pace: 1.1,
    job: 'chorégraphe', does: 'Je prépare un spectacle avec des danseurs d’ici. Pour l’instant, j’apprends surtout à m’asseoir comme eux.', from: 'De Marseille. J’ai le soleil dans les bagages.', temper: temper(0.95, 0.6, 0.8, 0.3), likes: ['musique', 'soir', 'sport'], bores: ['riz'],
    ties: { maya: ['amie', 0.8, 'Maya respire pour deux. Moi, je parle pour quatre.'], rina: ['danseuse du spectacle', 0.6, 'Rina m’a montré un mouvement des yeux. J’ai eu mal pendant trois jours.'] },
    about: { musique: 'Le gamelan te pousse dans le dos. Essaie de rester immobile, pour voir.', soir: 'Je sors tôt, je rentre tôt. Bon, je sors tôt.', sport: 'Je cours avant la chaleur. Après, c’est elle qui me court après.' } },
  { id: 'wira', name: 'Wira', what: 'le sauveteur', outfit: 'pemuda', haunt: ['pantai', 'pantai', 'pantai'], loves: { watch: 3.5, drink: 1, chat: 1, phone: 0.5 }, pace: 1.1,
    job: 'sauveteur', does: 'Je regarde l’eau. Toute la journée. Quand je te parle, je la regarde encore.', from: 'D’ici. Mon oncle Gede m’a jeté à l’eau à trois ans, et je suis resté.', temper: temper(0.6, 0.7, 0.4, 0.7), likes: ['mer', 'sport', 'surf'], bores: ['cuisine'],
    ties: { gede: ['oncle', 0.8, 'Gede connaît le courant mieux que ma carte.'], jonas: ['client régulier', 0.5, 'Jonas, je l’ai sorti une fois. Il dit qu’il testait mon matériel.'], made: ['ami', 0.8, 'Made me prête une planche. Je la rends mouillée, il est content.'] },
    about: { mer: 'Entre les drapeaux, tu nages. Ailleurs, tu m’obliges à courir.', sport: 'Deux kilomètres dans l’eau chaque matin, avant tout le monde.', touristes: 'Le plus dangereux, ce n’est pas la vague, c’est le selfie devant la vague.' } },
  { id: 'murni', name: 'Bu Murni', what: 'la dame du kiosque', outfit: 'ibu', haunt: ['kios', 'kios', 'kios'], loves: { sell: 4, phone: 1, drink: 0.6 }, pace: 0.9,
    job: 'couturière et vendeuse', does: 'Je couds le matin, je vends l’après-midi. Regarde, touche, essaie : un tissu qu’on n’essaie pas, on ne le connaît pas.', from: 'De Klungkung, le pays des tissus. J’ai apporté ma machine et trois rouleaux ; le reste est venu.', temper: temper(0.8, 0.7, 0.6, 0.4), likes: ['marche', 'temple', 'famille'], bores: ['surf'],
    ties: { ketut: ['client', 0.7, 'Ketut me rapporte les sarongs du temple à recoudre. Les visiteurs marchent dessus, puis s’excusent auprès du sarong.'], nengah: ['voisine', 0.8, 'Nengah me garde une mangue, je lui garde un ourlet.'], rina: ['cliente', 0.8, 'Rina, je lui ajuste ses costumes de danse. Elle ne tient pas en place, même debout.'] },
    about: { temple: 'Un kamen se noue de gauche à droite pour un homme, la fente devant. Pour une femme, bien ajusté. Et la ceinture, toujours.', travail: 'Une machine à pédale ne tombe jamais en panne de courant.', famille: 'Ma fille dessine les T-shirts. Je lui ai dit : moins de texte, plus de couleur.', touristes: 'Ils prennent toujours une taille trop petite. Je sors la bonne avant qu’ils aient fini.' } },
  { id: 'tono', name: 'Pak Tono', what: 'l’épicier', outfit: 'kakek', haunt: ['toko', 'toko', 'toko'], loves: { sell: 4, phone: 0.5, drink: 1.2 }, pace: 0.75,
    job: 'épicier', does: 'Je tiens le toko. De l’eau, du café, des chips de banane, et l’heure exacte, gratuite.', from: 'De Malang, à Java. Je venais pour une semaine, en 1994.', temper: temper(0.6, 0.85, 0.6, 0.2), likes: ['cuisine', 'meteo', 'village'], bores: ['sport'],
    ties: { agus: ['ami', 0.8, 'Agus vient du même côté du détroit que moi, ou presque. On parle javanais quand personne n’écoute.'], ayu: ['cliente', 0.8, 'Ayu m’envoie Dewi quand il lui manque du sucre. C’est-à-dire tous les jours.'], rai: ['partenaire d’échecs', 0.7, 'Rai joue lentement. Je vends trois cafés entre deux de ses coups.'] },
    about: { cuisine: 'Le kopi tubruk : on verse, on attend, on ne remue plus. Ceux qui remuent mangent du sable.', meteo: 'Quand les fourmis montent sur l’étagère du haut, rentre ton linge.', village: 'Avant, ici, on voyait la mer depuis la porte. Maintenant je la reconnais au bruit.', travail: 'Le secret du commerce, c’est la monnaie. Aie toujours la monnaie.' } },
  { id: 'gita', name: 'Gita', what: 'l’hôte de la salle', outfit: 'resepsi', haunt: ['sasana', 'sasana', 'sasana'], loves: { sell: 4, phone: 1, drink: 0.8 }, pace: 1,
    job: 'gérante de la salle', does: 'Je tiens l’accueil de Sasana Karang : les pass, les serviettes, et la musique quand Bayu ne regarde pas.', from: 'De Gianyar. J’ai fait les comptes d’un hôtel pendant six ans. Ici, au moins, les gens transpirent pour de vrai.', temper: temper(0.85, 0.7, 0.6, 0.6), likes: ['sport', 'travail', 'musique'], bores: ['riz'],
    ties: { bayu: ['associé', 0.9, 'Bayu s’occupe des dos, moi des factures. On a commencé avec deux haltères et un ventilateur.'], ayu: ['cliente', 0.7, 'Ayu dit que porter ses casseroles suffit. Elle n’a pas tort, regarde ses bras.'], tika: ['habituée', 0.8, 'Tika arrive avant l’ouverture. J’ai fini par lui donner une clé.'] },
    about: { sport: 'Les gens paient un mois et viennent trois fois. Toi, prends la semaine et viens cinq fois.', travail: 'Un toit de tôle, des bambous, le vent : pas de climatisation, pas de facture.', musique: 'Le matin, gamelan. L’après-midi, plus vite. Personne ne s’est plaint, sauf les canards.', touristes: 'Ils demandent si on a le wifi. Je réponds qu’on a une corde à sauter.' } },
  { id: 'bayu', name: 'Bayu', what: 'le coach', outfit: 'pelatih', haunt: ['sasana', 'sasana', 'sasana'], loves: { coach: 3, deadlift: 1.2, curl: 0.7, drink: 0.8, chat: 1 }, pace: 1.05,
    job: 'coach sportif', does: 'J’apprends aux gens à soulever sans se casser. Le plus dur, ce n’est pas la barre, c’est de leur faire en enlever.', from: 'De Tabanan. Mon père portait des sacs de riz. Même mouvement, meilleur résultat.', temper: temper(0.75, 0.85, 0.6, 0.5), likes: ['sport', 'cuisine', 'mer'], bores: ['scooter'],
    ties: { gita: ['associée', 0.9, 'Sans Gita, la salle aurait fermé au premier ventilateur en panne.'], reza: ['élève', 0.6, 'Reza veut tout, tout de suite. Je lui ai donné un carnet. Il écrit gros.'], maya: ['collègue', 0.7, 'Maya assouplit ce que je durcis. On s’envoie nos élèves.'] },
    about: { sport: 'Huit à dix répétitions propres, deux minutes de repos, trois ou quatre séries. Et l’on remet du poids quand c’est facile, pas quand on est vexé.', cuisine: 'Du tempe, des œufs, du poisson, et du riz autour. Le muscle se fait à table et au lit, la salle ne fait que demander.', travail: 'Une séance, c’est du bruit. Le progrès, c’est le jour d’après.', meteo: 'Par cette chaleur, bois avant d’avoir soif. Après, c’est trop tard.' } },
  { id: 'tika', name: 'Tika', what: 'la sportive', outfit: 'atlet', haunt: ['sasana', 'pantai', 'sasana'], loves: { bench: 1.6, pulldown: 2, legs: 1.8, tread: 1.6, crunch: 1.2, stretch: 1, jog: 1.4, drink: 0.7, chat: 0.8 }, pace: 1.15,
    job: 'pompière', does: 'Je suis pompière à Badung. Un tuyau plein pèse soixante kilos, alors je m’entraîne avec soixante-dix.', from: 'De Denpasar. Je viens ici pour le vent, là-bas la salle est au troisième étage.', temper: temper(0.65, 0.7, 0.5, 0.7), likes: ['sport', 'mer', 'travail'], bores: ['soir'],
    ties: { bayu: ['coach', 0.8, 'Bayu m’a appris à respirer sous la barre. Au feu, c’est pareil, sans la barre.'], wira: ['ami', 0.7, 'Wira sauve dans l’eau, moi dans la fumée. On compare nos cheveux.'] },
    about: { sport: 'Les jambes d’abord. Personne ne descend un blessé avec ses biceps.', mer: 'Je nage le dimanche. Wira me siffle, par principe.', travail: 'On attend beaucoup. Puis on n’attend plus du tout.' } },
  { id: 'reza', name: 'Reza', what: 'le débutant motivé', outfit: 'atlit', haunt: ['sasana', 'sasana', 'pantai'], loves: { curl: 2.4, bench: 1.4, tread: 1.4, crunch: 0.9, legs: 0.3, phone: 1.4, sit: 1.2, watch: 1, chat: 1.2, drink: 1 }, pace: 1,
    job: 'monteur vidéo', does: 'Je monte des vidéos assis dix heures par jour. Alors le reste du temps, je paie pour rester debout.', from: 'De Bandung, à Java. Il y fait frais. Ici, l’échauffement est compris.', temper: temper(0.7, 0.5, 0.8, 0.4), likes: ['sport', 'soir', 'cuisine'], bores: ['temple'],
    ties: { bayu: ['coach', 0.7, 'Bayu dit que je travaille trop les bras. Il a raison, mais regarde.'], luca: ['collègue de café', 0.6, 'Luca et moi, on partage la même prise au warung. C’est une vraie amitié.'] },
    about: { sport: 'Troisième semaine. Je n’ai presque plus mal pour rire.', cuisine: 'Trois sate après la séance. Bayu en compte deux.', soir: 'Le soir, plage. Je marche vite, ça compte.' } },
] };

/// Those the town's scene sets down for good (story-data.js, `people`), in the same order.
export const EXTRAS = { Canggu: [
  { name: 'Nyoman', what: 'le pêcheur assis', job: 'pêcheur', does: 'Je répare le balancier. Il a cogné un rocher, ou l’inverse.', likes: ['mer'], ties: { gede: ['patron', 0.7, 'Gede décide quand on sort. La mer aussi, mais elle prévient moins.'] } },
  { name: 'Komang', what: 'l’autre pêcheur', job: 'pêcheur', does: 'Je refais les nœuds du filet. Mille deux cents. J’en suis à trois cents.', likes: ['mer', 'cuisine'], ties: { gede: ['patron', 0.7, 'Gede chante faux, mais les poissons ne sont pas difficiles.'] } },
  { name: 'Wayan Suri', what: 'la cliente en jaune', job: 'cuisinière', does: 'Je discute le prix des ramboutans. On en est au poids des feuilles.', likes: ['marche', 'cuisine'], ties: { nengah: ['marchande', 0.6, 'Nengah a toujours raison sur les fruits. Le prix, c’est autre chose.'] } },
  { name: 'Gede Alit', what: 'l’homme à l’udeng', job: 'menuisier', does: 'J’attends ma femme. Elle a dit cinq minutes. Il y a une heure.', likes: ['famille', 'temple'], ties: {} },
  { name: 'Made Tama', what: 'le paysan au chapeau', job: 'paysan', does: 'Je dégage le canal. Une feuille, et c’est toute la parcelle qui a soif.', likes: ['riz', 'meteo'], ties: { wayan: ['voisin de parcelle', 0.7, 'Wayan ouvre l’eau à l’heure. C’est rare, et c’est précieux.'] } },
] };

// ------------------------------------------------------------------------------------------------ those one only crosses

const TRADES = {
  local: [['maçon', 'Je monte les murs d’une villa, là-bas. Du ciment le matin, de la poussière l’après-midi.', 'travail'], ['couturière', 'Je couds des kebaya. En ce moment, trois mariages et une seule machine.', 'famille'], ['jardinier', 'Je taille des haies. Elles repoussent avant que j’aie rangé la cisaille.', 'riz'],
    ['cuisinier', 'Je suis en cuisine le soir. Le jour, je cherche des citrons verts.', 'cuisine'], ['étudiante', 'J’ai un examen demain, alors évidemment je me promène.', 'musique'], ['chauffeur', 'Je conduis des gens à l’aéroport. Ils arrivent stressés et repartent tristes.', 'scooter'], ['réceptionniste', 'Je tiens l’accueil d’une petite pension. Je connais surtout les mots de passe du wifi.', 'touristes'], ['potière', 'Je tourne des bols. Un sur trois tient debout, c’est une bonne moyenne.', 'marche']],
  visitor: [['photographe', 'Je photographie des portes. Il y en a de très belles ici, et elles ne bougent pas.', 'temple'], ['en vacances', 'Rien, et je le fais très sérieusement.', 'mer'], ['prof de français', 'Je prépare mes cours de septembre. Enfin, je les regarde.', 'touristes'], ['graphiste', 'Je dessine un logo de noix de coco. C’est le onzième.', 'travail'], ['cuisinière', 'Je goûte tout, je note tout, et je reproduirai très mal.', 'cuisine'], ['plongeur', 'J’attends un bateau pour Lembongan. Il attend aussi, apparemment.', 'mer']],
};
const TOWNS_OF = { local: ['de Tabanan', 'de Kerobokan', 'de Mengwi', 'd’Ubud', 'de Gianyar', 'de Singaraja', 'de Lombok', 'de Java'], visitor: ['de Lyon', 'de Lisbonne', 'de Séoul', 'de Melbourne', 'de Berlin', 'de Montréal', 'de Bombay', 'de Bruxelles'] };
const part = (seed, salt) => { let h = Math.imul(seed + 1 ^ salt * 0x9e3779b1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/// Somebody met in passing, always the same for the same seed.
export function passing(seed, local, woman) {
  const side = local ? 'local' : 'visitor', of = (list, salt) => list[Math.floor(part(seed, salt) * list.length)];
  // a trade that is named for a woman goes to one, and the other way round; the rest suits anyone
  const HERS = /ière$|euse$|ante$/, HIS = /eur$|ier$|çon$/, list = TRADES[side].filter(([job]) => (woman ? !HIS.test(job) : !HERS.test(job))), [job, does, like] = of(list, 1);
  return { job, does, from: (local ? 'Je viens ' : 'J’arrive ') + of(TOWNS_OF[side], 2) + '.', likes: [like], bores: [], ties: {}, about: {}, temper: temper(0.2 + 0.75 * part(seed, 3), 0.3 + 0.65 * part(seed, 4), 0.2 + 0.6 * part(seed, 5), 0.2 + 0.7 * part(seed, 6)), passing: true };
}

/// Everything about one person: what is written of them, with what is missing filled in.
export function soulOf(base, seed = 7, local = true, woman = false) {
  const light = passing(seed, local, woman), own = Object.fromEntries(Object.entries(base || {}).filter(([, v]) => v !== undefined));
  return { ...light, ...own, passing: !base, local, woman, name: own.name || null };
}

/// Who knows most about a subject, so that anyone may send you to them.
export const EXPERT = { riz: 'wayan', cuisine: 'ayu', surf: 'made', mer: 'gede', temple: 'ketut', musique: 'eka', marche: 'nengah', scooter: 'agus', famille: 'rai', touristes: 'clara', meteo: 'gede', animaux: 'nyoman', travail: 'dewi', village: 'rai', sport: 'maya', soir: 'luca' };
