import { editorialGuides } from "./editorial-guides.js";

export interface GuidePick {
  title: string;
  href: string;
  reason: string;
  rank?: number;
  meta?: string;
  audience?: string;
}

export interface GuideSection {
  heading: string;
  body: string[];
  bullets?: string[];
  picks?: GuidePick[];
}

export interface GuideJumpLink {
  label: string;
  href: string;
}

export interface GuideSource {
  label: string;
  url: string;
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
  genres?: string[];
  cardName?: string;
  cardSubtitle?: string;
  cardArtTitle?: string;
  jumpLinks?: GuideJumpLink[];
  sources?: GuideSource[];
}

export type GuideDraft = Omit<Guide, "image" | "imageAlt">;

export interface GuideCardMeta {
  name: string;
  subtitle: string;
  genres: string[];
  artTitle: string;
}

export function guideCardBackground(guide: Guide) {
  return `/guides/backgrounds/${guide.slug}.svg`;
}

export function guideCardMeta(guide: Guide): GuideCardMeta {
  const splitAt = guide.title.lastIndexOf(":");
  const source = splitAt > 0 ? guide.title.slice(0, splitAt) : guide.title;
  const subtitle = splitAt > 0 ? guide.title.slice(splitAt + 1).trim() : "";
  const name = guide.cardName ?? (source.replace(/^Anime like\s+/i, "").trim() || guide.title);
  const cardSubtitle = guide.cardSubtitle ?? subtitle;
  const genres = guide.genres?.length
    ? guide.genres.slice(0, 3)
    : guide.related
        .map((item) => item.label.replace(/\s+anime$/i, "").trim())
        .filter(
          (label) =>
            label.length > 0 &&
            !/^(explore the catalogue|all guides)$/i.test(label),
        )
        .slice(0, 3);
  return {
    name,
    subtitle: cardSubtitle,
    genres,
    artTitle: guide.cardArtTitle ?? name,
  };
}

export function guideCardKicker(guide: Guide) {
  return /^Anime like\b/i.test(guide.title) ? "IF YOU LOVED" : "ANIWORTH GUIDE";
}

