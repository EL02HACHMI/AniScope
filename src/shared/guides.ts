export interface GuidePick {
  title: string;
  href: string;
  reason: string;
}

export interface GuideSection {
  heading: string;
  body: string[];
  picks?: GuidePick[];
}

export interface Guide {
  slug: string;
  title: string;
  description: string;
  intro: string;
  updated: string;
  image: string;
  imageAlt: string;
  sections: GuideSection[];
  related: { label: string; href: string }[];
}

export type GuideDraft = Omit<Guide, "image" | "imageAlt">;

export interface GuideCardMeta {
  name: string;
  subtitle: string;
  genres: string[];
}

export function guideCardBackground(guide: Guide) {
  return `/guides/backgrounds/${guide.slug}.svg`;
}

export function guideCardMeta(guide: Guide): GuideCardMeta {
  const splitAt = guide.title.lastIndexOf(":");
  const source = splitAt > 0 ? guide.title.slice(0, splitAt) : guide.title;
  const subtitle = splitAt > 0 ? guide.title.slice(splitAt + 1).trim() : "";
  const name = source.replace(/^Anime like\s+/i, "").trim() || guide.title;
  const genres = guide.related
    .map((item) => item.label.replace(/\s+anime$/i, "").trim())
    .filter(
      (label) =>
        label.length > 0 &&
        !/^(explore the catalogue|all guides)$/i.test(label),
    )
    .slice(0, 3);
  return { name, subtitle, genres };
}

const search = (title: string) =>
  `/search?q=${encodeURIComponent(title)}`;

