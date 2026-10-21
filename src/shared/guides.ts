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
  sections: GuideSection[];
  related: { label: string; href: string }[];
}

const search = (title: string) =>
  `/search?q=${encodeURIComponent(title)}`;

export const guides: Guide[] = [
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

export function guideBySlug(slug: string) {
  return guides.find((guide) => guide.slug === slug);
}