export function guideSectionID(index: number) {
  return `guide-section-${index + 1}`;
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
  updated?: string;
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
  updated: input.updated ?? "2026-10-21",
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

const newGuides: GuideDraft[] = [
  extraGuide({
    slug: "anime-like-berserk",
    title: "Anime like Berserk: 5 dark fantasy journeys",
    description:
      "These five anime follow Berserk's mercenary bonds, monstrous threats and costly revenge, with notes on violence and adaptation limits.",
    intro:
      "Berserk makes companionship fragile in a world where ambition can be as dangerous as any demon. These picks connect to its wounded warriors, military tragedy or hostile fantasy landscape rather than promising another Guts.",
    updated: "2026-10-22",
    heading: "If you want warriors with something to lose",
    body: [
      "Decide whether you want the human conflicts of the Golden Age or the monster-haunted journey beyond it. These series contain graphic violence; several also depict abuse or sexual violence.",
    ],
    picks: [
      [
        "Claymore",
        "Half-monster swordswomen risk losing their humanity whenever they draw on their strength. The travelling partnership and bleak monster hunts are close matches, though the anime's ending diverges from its manga.",
      ],
      [
        "Vinland Saga",
        "A boy grows up among mercenaries and discovers that revenge cannot supply a life worth living. Choose it for the human cost of warfare and changing loyalties, not supernatural horror.",
      ],
      [
        "Dororo",
        "A warrior reclaims body parts stolen by demons while a young companion keeps him connected to ordinary people. Its episodic journey asks whether personal restoration justifies suffering elsewhere.",
      ],
      [
        "Devilman Crybaby",
        "A compassionate young man gains demonic power as fear tears human society apart. It compresses bodily transformation, betrayal and apocalyptic tragedy into a much shorter, sexually explicit story.",
      ],
      [
        "Gungrave",
        "Two friends climb a criminal organisation before loyalty and ambition pull them apart. Its science-fiction framing is far from medieval fantasy, but the central friendship makes it a strong Golden Age companion.",
      ],
    ],
    choose:
      "Start with Claymore for swords and monsters, or Vinland Saga for mercenary life and reflection on violence. Gungrave is the friendship-and-betrayal choice. Pick Dororo for a travelling duo; reserve Devilman Crybaby for a brief, exceptionally bleak watch.",
    genres: ["Action", "Fantasy", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-monster",
    title: "Anime like Monster: 5 patient psychological thrillers",
    description:
      "Find five anime that share Monster's investigations, moral responsibility and disturbing portraits of people, from grounded crime to dystopian policing.",
    intro:
      "Monster builds dread by listening to witnesses, following consequences and asking what one person owes another. These recommendations favour sustained investigation and ethical unease over simply offering another brilliant villain.",
    updated: "2026-10-22",
    heading: "If you want an investigation with moral weight",
    picks: [
      [
        "Pluto",
        "A detective investigates the destruction of advanced robots while memories of war complicate every suspect. Adapted from another Naoki Urasawa manga, it shares Monster's compassion for minor characters but uses a science-fiction setting.",
      ],
      [
        "Master Keaton",
        "An insurance investigator draws on archaeology and military experience to untangle human problems across Europe. Another Urasawa connection, it offers smaller, often warmer cases rather than one relentless pursuit.",
      ],
      [
        "Psycho-Pass",
        "A new inspector confronts crimes that expose flaws in a system claiming to measure human danger. Its police procedures and arguments about responsibility are the draw; the technology and action are much more prominent.",
      ],
      [
        "Paranoia Agent",
        "Detectives pursue a mysterious attacker while each episode explores another person's anxieties. It shares the interest in ordinary lives under pressure, but replaces Monster's realism with surreal social horror.",
      ],
      [
        "Erased",
        "A man returns to his childhood and tries to prevent a series of disappearances. The focus on vulnerable children and adult responsibility fits, though a supernatural premise drives a shorter, more direct mystery.",
      ],
    ],
    choose:
      "Choose Pluto for the closest combination of investigation and empathy. Master Keaton suits episodic viewing without constant dread. Pick Psycho-Pass for institutional ethics, Paranoia Agent for unsettling ambiguity, or Erased for a compact rescue mystery.",
    genres: ["Mystery", "Thriller", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-evangelion",
    title: "Anime like Evangelion: 5 psychological sci-fi picks",
    description:
      "These five anime connect to Neon Genesis Evangelion's isolated pilots, unstable identities and apocalyptic imagery, not just its giant robots.",
    intro:
      "Evangelion turns a defence-of-humanity premise inward: the pilot's need for connection becomes as important as the next enemy. These picks separate that psychological intensity from the mecha spectacle so you can choose which part to revisit.",
    updated: "2026-10-22",
    heading: "If you want science fiction that turns inward",
    picks: [
      [
        "RahXephon",
        "A young pilot enters a conflict where music, memory and personal relationships shape the mystery. It is the closest structural match, with a stronger romantic through-line and a different mythology.",
      ],
      [
        "Serial Experiments Lain",
        "A withdrawn girl finds the boundary between her identity and a communications network dissolving. There are no robot battles; fragmented storytelling and technological alienation provide the connection.",
      ],
      [
        "Revolutionary Girl Utena",
        "Ritual duels conceal a story about adolescence, coercion and the roles people are taught to perform. Its repeated imagery rewards interpretation, but the setting is a surreal academy rather than a military base.",
      ],
      [
        "Bokurano",
        "Children discover that piloting a giant robot carries a devastating personal cost. It interrogates the adults and institutions around its pilots, with a more ensemble-based structure and sustained bleakness.",
      ],
      [
        "SSSS.Gridman",
        "Teenagers confront giant monsters in a town whose everyday reality feels subtly wrong. Its emotional mystery and tokusatsu spectacle are more accessible, and its concern for isolated people is ultimately gentler.",
      ],
    ],
    choose:
      "For another pilot-and-apocalypse mystery, start with RahXephon. Choose Lain for identity and abstraction, or Utena for symbolic adolescent drama. Bokurano is the harshest option; SSSS.Gridman offers a more hopeful route through loneliness and spectacle.",
    genres: ["Sci-Fi", "Drama", "Mystery"],
  }),
  extraGuide({
    slug: "anime-like-bleach",
    title: "Anime like Bleach: 5 spirit-fighting ensembles",
    description:
      "Follow Bleach with five anime built around spirit worlds, distinctive fighters and dangerous organisations, from classic detectives to modern exorcists.",
    intro:
      "Bleach pairs a teenager's protective instincts with an expanding afterlife bureaucracy and a cast defined by memorable weapons. These picks preserve the supernatural teams or clashes of duty, while varying the length and comic energy.",
    updated: "2026-10-22",
    heading: "If you want another supernatural fighting team",
    picks: [
      [
        "Yu Yu Hakusho",
        "A delinquent becomes a spirit detective and builds a small team through cases and tournaments. It is a natural match for early Bleach's collision of school life, afterlife rules and rough-edged loyalty.",
      ],
      [
        "Jujutsu Kaisen",
        "Students and working sorcerers fight curses through abilities with conditions and trade-offs. It keeps the dangerous mentors and organisational tensions, with a more compressed and frequently harsher rhythm.",
      ],
      [
        "Noragami",
        "A minor god takes odd jobs while weapon-spirits struggle with their own histories. The bonds between a fighter and a sentient weapon are central, but the scale is smaller and the comedy more domestic.",
      ],
      [
        "Soul Eater",
        "Weapon-wielding students train alongside partners who can become those weapons. Its gothic school setting and coordinated battles suit fans of distinctive combat identities, with a much more cartoonish visual style.",
      ],
      [
        "Blue Exorcist",
        "A boy with demonic heritage trains inside an exorcist institution that has reasons to fear him. It shares the hidden lineage and divided loyalties, while leaning harder on school life and sibling conflict.",
      ],
    ],
    choose:
      "Yu Yu Hakusho is the classic spirit-world team pick. Choose Jujutsu Kaisen for tactical danger, Noragami for weapon bonds and humour, or Soul Eater for a stylised ensemble. Blue Exorcist fits if secret heritage and institutional distrust matter most.",
    genres: ["Action", "Supernatural", "Adventure"],
  }),
  extraGuide({
    slug: "anime-like-dragon-ball",
    title: "Anime like Dragon Ball: 5 training and adventure picks",
    description:
      "These five anime follow Dragon Ball's martial-arts training, escalating rivals and playful adventures, with options beyond endless power escalation.",
    intro:
      "Dragon Ball can mean a mischievous journey with young Goku or enormous battles built on years of rivalry. These recommendations cover both sides rather than assuming that stronger transformations are the only appeal.",
    updated: "2026-10-22",
    heading: "If you want the next rival or the next journey",
    picks: [
      [
        "Yu Yu Hakusho",
        "A compact core team grows through spirit-world conflicts and a major tournament. Training and rival respect matter as much as new techniques, with a more streetwise attitude than Goku's early adventures.",
      ],
      [
        "Hunter x Hunter",
        "A curious young traveller finds friends, tests and opponents in a world much bigger than he imagined. It echoes early Dragon Ball's discovery before developing more restrictive powers and darker consequences.",
      ],
      [
        "Toriko",
        "Superhuman hunters travel through hazardous ecosystems in search of extraordinary ingredients. The oversized appetites, physical comedy and bizarre creatures fit Dragon Ball's playful side, though the anime does not adapt the entire manga.",
      ],
      [
        "Naruto",
        "A stubborn outsider turns training, mentors and rivalry into a path towards recognition. It offers a long investment in techniques and rematches, but political conflict and childhood wounds carry more of the drama.",
      ],
      [
        "The God of High School",
        "A martial-arts tournament brings together fighters with sharply different styles before supernatural stakes take over. Choose it for energetic choreography in a short run; the compressed plotting leaves less room for gradual growth.",
      ],
    ],
    choose:
      "For tournament bonds, choose Yu Yu Hakusho. For early-series exploration, try Hunter x Hunter or the more food-obsessed Toriko. Naruto is the longer training-and-rivalry commitment; The God of High School is a brief action showcase rather than a complete saga.",
    genres: ["Action", "Adventure", "Comedy"],
  }),
  extraGuide({
    slug: "anime-like-one-punch-man",
    title: "Anime like One Punch Man: 5 overpowered comedy picks",
    description:
      "These anime share One Punch Man's absurd strength, deflated expectations and hero satire, with notes on how much action or character growth to expect.",
    intro:
      "Saitama's problem is not winning a fight; it is finding meaning when winning is automatic. These picks use overwhelming power to create comedy, expose status games or ask what strength cannot solve.",
    updated: "2026-10-22",
    heading: "If winning is the setup rather than the payoff",
    picks: [
      [
        "Mob Psycho 100",
        "Another adaptation of ONE's work makes an immensely powerful boy's emotional development the real challenge. The absurd mentors and spectacular psychic battles are familiar, but the character growth is more central.",
      ],
      [
        "The Disastrous Life of Saiki K.",
        "A psychic could solve almost anything except the problem of being left alone. Rapid everyday sketches replace sustained fights, making it the strongest pick for deadpan reactions to unreasonable abilities.",
      ],
      [
        "Mashle: Magic and Muscles",
        "A boy without magic uses ridiculous physical strength to break the assumptions of an elite magic school. It turns power-system rules into punchlines, with a more conventional underdog-and-friends framework.",
      ],
      [
        "The Eminence in Shadow",
        "An overpowered role-player treats a real conspiracy as the stage for his imagined secret persona. The joke rests on dramatic irony and theatrical self-importance rather than Saitama's boredom, with more fanservice.",
      ],
      [
        "Tiger & Bunny",
        "Corporate-sponsored heroes compete for points and television attention while two mismatched professionals learn to cooperate. Its public rankings echo the Hero Association, but the leads must actually work for their victories.",
      ],
    ],
    choose:
      "Start with Mob Psycho 100 for action plus an emotional arc. Saiki K. is the pure sketch-comedy choice, while Mashle keeps physical punchlines inside a battle-school story. Choose Tiger & Bunny for hero-industry satire or The Eminence in Shadow for an extravagant power fantasy.",
    genres: ["Action", "Comedy", "Supernatural"],
  }),
  extraGuide({
    slug: "anime-like-mob-psycho-100",
    title: "Anime like Mob Psycho 100: 5 strange, heartfelt comedies",
    description:
      "Find five anime that connect to Mob Psycho 100's psychic absurdity, awkward kindness and belief that personal growth matters more than power.",
    intro:
      "Mob Psycho 100 gives its strongest character ordinary goals: make friends, understand feelings and become a better person. These picks keep the oddball humour or that generous view of imperfect people, not necessarily the psychic battles.",
    updated: "2026-10-22",
    heading: "If you want absurd powers and ordinary human needs",
    picks: [
      [
        "One Punch Man",
        "ONE's other famous overpowered hero struggles with boredom and recognition instead of adolescent emotions. It shares the deadpan timing and explosive action, but spends more time satirising heroes than tracing personal change.",
      ],
      [
        "Hinamatsuri",
        "A psychic girl upends a yakuza member's life while a wider cast finds unexpected forms of family. The action is occasional; deadpan comedy and remarkably tender stories about belonging do most of the work.",
      ],
      [
        "The Disastrous Life of Saiki K.",
        "A reserved psychic's attempts to avoid attention are defeated by an oblivious group of classmates. It supplies the supernatural social awkwardness in short gags, without Mob's sustained dramatic escalation.",
      ],
      [
        "FLCL",
        "A boy's confusion about growing up erupts into bizarre machinery, frantic animation and intrusive adults. Its experimental visuals suit Mob fans, but the storytelling is shorter, more sexual and deliberately less literal.",
      ],
      [
        "Ranking of Kings",
        "An underestimated prince tries to become worthy of others' trust in a deceptively storybook world. It shares the refusal to equate kindness with weakness, trading modern psychic comedy for dangerous fantasy politics.",
      ],
    ],
    choose:
      "Pick Hinamatsuri for the closest blend of psychic nonsense and warmth. One Punch Man serves action satire, Saiki K. serves quick gags, and FLCL serves visual experimentation. Ranking of Kings is the best thematic detour if Mob's kindness mattered more than his powers.",
    genres: ["Comedy", "Supernatural", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-blue-lock",
    title: "Anime like Blue Lock: 5 high-pressure rivalry picks",
    description:
      "These five anime share Blue Lock's ruthless selection, competitive psychology and evolving rivals, from football tactics to gambling-like baseball.",
    intro:
      "Blue Lock treats sport as a battle over identity: players must understand what makes them indispensable before someone else takes their place. These picks distinguish that pressure from ordinary team camaraderie, and not all share its exaggerated philosophy.",
    updated: "2026-10-22",
    heading: "If you want competition that exposes a player's mindset",
    picks: [
      [
        "Aoashi",
        "A young footballer enters a youth academy and must learn to see the whole pitch. Selection pressure and tactical discovery are familiar, but positional responsibility matters more than proving that one striker deserves everything.",
      ],
      [
        "Kuroko's Basketball",
        "Former prodigies clash through signature abilities and increasingly spectacular matches. The heightened rivalries are a close tonal match, although its argument favours cooperation over Blue Lock's celebration of ego.",
      ],
      [
        "One Outs",
        "A pitcher uses probability, provocation and a punishing performance contract to manipulate baseball games. It is the best match for cold competitive calculation, with less training and more psychological traps.",
      ],
      [
        "Ping Pong the Animation",
        "Talented players confront the gap between winning, personal identity and loving their sport. Its visual exaggeration expresses pressure rather than superhuman techniques, and its short run reaches a more reflective conclusion.",
      ],
      [
        "Kaiji: Ultimate Survivor",
        "Debt-strapped contestants face contests where reading opponents and exploiting rules can matter more than teamwork. There is no sport, but elimination anxiety and desperate strategic reversals make the connection precise.",
      ],
    ],
    choose:
      "Choose Aoashi if you want more football and credible tactics. Kuroko's Basketball keeps the superpowered-match energy, while One Outs sharpens the mind games. Try Ping Pong for identity under competition or Kaiji for elimination tension without a playing field.",
    genres: ["Sports", "Drama", "Thriller"],
  }),
  extraGuide({
    slug: "anime-like-kaguya-sama",
    title: "Anime like Kaguya-sama: 5 romantic comedy mind games",
    description:
      "Follow Kaguya-sama: Love Is War with five romances about pride, misunderstood signals and comic ensembles that gradually become emotionally honest.",
    intro:
      "Kaguya-sama makes a tiny romantic gesture feel like a military operation, then lets genuine vulnerability puncture the performance. These picks preserve the verbal sparring, the overthinking or the friends who make a romance more than a two-person contest.",
    updated: "2026-10-22",
    heading: "If admitting your feelings is the hardest move",
    picks: [
      [
        "Monthly Girls' Nozaki-kun",
        "A confession is mistaken for a request to help draw romance manga. Its ensemble constantly misreads romantic conventions, delivering sharper sketch comedy but less forward movement for the central relationship.",
      ],
      [
        "Toradora!",
        "Two intimidating classmates form an alliance to help each other pursue different crushes. Defensive behaviour slowly gives way to vulnerability, with more family drama and fewer narrated tactical battles.",
      ],
      [
        "Teasing Master Takagi-san",
        "A boy treats each encounter with his classmate as a contest he might finally win. It miniaturises romantic warfare into gentle teasing, with a quieter pace and much lower emotional stakes.",
      ],
      [
        "Ouran High School Host Club",
        "An outsider joins a club of wealthy students whose polished personas conceal insecurities. Class differences and ensemble absurdity are strong connections, though reverse-harem conventions shape the comedy.",
      ],
      [
        "My Teen Romantic Comedy SNAFU",
        "A cynical student and a guarded high achiever solve classmates' problems while avoiding their own needs. Choose it for pride and difficult emotional honesty rather than Kaguya-sama's rapid-fire comic presentation.",
      ],
    ],
    choose:
      "For maximum joke density, start with Nozaki-kun. Toradora! offers the clearest move from comic alliance to emotional drama. Takagi-san is the gentlest contest, Ouran the broadest ensemble farce, and SNAFU the most introspective option.",
    genres: ["Comedy", "Romance", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-bocchi-the-rock",
    title: "Anime like Bocchi the Rock!: 5 music and belonging picks",
    description:
      "These five anime connect to Bocchi the Rock!'s band practice, social anxiety and small steps towards belonging, with different balances of comedy and drama.",
    intro:
      "Bocchi the Rock! turns a guitarist's private catastrophes into visual jokes while taking the work of joining a band seriously. These picks cover both the music-making and the awkward process of allowing other people into your life.",
    updated: "2026-10-22",
    heading: "If you want another imperfect group finding its rhythm",
    picks: [
      [
        "K-On!",
        "A school music club becomes a place to spend time together before anyone is a polished performer. It is warmer and less anxiety-driven, with daily friendship taking priority over live-house ambition.",
      ],
      [
        "Girls Band Cry",
        "A young dropout forms a band with other frustrated musicians and struggles to compromise without betraying herself. It keeps the live-performance stakes but replaces Bocchi's comic inwardness with confrontational drama and CG animation.",
      ],
      [
        "BanG Dream! It's MyGO!!!!!",
        "A new band forms around girls carrying incompatible memories of an earlier group's collapse. Rehearsals expose communication failures and fragile trust; expect sustained interpersonal tension rather than a reassuring gag rhythm.",
      ],
      [
        "Hitoribocchi no Marumaru Seikatsu",
        "A painfully shy schoolgirl sets out to befriend her entire class through tiny, difficult steps. There is no band, but the affectionate treatment of social fear makes it a strong character-based match.",
      ],
      [
        "Keep Your Hands Off Eizouken!",
        "Three students combine imagination, practical craft and hard negotiation to make animation. It swaps instruments for storyboards while preserving the joy and friction of turning private obsession into collaborative work.",
      ],
    ],
    choose:
      "Pick K-On! for comfort or Girls Band Cry for music with sharper conflict. MyGO!!!!! suits viewers ready for an emotionally tangled band story. Hitoribocchi keeps the shy-girl comedy without music; Eizouken keeps the creative teamwork without the concert stage.",
    genres: ["Music", "Comedy", "Slice of Life"],
  }),
  extraGuide({
    slug: "anime-like-nana",
    title: "Anime like Nana: 5 messy relationship and music dramas",
    description:
      "These five anime share Nana's creative ambition, fragile friendships and difficult romantic choices, with clear distinctions between adult drama and younger ensembles.",
    intro:
      "Nana lets love, friendship and artistic ambition interfere with one another instead of resolving them into a tidy fantasy. These recommendations follow those competing needs; none should be mistaken for a continuation of its unfinished anime story.",
    updated: "2026-10-22",
    heading: "If you want relationships with competing ambitions",
    picks: [
      [
        "Paradise Kiss",
        "A student enters an independent fashion circle and becomes entangled with its charismatic designer. Another Ai Yazawa adaptation, it shares Nana's style and attraction to complicated people, but trades music for fashion.",
      ],
      [
        "Beck: Mongolian Chop Squad",
        "A teenager discovers a voice and a place in a struggling rock band. The rehearsal rooms and industry compromises connect directly, though the perspective is younger and the romance less central.",
      ],
      [
        "Given",
        "A band gains a new singer whose unresolved grief changes its music and relationships. It links performance to things characters cannot easily say, with a more focused boys' love romance and a smaller ensemble.",
      ],
      [
        "Honey and Clover",
        "Art-school students negotiate unrequited love, money and uncertainty about their futures. It shares Nana's ensemble interest in unequal emotional investments, with more drifting comedy and less music-industry pressure.",
      ],
      [
        "Showa Genroku Rakugo Shinju",
        "Performers' friendships and romances shape the inheritance of a traditional storytelling art. Its adult relationships and consuming vocation fit Nana's deeper concerns, but the historical setting and tragic register are very different.",
      ],
    ],
    choose:
      "Paradise Kiss is the closest authorial companion. Choose Beck for building a band, Given for grief expressed through music, or Honey and Clover for uncertain young-adult futures. Rakugo Shinju is the slower, heavier option about an art form consuming a life.",
    genres: ["Drama", "Romance", "Music"],
  }),
  extraGuide({
    slug: "anime-like-fruits-basket",
    title: "Anime like Fruits Basket: 5 healing relationship stories",
    description:
      "These anime share Fruits Basket's family wounds, supernatural bonds and gradual trust, from gentle yokai encounters to more intense relationship drama.",
    intro:
      "Fruits Basket uses a family curse to make isolation, obligation and inherited pain visible. With the 2019 adaptation as the reference point, these picks focus on earning trust and building a life beyond the roles a family imposes.",
    updated: "2026-10-22",
    heading: "If you want kindness that does not ignore the hurt",
    picks: [
      [
        "Natsume's Book of Friends",
        "A boy who sees yokai learns to accept a home and relationships without treating himself as a burden. It shares the supernatural expression of loneliness, but offers gentler episodic healing and little romance.",
      ],
      [
        "Kamisama Kiss",
        "A girl without a home becomes responsible for a shrine and clashes with its fox familiar. Found family and supernatural romance are the main connections, with more overt romantic comedy and less sustained examination of abuse.",
      ],
      [
        "The Ancient Magus' Bride",
        "A neglected girl enters a magical household and gradually develops boundaries and a sense of her own worth. Folklore gives emotional wounds physical form, though the unequal central relationship and darker situations deserve care.",
      ],
      [
        "March Comes in Like a Lion",
        "A young professional shogi player slowly accepts the care of a welcoming family. There is no curse or central romance; depression, bereavement and everyday kindness supply the emotional connection.",
      ],
      [
        "My Happy Marriage",
        "A young woman mistreated by her family begins to question her low self-worth within an arranged engagement. It shares family cruelty and tentative trust, with a more concentrated romance and historical supernatural setting.",
      ],
    ],
    choose:
      "Choose Natsume for the gentlest supernatural recovery, or Kamisama Kiss for playful romance. March Comes in Like a Lion offers grounded emotional repair. The Ancient Magus' Bride and My Happy Marriage fit the family-trauma thread, but both retain difficult power imbalances and distressing material.",
    genres: ["Drama", "Romance", "Supernatural"],
  }),
  extraGuide({
    slug: "anime-like-made-in-abyss",
    title: "Anime like Made in Abyss: 5 beautiful, dangerous worlds",
    description:
      "These five anime combine Made in Abyss's dangerous discovery, hidden histories and vulnerable travellers, with explicit notes on their darker material.",
    intro:
      "Made in Abyss makes exploration irresistible before asking what curiosity can cost a body or a friendship. These picks share the tension between wonder and dread, not the assumption that a young cast makes a story suitable for children.",
    updated: "2026-10-22",
    heading: "If every discovery changes the cost of going further",
    body: [
      "Expect threats to children, disturbing experiments or body horror in several of these stories. The quieter options still explore loss and human cruelty; choose by tolerance for distress as well as world-building.",
    ],
    picks: [
      [
        "From the New World",
        "Children grow up inside a seemingly orderly society whose rules conceal a disturbing history. Ecological detail and incremental revelations are the match, with slower social horror rather than a dungeon descent.",
      ],
      [
        "Heavenly Delusion",
        "Young travellers explore a ruined landscape while a separate institutional story raises unsettling questions. It combines warm banter with bodily danger and mystery, and includes sexual violence that may rule it out for some viewers.",
      ],
      [
        "The Promised Neverland",
        "Children notice that the comforts of their home conceal a lethal system. Start with the first season for a concentrated survival mystery; the later anime changes scope and substantially compresses the source material.",
      ],
      [
        "Girls' Last Tour",
        "Two companions move through the remains of a vast civilisation, finding small pleasures among unanswered questions. It offers the exploration and melancholy with far less graphic violence, but not a conventional mystery payoff.",
      ],
      [
        "Somali and the Forest Spirit",
        "A golem escorts a human child through a beautiful world where her species is endangered. Strange ecosystems and a protective travelling bond fit, with a gentler presentation that still includes persecution and loss.",
      ],
    ],
    choose:
      "For slow revelations about a whole society, choose From the New World. Heavenly Delusion is the rougher road mystery; The Promised Neverland's first season is the contained escape story. Girls' Last Tour and Somali offer wonder and vulnerability with less graphic bodily horror.",
    genres: ["Adventure", "Fantasy", "Mystery"],
  }),
  extraGuide({
    slug: "anime-like-re-zero",
    title: "Anime like Re:Zero: 5 loops and costly second chances",
    description:
      "These anime connect to Re:Zero's repeated attempts, hard-won information and emotional toll, with options for fantasy, science fiction and horror.",
    intro:
      "Re:Zero makes a second chance frightening because knowledge survives even when a successful outcome does not. These picks focus on repeated failure, dependence on others and the work of understanding a hostile situation rather than effortless isekai power.",
    updated: "2026-10-22",
    heading: "If another attempt means another responsibility",
    picks: [
      [
        "Steins;Gate",
        "A group's playful experiments become a struggle to prevent consequences only one member fully remembers. It shares the loneliness of accumulated knowledge, but takes time to build its modern-day friendships before tightening the trap.",
      ],
      [
        "Summertime Rendering",
        "A return to an island hometown becomes a battle to gather information before each reset loses its usefulness. It offers clearer tactical escalation and a more concentrated mystery than Re:Zero's sprawling fantasy politics.",
      ],
      [
        "Higurashi: When They Cry",
        "A rural friendship story fractures into recurring violence and contradictory accounts. It rewards attention to trust and patterns, but is more horror-driven; begin with the 2006 series rather than treating Gou as a remake.",
      ],
      [
        "Puella Magi Madoka Magica",
        "A magical contract forces young people to confront the hidden price of heroic promises. Its connection is the burden of trying to save others under cruel rules; avoid detailed summaries if you want its structure to unfold naturally.",
      ],
      [
        "Grimgar: Ashes and Illusions",
        "Inexperienced strangers struggle to survive ordinary encounters in another world. There is no reset mechanic, but grief, dependence on a party and slow-earned competence make it an alternative to wish-fulfilment isekai.",
      ],
    ],
    choose:
      "Pick Steins;Gate for emotional accumulation or Summertime Rendering for tactical loops. Higurashi is the horror commitment, while Madoka offers a shorter examination of costly rescue. Grimgar fits if vulnerability in another world matters more than returning to an earlier point.",
    genres: ["Fantasy", "Thriller", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-dandadan",
    title: "Anime like Dandadan: 5 occult action-comedy collisions",
    description:
      "These five anime mix Dandadan's paranormal chaos, awkward attraction and sudden sincerity, with notes on explicit content and tonal differences.",
    intro:
      "Dandadan makes aliens, ghosts, teenage embarrassment and unexpected grief feel like parts of the same conversation. These picks follow that tonal collision instead of matching only the monsters or only the romance.",
    updated: "2026-10-22",
    heading: "If you want paranormal chaos with an emotional centre",
    picks: [
      [
        "Mob Psycho 100",
        "Psychic confrontations swing from ridiculous scams to deeply personal emotional crises. It matches the elastic visuals and compassion beneath the chaos, but romance is a secondary concern rather than the main pair's engine.",
      ],
      [
        "FLCL",
        "An adolescent's life is invaded by a bizarre woman, impossible machinery and barely processed desire. The frantic visual language and embarrassment fit, though its short, metaphor-heavy story is less straightforward.",
      ],
      [
        "Chainsaw Man",
        "Devil-hunting co-workers stumble through crude desires, grotesque fights and moments of fragile intimacy. The emotional whiplash is familiar, but the violence and sexual material are harsher and the outlook less reassuring.",
      ],
      [
        "Toilet-Bound Hanako-kun",
        "A girl becomes involved with a school ghost and discovers that supernatural rumours hide painful personal histories. It combines teasing chemistry with occult sadness, with more stylised mystery and less kinetic combat.",
      ],
      [
        "Blood Blockade Battlefront",
        "A newcomer joins eccentric specialists in a city where supernatural beings and human life collide daily. It keeps the crowded absurdity, action and sudden sentiment, but follows an urban ensemble rather than a central teen romance.",
      ],
    ],
    choose:
      "Mob Psycho 100 is the strongest action-and-heart match. Choose Hanako-kun for ghost lore and teasing chemistry, FLCL for adolescent visual chaos, or Blood Blockade Battlefront for an eccentric supernatural city. Chainsaw Man is the more explicit, abrasive option.",
    genres: ["Action", "Comedy", "Supernatural"],
  }),
  extraGuide({
    slug: "anime-like-the-apothecary-diaries",
    title: "Anime like The Apothecary Diaries: 5 court and clue mysteries",
    description:
      "These five anime share The Apothecary Diaries' observant heroines, specialist knowledge or court intrigue, while distinguishing deduction from supernatural solutions.",
    intro:
      "The Apothecary Diaries lets Maomao's practical curiosity expose the machinery behind palace appearances. These picks preserve the pleasure of a capable observer reading a restrictive society, even when the tools change from medicine to folklore or language.",
    updated: "2026-10-22",
    heading: "If you want expertise that reveals a hidden social world",
    picks: [
      [
        "Raven of the Inner Palace",
        "A secluded palace consort investigates supernatural troubles tied to the court's unspoken history. The inner-palace setting is a close match, but spirits and ritual replace Maomao's preference for material explanations.",
      ],
      [
        "The Story of Saiunkoku",
        "A talented young woman works towards public service in a court shaped by rank and faction. Choose it for competence confronting institutional barriers and a larger political canvas, not a steady sequence of medical cases.",
      ],
      [
        "Gosick",
        "A brilliant, isolated girl solves mysteries through close observation while a companion helps her navigate the outside world. The deduction and prickly partnership fit, but the setting is a fictional European academy.",
      ],
      [
        "Snow White with the Red Hair",
        "An herbalist builds a professional life near a royal court without surrendering her independence. It shares medicinal expertise and social boundaries, with a warmer romance and much less emphasis on criminal investigation.",
      ],
      [
        "Undead Murder Farce",
        "An unusual detective trio investigates supernatural crimes through testimony, contradictions and the rules governing monsters. The pleasure lies in informed deduction and barbed dialogue, with a more violent, theatrical European setting.",
      ],
    ],
    choose:
      "Start with Raven of the Inner Palace for court atmosphere, or Saiunkoku for a woman's struggle within court institutions. Gosick supplies the closest detective partnership; Snow White with the Red Hair emphasises vocation and romance. Undead Murder Farce is the sharper, stranger deduction pick.",
    genres: ["Mystery", "Drama", "Romance"],
  }),
  extraGuide({
    slug: "anime-like-delicious-in-dungeon",
    title: "Anime like Delicious in Dungeon: 5 practical fantasy adventures",
    description:
      "These anime share Delicious in Dungeon's practical world-building, unusual meals and complementary companions, from dangerous ecosystems to comfortable kitchens.",
    intro:
      "Delicious in Dungeon makes a fantasy world convincing by asking what its creatures eat and how an adventuring party survives. These picks follow that practical curiosity, while making clear which retain danger and which mostly offer a relaxing meal.",
    updated: "2026-10-22",
    heading: "If the best fantasy detail is how the world works",
    picks: [
      [
        "Drifting Dragons",
        "A crew hunts dragons from an airship and turns its catches into food and income. Work routines, cooking and unusual animals make it a close practical match, though its hunting premise and CG style may divide viewers.",
      ],
      [
        "Golden Kamuy",
        "Travellers trade survival knowledge, regional food and competing stories during a dangerous treasure hunt. Its historical setting has no dungeon, but detailed meals sit beside grotesque comedy and sudden, graphic violence.",
      ],
      [
        "Campfire Cooking in Another World with My Absurd Skill",
        "A traveller's access to modern groceries becomes the basis of meals, bargains and powerful companions. It keeps the food logistics and party banter while replacing hard survival questions with a much easiergoing power fantasy.",
      ],
      [
        "Hakumei and Mikochi",
        "Tiny residents navigate crafts, jobs, meals and travel in a carefully scaled woodland society. It suits viewers who loved the attention to everyday systems, but offers almost none of the rescue urgency or dungeon danger.",
      ],
      [
        "Made in Abyss",
        "Travellers descend through an ecosystem whose creatures and physical rules cannot be ignored. It matches the sense of a dungeon as a real environment, but is far more graphic and distressing, especially in its treatment of children.",
      ],
    ],
    choose:
      "Drifting Dragons is the closest creature-and-cooking companion. Choose Golden Kamuy for food amid dangerous ensemble adventure, Campfire Cooking for comfort, or Hakumei and Mikochi for meticulous daily-life world-building. Made in Abyss is only for viewers seeking a much harsher descent.",
    genres: ["Fantasy", "Adventure", "Comedy"],
  }),
  extraGuide({
    slug: "anime-like-cyberpunk-edgerunners",
    title: "Anime like Cyberpunk: Edgerunners: 5 neon survival stories",
    description:
      "These five anime connect to Cyberpunk: Edgerunners' disposable workers, dangerous body upgrades and fragile bonds, with alternatives beyond neon aesthetics.",
    intro:
      "Cyberpunk: Edgerunners makes bodily power feel like something rented from a city that can reclaim it at any time. These picks explore compromised freedom, precarious crews or technological identity; not all reproduce its speed or tragic romance.",
    updated: "2026-10-22",
    heading: "If the city treats people as replaceable parts",
    picks: [
      [
        "Akudama Drive",
        "A civilian is swept into a job with specialist criminals inside an aggressively unequal futuristic society. Its compact escalation, saturated visuals and expendable crew are close matches, with less attention to gradual cybernetic change.",
      ],
      [
        "Ghost in the Shell",
        "A cyborg investigator follows a case that challenges the boundary between a person and a manufactured body. The 1995 film is slower and more philosophical, ideal if identity under augmentation mattered more than the crew's rise.",
      ],
      [
        "Psycho-Pass",
        "Police enforce an apparently orderly society that turns human judgement into a technical classification. It extends the institutional critique, but follows investigators inside the system rather than mercenaries trying to survive outside it.",
      ],
      [
        "Texhnolyze",
        "A damaged fighter receives artificial limbs in an underground city divided by rival powers. Body modification and social collapse are central, with much slower pacing, sparse dialogue and an even more punishing atmosphere.",
      ],
      [
        "Akira",
        "Alienated young riders become entangled with state experiments and power that outstrips bodily control. Its dense film-length story connects through urban unrest and catastrophic transformation rather than a found-family heist structure.",
      ],
    ],
    choose:
      "Choose Akudama Drive for the closest fast-moving criminal ensemble. The Ghost in the Shell film is the identity-focused option; Psycho-Pass examines the governing system. Akira delivers concentrated urban catastrophe, while Texhnolyze demands patience and a high tolerance for despair.",
    genres: ["Sci-Fi", "Action", "Drama"],
  }),
  extraGuide({
    slug: "anime-like-hellsing-ultimate",
    title: "Anime like Hellsing Ultimate: 5 operatic horror-action picks",
    description:
      "These five anime share Hellsing Ultimate's monstrous antiheroes, excessive violence and gothic spectacle, with distinctions between camp, tragedy and restraint.",
    intro:
      "Hellsing Ultimate treats a battle as a declaration of identity: monsters, zealots and soldiers announce what they believe through overwhelming violence. These picks keep the gothic menace or extravagant confrontation, not a promise of subtle scares.",
    updated: "2026-10-22",
    heading: "If you want monsters who dominate the battlefield",
    body: [
      "This is the most explicitly violent end of the recommendation list. Expect gore throughout, with sexual violence or other disturbing sexual material in some picks; lighter presentation does not necessarily mean lighter content.",
    ],
    picks: [
      [
        "Drifters",
        "Historical warriors are recruited into a fantasy war where military ingenuity meets monstrous force. Another adaptation of Kouta Hirano's work, it shares the vicious humour and grinning combatants, but its anime leaves the larger conflict open.",
      ],
      [
        "Vampire Hunter D: Bloodlust",
        "A remote half-vampire hunter pursues a noble vampire across a lavishly decaying world. The film supplies gothic design and imposing supernatural fighters, with more melancholy romance and less sustained carnage.",
      ],
      [
        "Devilman Crybaby",
        "A human-demon hybrid becomes the centre of escalating panic and violence. It matches the bodily excess and apocalyptic scope, but its emotional purpose is tragic vulnerability rather than Alucard's dominant theatricality.",
      ],
      [
        "Black Lagoon",
        "Mercenaries navigate a criminal port where ideology and survival repeatedly collide at gunpoint. There are no vampires, but the profanity, outsized gunfights and morally compromised professionals retain the abrasive adult-action energy.",
      ],
      [
        "Bastard!! -Heavy Metal, Dark Fantasy-",
        "An overwhelmingly powerful sorcerer confronts enemies through extravagant spells and outrageous self-regard. It keeps the operatic power display, but shifts towards heavy-metal fantasy, crude comedy and much more sexual fanservice.",
      ],
    ],
    choose:
      "Drifters is the closest creator-and-tone companion. Choose Vampire Hunter D: Bloodlust for a single gothic film, Black Lagoon for gunfights without supernatural powers, or Devilman Crybaby for apocalyptic tragedy. Bastard!! suits viewers specifically seeking flamboyant excess and fanservice.",
    genres: ["Action", "Horror", "Supernatural"],
  }),
  extraGuide({
    slug: "anime-like-gintama",
    title: "Anime like Gintama: 5 unruly ensemble comedies",
    description:
      "These anime share Gintama's odd-job ensembles, parody and sudden sincerity, with options for sketch comedy, supernatural workplaces and historical anachronism.",
    intro:
      "Gintama earns its dramatic turns by spending so much time letting its cast be ridiculous together. No short substitute recreates that accumulated history, so these picks separate its parody, improvised family and ability to become serious without warning.",
    updated: "2026-10-22",
    heading: "If you want a cast that can ruin a job and save the day",
    picks: [
      [
        "Sket Dance",
        "A school support club takes on odd requests that expose its members' quirks and personal histories. Created by a former Gintama assistant, it is the closest everyday-job ensemble, with less violence and a smaller setting.",
      ],
      [
        "The Disastrous Life of Saiki K.",
        "A psychic attempts to maintain a quiet routine while classmates repeatedly force him into comic disasters. It matches rapid jokes and genre mockery, but largely avoids Gintama's extended serious battle arcs.",
      ],
      [
        "Hinamatsuri",
        "Psychic interruptions turn a yakuza household into an improvised family with unpredictable responsibilities. Its deadpan jokes can suddenly reveal poverty, care or loneliness, though the story is far shorter and less referential.",
      ],
      [
        "Space Dandy",
        "An unreliable alien hunter and his companions drift through jobs that change genre from episode to episode. It shares the freedom to turn stupidity into unexpected feeling, with science-fiction experimentation instead of a long historical parody.",
      ],
      [
        "Samurai Champloo",
        "Three mismatched travellers take jobs and stumble into trouble in an intentionally anachronistic historical Japan. It provides bickering companionship and sudden serious swordplay, but tells a tighter road story with fewer outright gag episodes.",
      ],
    ],
    choose:
      "Start with Sket Dance for the odd-job group and emotional backstories. Saiki K. is best for concentrated jokes; Hinamatsuri for deadpan found family. Choose Space Dandy for genre-hopping freedom or Samurai Champloo for anachronistic travel and sharper action.",
    genres: ["Comedy", "Action", "Slice of Life"],
  }),
];

const guideData: GuideDraft[] = [
  ...builtInGuides,
  ...extraGuides,
  ...newGuides,
  ...editorialGuides,
];

export const guides: Guide[] = guideData.map((guide) => ({
  ...guide,
  image: `/guides/${guide.slug}.svg`,
  imageAlt: `AniWorth guide illustration for ${guide.title}`,
}));

export function guideBySlug(slug: string) {
  return guides.find((guide) => guide.slug === slug);
}