const builtInGuides: GuideDraft[] = [
  {
    slug: "anime-like-attack-on-titan",
    title: "Anime like Attack on Titan: 6 shows to watch next",
    description:
      "Looking for anime like Attack on Titan? These six series share its dark military fantasy, moral pressure and large-scale conflict, with notes on what changes.",
    intro:
      "Attack on Titan mixes military strategy, body horror and a cast forced into impossible choices. These picks are not clones: each one shares at least one of those qualities, and the notes explain where it differs.",
    updated: "2026-10-21",
    sections: [
      {
        heading: "If you want another military fantasy",
        body: [
          "Start with the picks that keep the scale and the pressure. The tone can shift from political intrigue to historical drama, so use the notes to choose the version of Attack on Titan you actually want.",
        ],
        picks: [
          {
            title: "Fullmetal Alchemist: Brotherhood",
            href: search("Fullmetal Alchemist: Brotherhood"),
            reason:
              "A state military, a costly taboo and a conspiracy that widens with every arc. It is more hopeful than Attack on Titan, but the moral pressure is similar.",
          },
          {
            title: "Code Geass",
            href: search("Code Geass"),
            reason:
              "Political rebellion, tactical gambits and a protagonist who accepts questionable means. The tone is more theatrical; the strategic tension is the draw.",
          },
          {
            title: "Vinland Saga",
            href: search("Vinland Saga"),
            reason:
              "War, revenge and the cost of violence across a historical campaign. It is slower and more reflective in places, especially after its first arc.",
          },
          {
            title: "86 Eighty-Six",
            href: search("86 Eighty-Six"),
            reason:
              "A militarised society, expendable soldiers and systemic discrimination. It focuses more tightly on warfare and trauma than on mystery.",
          },
          {
            title: "Kabaneri of the Iron Fortress",
            href: search("Kabaneri of the Iron Fortress"),
            reason:
              "A walled society, a monstrous threat and a desperate train journey. Shorter and more action-forward, but close in atmosphere.",
          },
          {
            title: "Claymore",
            href: search("Claymore"),
            reason:
              "A dark fantasy about warriors who are partly monstrous themselves. It is more isolated and gothic than Attack on Titan.",
          },
        ],
      },
      {
        heading: "How to choose",
        body: [
          "For politics and strategy, start with Code Geass. For historical war and character drama, choose Vinland Saga. For a shorter, action-driven watch, try Kabaneri of the Iron Fortress.",
          "If you mainly want the mystery of the world and the slow reveal, rewatch Attack on Titan first; none of these picks reproduces that structure exactly.",
        ],
      },
    ],
    related: [
      { label: "Action anime", href: "/discover?genre=Action" },
      { label: "Fantasy anime", href: "/discover?genre=Fantasy" },
      { label: "Explore the catalogue", href: "/discover" },
    ],
  },
  {
    slug: "anime-like-frieren",
    title: "Anime like Frieren: 6 quiet fantasy journeys",
    description:
      "If you liked Frieren: Beyond Journey's End, try these anime for their calm pacing, melancholy, folklore and character-driven fantasy.",
    intro:
      "Frieren is less about a world-ending threat than about time, memory and the people a long-lived traveller meets along the way. These picks keep the quieter rhythm and the emotional attention.",
    updated: "2026-10-21",
    sections: [
      {
        heading: "If you want another slow fantasy journey",
        body: [
          "These series are useful when you want atmosphere more than escalation. Several are episodic, so expect small stories rather than one continuous war.",
        ],
        picks: [
          {
            title: "Mushishi",
            href: search("Mushishi"),
            reason:
              "Episodic supernatural encounters, a travelling protagonist and a quietly philosophical tone. It is the closest match if atmosphere matters most.",
          },
          {
            title: "Natsume's Book of Friends",
            href: search("Natsume's Book of Friends"),
            reason:
              "Yokai, small human stories and a gentle rhythm. Less epic than Frieren, but the emotional warmth and the travel between encounters are similar.",
          },
          {
            title: "Spice and Wolf",
            href: search("Spice and Wolf"),
            reason:
              "Travel, conversation and a relationship that grows through negotiation. The fantasy is grounded in trade rather than battles.",
          },
          {
            title: "Kino's Journey",
            href: search("Kino's Journey"),
            reason:
              "A traveller moves between strange societies, and each episode works as a self-contained thought experiment.",
          },
          {
            title: "Violet Evergarden",
            href: search("Violet Evergarden"),
            reason:
              "Episodic emotional stories about understanding people, with a protagonist learning to express feeling. It is more sentimental than Frieren.",
          },
          {
            title: "The Ancient Magus' Bride",
            href: search("The Ancient Magus' Bride"),
            reason:
              "A slower magical world with folklore, mentorship and a lonely protagonist. It has more romance and a darker edge.",
          },
        ],
      },
      {
        heading: "How to choose",
        body: [
          "For pure atmosphere, choose Mushishi. For yokai and warmth, Natsume's Book of Friends. For romance and dialogue, Spice and Wolf. For episodic emotional stories, Violet Evergarden.",
        ],
      },
    ],
    related: [
      { label: "Fantasy anime", href: "/discover?genre=Fantasy" },
      { label: "Slice of Life anime", href: "/discover?genre=Slice%20of%20Life" },
      { label: "Explore the catalogue", href: "/discover" },
    ],
  },
  {
    slug: "anime-like-solo-leveling",
    title: "Anime like Solo Leveling: 6 power-fantasy picks",
    description:
      "Waiting for the next Solo Leveling episode? These anime share dungeon crawls, leveling systems and underdog-to-overpowered progression.",
    intro:
      "Solo Leveling works through clear progression: a weak hunter, a dangerous system and a steady climb in power. These picks keep the momentum, though the tone ranges from comedic to dark.",
    updated: "2026-10-21",
    sections: [
      {
        heading: "If you want another leveling story",
        body: [
          "The closest matches use RPG-like rules, parties or dungeon settings. Others focus on the feeling of an underdog becoming overwhelmingly strong.",
        ],
        picks: [
          {
            title: "Jujutsu Kaisen",
            href: search("Jujutsu Kaisen"),
            reason:
              "Fast action, supernatural combat and a power system with clear rules. It has less RPG-style leveling and more curse-driven fights.",
          },
          {
            title: "Demon Slayer",
            href: search("Demon Slayer"),
            reason:
              "A young fighter climbs a dangerous hierarchy through visually elaborate battles. The emotional core is family.",
          },
          {
            title: "The Rising of the Shield Hero",
            href: search("The Rising of the Shield Hero"),
            reason:
              "An underdog is thrown into a hostile world and must rebuild from zero. The RPG systems are more explicit than in Solo Leveling.",
          },
          {
            title: "That Time I Got Reincarnated as a Slime",
            href: search("That Time I Got Reincarnated as a Slime"),
            reason:
              "World-building, recruitment and gradual power growth. It is lighter and more diplomatic than Solo Leveling.",
          },
          {
            title: "Overlord",
            href: search("Overlord"),
            reason:
              "A powerful protagonist, guild management and strategy. The tone is darker and more villainous.",
          },
          {
            title: "Is It Wrong to Try to Pick Up Girls in a Dungeon?",
            href: search("Is It Wrong to Try to Pick Up Girls in a Dungeon?"),
            reason:
              "A dungeon-focused setting with stats, parties and progression. More comedic and adventurer-guild focused.",
          },
        ],
      },
      {
        heading: "How to choose",
        body: [
          "For fight choreography, start with Jujutsu Kaisen. For explicit RPG systems, choose The Rising of the Shield Hero. For world-building, try That Time I Got Reincarnated as a Slime. For a darker protagonist, pick Overlord.",
        ],
      },
    ],
    related: [
      { label: "Action anime", href: "/discover?genre=Action" },
      { label: "Fantasy anime", href: "/discover?genre=Fantasy" },
      { label: "Explore the catalogue", href: "/discover" },
    ],
  },
];

type ExtraGuideInput = {
  slug: string;
  title: string;
  description: string;
  intro: string;
  heading: string;
  body?: string[];
  picks: [string, string][];
  choose: string;
  genres?: string[];
};

const extraGuide = (input: ExtraGuideInput): GuideDraft => ({
  slug: input.slug,
  title: input.title,
  description: input.description,
  intro: input.intro,
  updated: "2026-10-21",
  sections: [
    {
      heading: input.heading,
      body:
        input.body ?? [
          "These picks share the part of the original that matters most. Use the notes to choose the tone, length and setting you want next.",
        ],
      picks: input.picks.map(([title, reason]) => ({
        title,
        href: search(title),
        reason,
      })),
    },
    {
      heading: "How to choose",
      body: [input.choose],
    },
  ],
  related: [
    ...(input.genres ?? ["Action"]).map((genre) => ({
      label: `${genre} anime`,
      href: `/discover?genre=${encodeURIComponent(genre)}`,
    })),
    { label: "All guides", href: "/guides" },
  ],
});

const extraGuides: GuideDraft[] = [
  extraGuide({
    slug: "anime-like-one-piece",
    title: "Anime like One Piece: 5 adventure picks",
    description:
      "Looking for anime like One Piece? These five series share long journeys, found family and a sense of scale, with notes on how they differ.",
    intro:
      "One Piece runs on momentum: a crew, a map, and a new island every arc. These picks keep the adventure and the bond between characters, even when the tone or length changes.",
    heading: "If you want another voyage",
    picks: [
      [
        "Hunter x Hunter",
        "A young hero, a wide world and a power system that keeps opening up. It turns darker than One Piece, but the sense of discovery is just as strong.",
      ],
      [
        "Fullmetal Alchemist: Brotherhood",
        "A journey with a clear destination, a memorable cast and consequences that accumulate. It is shorter and more tightly plotted.",
      ],
      [
        "Black Clover",
        "A loud underdog, a rival and a guild that becomes a family. The magic battles and weekly momentum are closest to One Piece's shonen rhythm.",
      ],
      [
        "Fairy Tail",
        "Guilds, friendship and episodic jobs. It is lighter and more uneven, but the found-family dynamic is the main draw.",
      ],
      [
        "Magi: The Labyrinth of Magic",
        "Exploration, politics and a world that keeps expanding. It has more mythology and less crew comedy.",
      ],
    ],
    choose:
      "For a long adventure with a great power system, start with Hunter x Hunter. For a complete, tightly plotted journey, choose Fullmetal Alchemist: Brotherhood. For pure guild-family energy, try Fairy Tail.",
    genres: ["Adventure", "Action", "Fantasy"],
  }),
  extraGuide({
    slug: "anime-like-naruto",
    title: "Anime like Naruto: 5 ninja and rivalry picks",
    description:
      "These anime share Naruto's training arcs, rivalries and team battles, from hunter exams to hero schools.",
    intro:
      "Naruto is built on rivalry, mentors and a cast that grows together. These picks keep the training and the team dynamic, with different settings and power systems.",
    heading: "If you want another team of underdogs",
    picks: [
      [
        "Hunter x Hunter",
        "A structured exam, a team of friends and a power system that rewards cleverness. It is more strategic and occasionally much darker.",
      ],
      [
        "Black Clover",
        "An underdog with a rival, a squad and a long climb. The loud energy and weekly battles are the closest match.",
      ],
      [
        "My Hero Academia",
        "A school for heroes, clear rankings and a rival who pushes the protagonist. It is more structured and less ninja-focused.",
      ],
      [
        "Jujutsu Kaisen",
        "Team missions, dangerous teachers and fast supernatural combat. It has less training filler and a darker tone.",
      ],
      [
        "Demon Slayer",
        "A young fighter trains, joins a corps and faces ranked enemies. The family motivation is stronger than the rivalry.",
      ],
    ],
    choose:
      "For strategy and a great power system, pick Hunter x Hunter. For sheer underdog energy, choose Black Clover. For a school setting and hero rankings, try My Hero Academia.",
    genres: ["Action", "Adventure", "Fantasy"],
  }),
  extraGuide({
    slug: "anime-like-demon-slayer",
    title: "Anime like Demon Slayer: 5 dark sword-fighting picks",
    description:
      "If you liked Demon Slayer's swords, demons and family-driven revenge, these five anime are the next places to look.",
    intro:
      "Demon Slayer pairs clean sword choreography with a simple emotional engine: protect the people who are left. These picks keep one or both, from historical demon hunts to modern curse battles.",
    heading: "If you want another demon hunt",
    picks: [
      [
        "Jujutsu Kaisen",
        "Modern supernatural combat, a team of young fighters and stylish set pieces. It is more ensemble-driven and less historical.",
      ],
      [
        "Chainsaw Man",
        "Devil hunting, brutal action and a cast with rough edges. The humour is darker and the violence more explicit.",
      ],
      [
        "Dororo",
        "A cursed swordsman, a travelling companion and a historical demon hunt. It is more sombre and episodic.",
      ],
      [
        "Rurouni Kenshin",
        "Sword fights, a wandering hero and a code about killing. The tone is more optimistic and the animation older.",
      ],
      [
        "Sword of the Stranger",
        "A film-length sword story with precise action and a reluctant protector. It is the shortest, most focused pick.",
      ],
    ],
    choose:
      "For modern animation and team fights, start with Jujutsu Kaisen. For historical atmosphere, choose Dororo. For a single, self-contained sword film, watch Sword of the Stranger.",
    genres: ["Action", "Supernatural", "Fantasy"],
  }),
  extraGuide({
    slug: "anime-like-jujutsu-kaisen",
    title: "Anime like Jujutsu Kaisen: 5 supernatural action picks",
    description:
      "These anime share Jujutsu Kaisen's curses, team missions and inventive fights, with notes on tone and pacing.",
    intro:
      "Jujutsu Kaisen works because the rules are clear enough to follow and the fights are inventive enough to surprise. These picks keep the supernatural combat and the ensemble, not necessarily the school setting.",
    heading: "If you want another curse-fighting team",
    picks: [
      [
        "Chainsaw Man",
        "Devil contracts, brutal fights and a protagonist with a simple goal. It is cruder and more unpredictable.",
      ],
      [
        "Demon Slayer",
        "A young corps, ranked enemies and polished action. The power system is more physical and less rule-heavy.",
      ],
      [
        "Bleach",
        "Soul reapers, spiritual powers and a large cast. It is longer and more uneven, but the supernatural scale is similar.",
      ],
      [
        "Yu Yu Hakusho",
        "Spirit detectives, tournaments and a strong team. The animation is older; the fight structure is a clear ancestor.",
      ],
      [
        "Dorohedoro",
        "A strange world, violent magic and a cast that is hard to classify as heroic. It is weirder and more comic.",
      ],
    ],
    choose:
      "For the closest modern energy, choose Chainsaw Man. For a long supernatural series, try Bleach. For a stranger world and a dark sense of humour, pick Dorohedoro.",
    genres: ["Action", "Supernatural", "Fantasy"],
  }),
  extraGuide({
    slug: "anime-like-chainsaw-man",
    title: "Anime like Chainsaw Man: 5 dark action picks",
    description:
      "Looking for Chainsaw Man's devil hunters, black humour and messy characters? These five anime share the edge.",
    intro:
      "Chainsaw Man is a shonen story with a grubby, adult edge: the fights are brutal, the humour is blunt, and nobody is fully heroic. These picks keep that discomfort.",
    heading: "If you want another messy antihero",
    picks: [
      [
        "Jujutsu Kaisen",
        "Supernatural combat, a team of young fighters and a power system with costs. It is cleaner and more structured.",
      ],
      [
        "Dorohedoro",
        "Magic, violence and a cast of freaks. The world is stranger and the comedy is deadpan.",
      ],
      [
        "Devilman Crybaby",
        "Demons, body horror and a bleak escalation. It is shorter, more explicit and much darker.",
      ],
      [
        "Parasyte -the maxim-",
        "A body invasion, a reluctant partnership and questions about humanity. It is more psychological and less comedic.",
      ],
      [
        "Hellsing Ultimate",
        "Vampires, gore and a powerful antihero. It is more theatrical and less grounded.",
      ],
    ],
    choose:
      "For a similar mix of action and black comedy, start with Dorohedoro. For a short, brutal story, choose Devilman Crybaby. For body horror with a philosophical streak, try Parasyte.",
    genres: ["Action", "Horror", "Supernatural"],
  }),
  extraGuide({
    slug: "anime-like-my-hero-academia",
    title: "Anime like My Hero Academia: 5 hero-school picks",
    description:
      "These anime share My Hero Academia's hero schools, rankings and underdog growth, from satire to team battles.",
    intro:
      "My Hero Academia is a school story as much as a superhero story: training, rankings, mentors and a rival who sets the pace. These picks keep that structure.",
    heading: "If you want another hero class",
    picks: [
      [
        "One Punch Man",
        "Hero rankings, public image and absurd power. It is a comedy first and a battle series second.",
      ],
      [
        "Assassination Classroom",
        "A class of misfits, a strange teacher and a clear goal. It is more comedic and less superhero-focused.",
      ],
      [
        "Black Clover",
        "An underdog, a rival and a squad that becomes a family. The magic guild replaces the hero school.",
      ],
      [
        "Mob Psycho 100",
        "A powerful young protagonist, a mentor and a world of espers. It is more introspective and visually experimental.",
      ],
      [
        "Tiger & Bunny",
        "Professional heroes, sponsors and a buddy dynamic. It is more adult and satirical about hero culture.",
      ],
    ],
    choose:
      "For hero satire, start with One Punch Man. For a class ensemble with a strange mentor, choose Assassination Classroom. For professional hero culture, try Tiger & Bunny.",
    genres: ["Action", "Comedy", "Supernatural"],
  }),
  extraGuide({
    slug: "anime-like-death-note",
    title: "Anime like Death Note: 5 psychological thrillers",
    description:
      "If you want another battle of wits like Death Note, these five anime keep the mind games, moral pressure and suspense.",
    intro:
      "Death Note is less about the notebook than about two people trying to out-think each other. These picks keep the cat-and-mouse structure, with different stakes and settings.",
    heading: "If you want another battle of wits",
    picks: [
      [
        "Monster",
        "A doctor, a killer and a slow investigation. It is more realistic and patient, with a wider cast.",
      ],
      [
        "Code Geass",
        "A masked strategist, rebellion and escalating gambits. It is more theatrical and mecha-driven.",
      ],
      [
        "Psycho-Pass",
        "A system that judges people, detectives who enforce it and moral compromises. It is more procedural and dystopian.",
      ],
      [
        "Steins;Gate",
        "A brilliant protagonist, a dangerous discovery and a plot that keeps tightening. The first half is slower and more character-driven.",
      ],
      [
        "The Promised Neverland",
        "Children, a secret and a battle of information. It is shorter and more contained, especially in its first season.",
      ],
    ],
    choose:
      "For a grounded, slow-burn investigation, start with Monster. For strategy and spectacle, choose Code Geass. For a dystopian crime system, try Psycho-Pass.",
    genres: ["Mystery", "Thriller", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-fullmetal-alchemist-brotherhood",
    title:
      "Anime like Fullmetal Alchemist: Brotherhood: 5 complete adventures",
    description:
      "These anime share FMA:B's tight plotting, moral cost and memorable ensemble, from hunter journeys to historical revenge.",
    intro:
      "Brotherhood is a complete story: every detour matters, and the ending pays off the beginning. These picks keep the adventure, the conspiracy or the moral weight.",
    heading: "If you want another complete journey",
    picks: [
      [
        "Hunter x Hunter",
        "A young hero, a wide world and a power system with clear costs. It is longer and less tightly closed, but the adventure is comparable.",
      ],
      [
        "Vinland Saga",
        "Revenge, violence and a slow change of heart. It is more historical and less fantastical.",
      ],
      [
        "Code Geass",
        "Political strategy, rebellion and a protagonist who accepts dirty hands. It is more theatrical and mecha-focused.",
      ],
      [
        "Attack on Titan",
        "A conspiracy, a military world and consequences that keep growing. It is darker and more brutal.",
      ],
      [
        "Moribito: Guardian of the Spirit",
        "A bodyguard, a child and a journey through a well-drawn fantasy world. It is quieter and more episodic.",
      ],
    ],
    choose:
      "For a long adventure with a great power system, pick Hunter x Hunter. For historical weight, choose Vinland Saga. For a complete fantasy journey with a smaller cast, try Moribito.",
    genres: ["Action", "Adventure", "Fantasy"],
  }),
  extraGuide({
    slug: "anime-like-steins-gate",
    title: "Anime like Steins;Gate: 5 time-loop thrillers",
    description:
      "These anime share Steins;Gate's time loops, escalating consequences and character-driven suspense.",
    intro:
      "Steins;Gate starts as a hangout comedy and tightens into a survival puzzle. These picks keep the loop, the mystery or the emotional cost.",
    heading: "If you want another time-loop mystery",
    picks: [
      [
        "Re:Zero - Starting Life in Another World",
        "A protagonist who resets after death, a cast he cannot save easily and a mounting psychological toll. It is more fantasy and more violent.",
      ],
      [
        "Erased",
        "A return to the past, a crime to prevent and a race against time. It is shorter and more grounded.",
      ],
      [
        "Higurashi: When They Cry",
        "A seemingly quiet village, repeating tragedies and a mystery that rewards patience. It is much darker and more horror-focused.",
      ],
      [
        "Summertime Rendering",
        "An island, a time loop and a conspiracy. It is more action-driven and has a larger cast.",
      ],
      [
        "Psycho-Pass",
        "A system, a detective and moral choices under pressure. It has no time loop, but the suspense and ethical tension are similar.",
      ],
    ],
    choose:
      "For the closest emotional loop, start with Re:Zero. For a short, grounded mystery, choose Erased. For horror and slow reveals, try Higurashi.",
    genres: ["Sci-Fi", "Mystery", "Thriller"],
  }),
  extraGuide({
    slug: "anime-like-cowboy-bebop",
    title: "Anime like Cowboy Bebop: 5 stylish space adventures",
    description:
      "These anime share Cowboy Bebop's cool tone, episodic structure and love of music, from space westerns to samurai road stories.",
    intro:
      "Cowboy Bebop is a mood as much as a plot: a crew, a job, a song, and then the past catches up. These picks keep the style and the episodic rhythm.",
    heading: "If you want another stylish crew",
    picks: [
      [
        "Samurai Champloo",
        "A mismatched trio, episodic fights and a strong musical identity. It swaps space for Edo-period Japan.",
      ],
      [
        "Outlaw Star",
        "A crew, a ship and a hunt across space. It is more plot-driven and more classic space opera.",
      ],
      [
        "Space Dandy",
        "Episodic space adventures, comedy and style. It is looser and more absurd.",
      ],
      [
        "Trigun",
        "A pacifist gunslinger, a desert planet and a past that refuses to stay buried. It is more comedic early and more dramatic later.",
      ],
      [
        "Michiko & Hatchin",
        "Two fugitives, a road trip and a strong sense of place. It is more grounded and less science-fiction.",
      ],
    ],
    choose:
      "For the closest blend of style and music, start with Samurai Champloo. For a classic space-crew adventure, choose Outlaw Star. For a looser comedy, try Space Dandy.",
    genres: ["Action", "Sci-Fi", "Adventure"],
  }),
  extraGuide({
    slug: "anime-like-vinland-saga",
    title: "Anime like Vinland Saga: 5 historical revenge stories",
    description:
      "These anime share Vinland Saga's historical settings, revenge plots and questions about violence.",
    intro:
      "Vinland Saga begins as a revenge story and becomes an argument about what revenge costs. These picks keep the historical weight or the slow moral turn.",
    heading: "If you want another story about violence",
    picks: [
      [
        "Berserk",
        "A mercenary band, brutal battles and a protagonist defined by loss. It is darker and more fantastical.",
      ],
      [
        "Kingdom",
        "Ancient warfare, ambition and a long campaign. It is more tactical and less personal.",
      ],
      [
        "Dororo",
        "A cursed warrior, a companion and a journey through a damaged land. It is more episodic and supernatural.",
      ],
      [
        "Golden Kamuy",
        "A historical hunt, a strange ensemble and survival in a harsh landscape. It is more comedic and adventure-focused.",
      ],
      [
        "Claymore",
        "A warrior outside normal society, a code of violence and a slow reveal. It is more gothic fantasy than history.",
      ],
    ],
    choose:
      "For the closest historical war drama, start with Kingdom. For a darker mercenary story, choose Berserk. For a shorter journey with supernatural elements, try Dororo.",
    genres: ["Action", "Drama", "Adventure"],
  }),
  extraGuide({
    slug: "anime-like-spy-x-family",
    title: "Anime like Spy x Family: 5 found-family comedies",
    description:
      "These anime share Spy x Family's fake family, deadpan comedy and warm moments, from psychic kids to assassin parents.",
    intro:
      "Spy x Family works because the premise is absurd and the family feels real. These picks keep the comedy, the found family or the double life.",
    heading: "If you want another improvised family",
    picks: [
      [
        "The Disastrous Life of Saiki K.",
        "A powerful psychic, a cast of weirdos and rapid comedy. It is more gag-focused and has no family premise.",
      ],
      [
        "Kaguya-sama: Love Is War",
        "Two people overthink every interaction, with escalating comic set pieces. It is a romance comedy rather than a spy story.",
      ],
      [
        "Buddy Daddies",
        "Two assassins, a child and an improvised family. It is more action-forward and more sentimental.",
      ],
      [
        "Hinamatsuri",
        "A yakuza member, a strange girl and deadpan domestic comedy. It is looser and more episodic.",
      ],
      [
        "Sakamoto Days",
        "A retired assassin, a family and absurd action comedy. It is more fight-focused and newer.",
      ],
    ],
    choose:
      "For the closest mix of action and found family, start with Buddy Daddies. For pure comedy, choose Saiki K. For romantic overthinking, try Kaguya-sama.",
    genres: ["Comedy", "Action", "Slice of Life"],
  }),
  extraGuide({
    slug: "anime-like-haikyu",
    title: "Anime like Haikyu!!: 5 sports picks",
    description:
      "These anime share Haikyu!!'s team growth, rivals and match-day tension, from basketball to running.",
    intro:
      "Haikyu!! makes every point matter because the team matters. These picks keep the training, the rivals and the slow improvement.",
    heading: "If you want another team to root for",
    picks: [
      [
        "Kuroko's Basketball",
        "A team of misfits, a rival school and exaggerated matches. It is more stylized and less grounded.",
      ],
      [
        "Slam Dunk",
        "A delinquent joins a basketball team, learns the basics and grows. It is older, funnier and more street-level.",
      ],
      [
        "Ace of Diamond",
        "A pitcher, a catcher and a long climb through baseball. It is more patient and technical.",
      ],
      [
        "Run with the Wind",
        "A ragtag university team trains for a relay race. It is more grounded and character-focused.",
      ],
      [
        "Blue Lock",
        "A ruthless competition to become the best striker. It is more individualistic and intense.",
      ],
    ],
    choose:
      "For a classic team sports story, start with Slam Dunk. For exaggerated rivalry, choose Kuroko's Basketball. For grounded character drama, try Run with the Wind.",
    genres: ["Sports", "Comedy", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-your-lie-in-april",
    title: "Anime like Your Lie in April: 5 emotional music dramas",
    description:
      "These anime share Your Lie in April's music, grief and romance, with notes on tone and ending.",
    intro:
      "Your Lie in April uses music to talk about loss and connection. These picks keep the emotional pressure, the artistic pursuit or the romance.",
    heading: "If you want another emotional story",
    picks: [
      [
        "Anohana: The Flower We Saw That Day",
        "A group of friends, a shared loss and a summer ghost. It is more ensemble-focused and equally direct emotionally.",
      ],
      [
        "Clannad: After Story",
        "A long romance that grows into family and grief. It is slower to start and much heavier later.",
      ],
      [
        "A Silent Voice",
        "A film about guilt, disability and reconnecting. It is more grounded and less music-focused.",
      ],
      [
        "I Want to Eat Your Pancreas",
        "A quiet relationship and a known ending. It is a film, so the emotional arc is compressed.",
      ],
      [
        "Nana",
        "Music, friendship and messy adult relationships. It is longer and more grounded in everyday life.",
      ],
    ],
    choose:
      "For a short, direct tearjerker, start with Anohana. For a longer emotional payoff, choose Clannad: After Story. For a film, try A Silent Voice.",
    genres: ["Drama", "Romance", "Music"],
  }),
  extraGuide({
    slug: "anime-like-violet-evergarden",
    title: "Anime like Violet Evergarden: 5 emotional journey picks",
    description:
      "These anime share Violet Evergarden's episodic emotion, beautiful production and stories about understanding people.",
    intro:
      "Violet Evergarden is a journey through other people's feelings, with a protagonist learning how to name her own. These picks keep the episodic warmth or the visual care.",
    heading: "If you want another quiet emotional journey",
    picks: [
      [
        "Frieren: Beyond Journey's End",
        "A long-lived traveller, small encounters and a quiet meditation on memory. It is more fantasy and less episodic.",
      ],
      [
        "A Silent Voice",
        "A film about communication, guilt and forgiveness. It is more grounded and contemporary.",
      ],
      [
        "Anohana: The Flower We Saw That Day",
        "Friends, grief and a final summer together. It is more ensemble-driven and more direct.",
      ],
      [
        "March Comes in Like a Lion",
        "A lonely young man, a found family and slow emotional repair. It is longer and more introspective.",
      ],
      [
        "The Garden of Words",
        "A short, visually precise story about two people who meet in the rain. It is a film and much more ambiguous.",
      ],
    ],
    choose:
      "For another quiet fantasy journey, start with Frieren. For a grounded film about communication, choose A Silent Voice. For a slow character study, try March Comes in Like a Lion.",
    genres: ["Drama", "Fantasy", "Slice of Life"],
  }),
  extraGuide({
    slug: "anime-like-mushishi",
    title: "Anime like Mushishi: 5 quiet supernatural journeys",
    description:
      "These anime share Mushishi's episodic folklore, calm pacing and travelling protagonists.",
    intro:
      "Mushishi is a series of small encounters with forces that are neither good nor evil. These picks keep the atmosphere, the folklore or the traveller.",
    heading: "If you want another quiet encounter",
    picks: [
      [
        "Natsume's Book of Friends",
        "Yokai, small human stories and a gentle rhythm. It is warmer and more character-focused.",
      ],
      [
        "Kino's Journey",
        "A traveller moves between strange societies, each episode a thought experiment. It is more philosophical and less supernatural.",
      ],
      [
        "The Ancient Magus' Bride",
        "A magical world, folklore and a lonely protagonist. It has more romance and a darker edge.",
      ],
      [
        "Girls' Last Tour",
        "Two travellers move through a quiet ruined world. It is more melancholic and post-apocalyptic.",
      ],
      [
        "Hakumei and Mikochi",
        "Small-scale daily life in a detailed fantasy world. It is gentler and has almost no conflict.",
      ],
    ],
    choose:
      "For yokai and warmth, start with Natsume's Book of Friends. For philosophical travel, choose Kino's Journey. For pure calm, try Hakumei and Mikochi.",
    genres: ["Slice of Life", "Supernatural", "Fantasy"],
  }),
  extraGuide({
    slug: "anime-like-code-geass",
    title: "Anime like Code Geass: 5 strategy and rebellion picks",
    description:
      "These anime share Code Geass's masked strategists, political gambits and antiheroes.",
    intro:
      "Code Geass is a thriller about winning battles with plans, then living with what those plans cost. These picks keep the strategy, the rebellion or the antihero.",
    heading: "If you want another strategic rebellion",
    picks: [
      [
        "Death Note",
        "Two strategists, a secret identity and a battle of information. It is more intimate and less military.",
      ],
      [
        "Legend of the Galactic Heroes",
        "A long war, two brilliant commanders and political detail. It is much slower and more sprawling.",
      ],
      [
        "Gundam: Iron-Blooded Orphans",
        "A mercenary group, a rebellion and mecha battles. It is more grounded and more tragic.",
      ],
      [
        "86 Eighty-Six",
        "A militarised society, a hidden war and a strategic command. It is more focused on discrimination and trauma.",
      ],
      [
        "Aldnoah.Zero",
        "A war, a tactical genius and a rival. It is more action-forward and more uneven.",
      ],
    ],
    choose:
      "For a tight battle of wits, start with Death Note. For a long political war epic, choose Legend of the Galactic Heroes. For mecha and a smaller cast, try Iron-Blooded Orphans.",
    genres: ["Action", "Sci-Fi", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-hunter-x-hunter",
    title: "Anime like Hunter x Hunter: 5 adventure picks",
    description:
      "These anime share Hunter x Hunter's adventure, power-system rules and sudden dark turns.",
    intro:
      "Hunter x Hunter keeps changing shape: exam story, tournament, crime thriller, war. These picks keep the sense of discovery and the strategic fights.",
    heading: "If you want another dangerous adventure",
    picks: [
      [
        "Yu Yu Hakusho",
        "Spirit detectives, tournaments and a strong team. It is the same creator's earlier series, with a simpler structure.",
      ],
      [
        "Fullmetal Alchemist: Brotherhood",
        "A journey, a conspiracy and a power system with clear rules. It is more tightly plotted and more consistent in tone.",
      ],
      [
        "One Piece",
        "A long adventure, a crew and a world that keeps expanding. It is more optimistic and much longer.",
      ],
      [
        "Jujutsu Kaisen",
        "Supernatural combat, team missions and inventive rules. It is darker and more modern.",
      ],
      [
        "Made in Abyss",
        "A beautiful, dangerous world and a young cast. It is much darker and more unsettling.",
      ],
    ],
    choose:
      "For a classic adventure with a great cast, start with Yu Yu Hakusho. For a complete story with a tight plot, choose Fullmetal Alchemist: Brotherhood. For a darker exploration story, try Made in Abyss.",
    genres: ["Action", "Adventure", "Fantasy"],
  }),
  extraGuide({
    slug: "anime-like-tokyo-ghoul",
    title: "Anime like Tokyo Ghoul: 5 dark urban horror picks",
    description:
      "These anime share Tokyo Ghoul's urban horror, body horror and identity crisis.",
    intro:
      "Tokyo Ghoul is about a young man caught between two worlds and losing control of his body. These picks keep the horror, the persecution or the identity split.",
    heading: "If you want another identity nightmare",
    picks: [
      [
        "Parasyte -the maxim-",
        "A body invasion, a partnership and a question about what makes someone human. It is more focused and more coherent.",
      ],
      [
        "Ajin: Demi-Human",
        "Immortal beings, persecution and a protagonist who is hard to root for. It is more tactical and colder.",
      ],
      [
        "Devilman Crybaby",
        "Demons, body horror and a bleak escalation. It is shorter, more explicit and more apocalyptic.",
      ],
      [
        "Hellsing Ultimate",
        "Vampires, gore and a powerful antihero. It is more theatrical and less psychological.",
      ],
      [
        "Deadman Wonderland",
        "A prison, strange powers and a fight for survival. It is more exploitation-focused and more uneven.",
      ],
    ],
    choose:
      "For the closest body-horror partnership, start with Parasyte. For a colder, tactical story, choose Ajin. For a short, brutal tragedy, try Devilman Crybaby.",
    genres: ["Horror", "Action", "Supernatural"],
  }),
  extraGuide({
    slug: "anime-like-sword-art-online",
    title: "Anime like Sword Art Online: 5 virtual-world picks",
    description:
      "These anime share SAO's game worlds, trapped players and romance, from strategy to comedy.",
    intro:
      "Sword Art Online turns a game into a survival scenario, then into a romance. These picks keep the virtual world, the rules or the relationship.",
    heading: "If you want another game world",
    picks: [
      [
        "Log Horizon",
        "Players trapped in an MMO, guild politics and world-building. It is more strategic and less romance-focused.",
      ],
      [
        ".hack//Sign",
        "A virtual world, a mysterious player and a slow mystery. It is more atmospheric and older.",
      ],
      [
        "Accel World",
        "A virtual fighting game, a bullied protagonist and a partner. It is more action-focused and set in the same author's universe.",
      ],
      [
        "No Game No Life",
        "Two gamers win a world through rules and cleverness. It is more comedic and stylized.",
      ],
      [
        "Re:Zero - Starting Life in Another World",
        "A fantasy world, a reset mechanic and a romance under pressure. It is darker and more psychological.",
      ],
    ],
    choose:
      "For world-building and strategy, start with Log Horizon. For a classic virtual-world mystery, choose .hack//Sign. For a darker reset story, try Re:Zero.",
    genres: ["Action", "Adventure", "Fantasy"],
  }),
];

const guideData: GuideDraft[] = [...builtInGuides, ...extraGuides];

export const guides: Guide[] = guideData.map((guide) => ({
  ...guide,
  image: `/guides/${guide.slug}.svg`,
  imageAlt: `AniWorth guide illustration for ${guide.title}`,
}));

export function guideBySlug(slug: string) {
  return guides.find((guide) => guide.slug === slug);
}
