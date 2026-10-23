import { bestAnimePicks } from "./best-anime.js";
import type { GuideDraft } from "./guides.js";

const rankSection = (
  heading: string,
  start: number,
  end: number,
  body: string[],
) => ({
  heading,
  body,
  picks: bestAnimePicks.slice(start, end),
});

const editorialGuides: GuideDraft[] = [
  {
    slug: "100-best-anime-of-all-time",
    title: "The 100 Best Anime of All Time, Ranked",
    description:
      "AniWorth's ranked list of 100 anime series, with transparent criteria, genre and episode context, and honest notes on incomplete or divisive adaptations.",
    intro:
      "This is an editorial ranking, not a public vote. It is a way to start an argument, build a watchlist and see why a series might matter beyond its average score. Every entry includes a reason, a genre and episode note, and a short audience line so you can decide whether the show's demands are the ones you want to meet.",
    updated: "2026-10-23",
    genres: ["Action", "Fantasy", "Drama"],
    cardName: "The 100 Best Anime",
    cardSubtitle: "of all time, ranked",
    cardArtTitle: "",
    jumpLinks: [
      { label: "Action", href: "/discover?genre=Action" },
      { label: "Fantasy", href: "/discover?genre=Fantasy" },
      { label: "Mystery", href: "/discover?genre=Mystery" },
      { label: "Romance", href: "/discover?genre=Romance" },
      { label: "Sci-Fi", href: "/discover?genre=Sci-Fi" },
      { label: "Sports", href: "/discover?genre=Sports" },
      { label: "Slice of life", href: "/discover?genre=Slice%20of%20Life" },
    ],
    sections: [
      {
        heading: "How this ranking works",
        body: [
          "This list is an argument, not a measurement. We did not average public scores, count awards or treat popularity as a proxy for quality. A ranking that pretends to be objective usually hides its criteria; this one puts them in the open so you can disagree with the weights instead of guessing at them.",
          "We weighed four things: storytelling and structural ambition; character writing and emotional specificity; craft and consistency across the run; and lasting influence or rewatchability. A series does not need to score highly on all four. A comedy can rank for timing and influence, a quiet drama for emotional precision, and a flawed adaptation for the part of it that still changed the conversation.",
          "We included television, OVA and ONA series. Films, shorts and music videos are excluded. Franchises appear once unless a sequel is a genuinely distinct entry point. For ongoing works, we judged the material available by October 2026, not an imagined future. Episode counts are first-run Japanese counts and can vary by edition, recap or international release.",
          "Spoilers are limited to premises. We do not describe late turns, final fates or the identity of hidden antagonists. Where an adaptation is incomplete or diverges from its source, the entry says so. That is part of the viewing decision, not a footnote.",
        ],
      },
      rankSection(
        "1–10: The essentials",
       0,
        10,
        [
          "The top ten combine a distinctive voice with execution that holds up across the whole run. Several are darker or more demanding than their reputations suggest; the audience line is there to help you choose a door, not to flatten the differences between them.",
        ],
      ),
      rankSection(
        "11–20: The deep cuts that became canon",
        10,
        20,
        [
          "This tier rewards specificity: a time-travel thriller that commits to its costs, a rakugo drama about performance and inheritance, a shogi story about learning how to accept help. These are the titles that turn a familiar genre into a precise character study.",
        ],
      ),
      rankSection(
        "21–30: Genre, rebuilt from the inside",
        20,
        30,
        [
          "Here are adventure, mystery and fantasy series that use their premises as arguments rather than decoration. A dungeon is also an ecology; a palace is also a system of surveillance; a heroic quest is also a question about who gets to be remembered.",
        ],
      ),
      rankSection(
        "31–40: The middle is not a drop-off",
        30,
        40,
        [
          "The middle of the list is where range becomes visible. A storybook fantasy sits beside a cyberpunk procedural, a school escape thriller beside a study of urban rumor. They are not ranked by how serious they are; they are ranked by how completely they realize their own project.",
        ],
      ),
      rankSection(
        "41–50: Spectacle with a point of view",
        40,
        50,
        [
          "Spectacle earns its place when the images carry meaning. These series use scale, color and movement to make an argument about ambition, grief or the stories people build around their own power. The best action here is legible even when it is enormous.",
        ],
      ),
      rankSection(
        "51–60: The shonen and sports block",
        50,
        60,
        [
          "Long-running action and sports series are often discussed as comfort food. This block is more interesting than that: it includes stories about rivalry, hunger, teamwork and the social meaning of a game. We note where a franchise's later seasons change the commitment.",
        ],
      ),
      rankSection(
        "61–70: Craft, competition and style",
        60,
        70,
        [
          "These entries are about technique as much as theme: a boxing story that earns its punches, a karuta drama that turns memory into movement, a cooking competition that treats invention as a duel. Style is not a surface here; it is how the story thinks.",
        ],
      ),
      rankSection(
        "71–80: Dark fantasy, horror and ensemble mystery",
        70,
        80,
        [
          "The darker end of the list is not a maturity contest. These series use horror, violence and mystery to ask who is allowed to be a person and who is treated as a resource. The best of them also know when to let a joke or a quiet meal break the tension.",
        ],
      ),
      rankSection(
        "81–90: Comedy and everyday life",
        80,
        90,
        [
          "Comedy is not a lesser category. These series understand timing, repetition and the tiny social negotiations that make a group feel real. Some are broad, some are deadpan, and some are quietly devastating when the joke stops.",
        ],
      ),
      rankSection(
        "91–100: The foundations and the quiet influences",
        90,
        100,
        [
          "The final ten include foundational works and series whose influence is easier to feel than to summarize. They are not here as museum pieces. Each one still offers a way of looking at a genre that later shows borrowed, refined or argued with.",
        ],
      ),
      {
        heading: "How to use this list",
        body: [
          "Start with the top ten if you want a shortlist, but do not treat the order as a prescription. If you already know your taste, use the genre jump links above to find a corner of the list, then read the audience line before the rank. A series that is wrong for you at number 12 may be exactly right for someone else at number 80.",
          "The most useful question is not “which is objectively best?” but “which one is best for the kind of attention I have right now?” A 110-episode OVA and an 11-episode sports drama ask for different commitments. The episode counts are part of the recommendation, not metadata to skim.",
          "If you disagree, that is a feature. A ranked list is a conversation starter with a point of view. The reasons are the useful part: they give you something to push against, and they make it easier to find the next title that shares the quality you actually want.",
        ],
      },
    ],
    related: [
      {
        label: "Anime like Fullmetal Alchemist: Brotherhood",
        href: "/guides/anime-like-fullmetal-alchemist-brotherhood",
      },
      {
        label: "Anime like Frieren",
        href: "/guides/anime-like-frieren",
      },
      {
        label: "Anime like Monster",
        href: "/guides/anime-like-monster",
      },
      {
        label: "Anime like Cowboy Bebop",
        href: "/guides/anime-like-cowboy-bebop",
      },
      { label: "Action anime", href: "/discover?genre=Action" },
      { label: "All guides", href: "/guides" },
    ],
    sources: [
      {
        label: "AniList anime catalogue (genres, formats and episode counts cross-checked October 2026)",
        url: "https://anilist.co/search/anime",
      },
      {
        label: "MyAnimeList anime database",
        url: "https://myanimelist.net/anime.php",
      },
      {
        label: "Anime News Network encyclopedia",
        url: "https://www.animenewsnetwork.com/encyclopedia/",
      },
    ],
  },
  {
    slug: "is-naruto-worth-watching",
    title: "Is Naruto Worth Watching in 2026?",
    description:
      "A spoiler-light 2026 verdict on Naruto: what still works, where the pacing drags, how filler changes the experience, and who should start the original series.",
    intro:
      "Yes, with a condition: Naruto is still worth watching if you want a long character-driven shonen and can make peace with uneven pacing, repeated flashbacks and a very long commitment. It is not worth starting if you need a tight, modern 12-episode story or you are only doing it to prepare for a crossover that has no release date.",
    updated: "2026-10-23",
    genres: ["Action", "Adventure", "Fantasy"],
    cardName: "Naruto in 2026",
    cardSubtitle: "is it still worth watching?",
    cardArtTitle: "Naruto",
    sections: [
      {
        heading: "The short answer",
        body: [
          "Naruto's reputation is built on a strong opening act, a memorable cast and a world that makes adolescent rivalry feel like a question about belonging. Its problems are equally real: the original series ends with a long anime-original stretch, Shippuden scatters filler between major arcs, and the animation and pacing vary wildly across 720 episodes.",
          "The useful answer depends on the version of the question. If you want a landmark of shonen storytelling and are willing to use a watch plan, yes. If you want to sample the best of it without committing to the whole thing, yes, with a curated route. If you want a polished, tightly paced modern series, no; there are better first picks for that mood.",
          "In 2026 the franchise is still active. The original manga is complete, the Naruto and Shippuden anime are complete, and Boruto continues in manga form after its television anime ended in 2023. A new Naruto × Ninku crossover anime was announced in October 2026, but it is a limited series with no release date or episode count. It is not a reason to rush 720 episodes.",
        ],
      },
      {
        heading: "What still works",
        body: [
          "The opening Land of Waves arc remains one of the best introductions in shonen. It establishes the team, the cost of the job and the difference between a mission and a moral test. The Chunin Exams then widen the world without losing the pressure on the main trio, and the series is unusually good at making side characters feel like they have lives outside the hero's story.",
          "Naruto's central relationship with Sasuke works because the story treats rivalry as a form of intimacy. Their competition is not a recurring gag; it is a way of asking whether two people who grew up without the same kind of recognition can still see each other. That question survives the uneven production and the later power escalation.",
          "The fight choreography is another durable strength. The best battles are built around information, terrain and a character's willingness to improvise, not just a bigger attack. When the series remembers that, it can still produce a sequence that feels tactical and personal at the same time.",
        ],
      },
      {
        heading: "Where the reputation gets complicated",
        body: [
          "Pacing is the main obstacle. The original series slows down before it ends, and Shippuden regularly interrupts long arcs with recaps, flashbacks and anime-original material. A first-time viewer who watches every episode in order can mistake the show's rhythm for a lack of respect for their time. A curated watch plan fixes most of that.",
          "The side cast is beloved and unevenly served. Characters who matter in the Chunin Exams disappear for long stretches, and the story's focus narrows as the stakes grow. That is a structural choice, but it means the promise of an ensemble is not always kept. The series is at its best when it gives a supporting character a complete emotional beat before returning to the main plot.",
          "The power ceiling also changes what the early arcs mean. Techniques that once required preparation become less impressive, and the final conflict operates on a scale that makes village-level politics feel small. This is not unique to Naruto, but it is the clearest reason some viewers burn out in Shippuden.",
        ],
      },
      {
        heading: "Naruto, Shippuden and Boruto: the order that makes sense",
        body: [
          "Start with the 2002 Naruto anime. It introduces the world, the team and the emotional stakes before the story becomes a continental war. Then continue with Naruto: Shippuden, which adapts the rest of the original manga. The two series are one continuous story; watching Shippuden first is like starting a novel in the middle.",
          "Boruto is a sequel, not a substitute. It follows the next generation and assumes you know the outcome of Naruto and Shippuden. The Boruto television anime ended in 2023, while the manga continues, so the adaptation is incomplete. You can skip Boruto entirely and still have a complete Naruto story.",
          "If you want the shortest meaningful route, watch the original series through the Sasuke Retrieval arc, then move to Shippuden and use a canon guide. That is still a large commitment, but it preserves the emotional throughline. The 2026 crossover is a separate, limited project; it does not replace either series.",
        ],
      },
      {
        heading: "Watch order at a glance",
        body: [
          "These are the three productions people usually mean when they ask where to start. The links go to the AniWorth catalogue search so you can check availability and current audience context before committing.",
        ],
        picks: [
          {
            title: "Naruto",
            href: "/search?q=Naruto",
            meta: "2002 series · 220 episodes",
            audience: "Start here for the original team and the Land of Waves arc.",
            reason:
              "The 2002 series is the proper introduction to Naruto, Sasuke and Sakura. It contains the strongest early arcs and the clearest version of the show's underdog premise, even with a long anime-original stretch near the end.",
          },
          {
            title: "Naruto: Shippuden",
            href: "/search?q=Naruto%3A%20Shippuden",
            meta: "2007 series · 500 episodes",
            audience: "Continue here after the original series, ideally with a canon guide.",
            reason:
              "Shippuden adapts the rest of the manga and contains the story's major payoffs. It is also where the pacing and filler problems become most visible, so a curated route is more useful than a completionist one for most viewers.",
          },
          {
            title: "Boruto: Naruto Next Generations",
            href: "/search?q=Boruto%3A%20Naruto%20Next%20Generations",
            meta: "2017 series · 293 episodes; manga ongoing",
            audience: "Only after Shippuden, and only if you want the next generation.",
            reason:
              "Boruto is a sequel that assumes the original story's ending. The anime stopped in 2023 while the manga continues, so it is optional rather than essential. Treat it as a new series, not a required final season.",
          },
        ],
      },
      {
        heading: "Filler: three honest watch plans",
        body: [
          "Filler is the variable that changes Naruto from a long commitment into a manageable one. The original series ends with a long anime-original stretch, and Shippuden places anime-original arcs between manga material. Filler lists disagree at the edges, especially around mixed episodes, so use a current guide and accept that no list is perfect.",
          "The canon-only route is best for viewers who want the main story and are comfortable skipping episodes. The curated route keeps a few well-regarded filler episodes for character comedy or breathing room; it is slower but less sterile. The completionist route is for people who genuinely enjoy the show's rhythms and do not mind a detour.",
          "Do not start with a filler list before you know whether you like the characters. Watch the opening arc first. If the team dynamic works for you, the question becomes how much of the world you want; if it does not, no spreadsheet will fix the experience.",
        ],
        bullets: [
          "Canon-only: fastest route to the main story; skip anime-original arcs and accept a few abrupt transitions.",
          "Curated: canon plus selected filler for comedy, side characters or breathing room; best for a first-time viewer who wants context.",
          "Completionist: every episode in order; best for viewers who enjoy the show's weekly rhythm and can tolerate repetition.",
        ],
      },
      {
        heading: "The 2026 context",
        body: [
          "The new Naruto × Ninku crossover was announced at New York Comic Con on October 10, 2026. It is a limited television series directed by Noriyuki Abe, with Tetsuya Nishio as character designer and chief animation director. Masashi Kishimoto and Ninku creator Koji Kiriyama are supervising an original story in which Naruto, Sasuke and Sakura enter the world of Ninku.",
          "That is genuinely interesting news, but it is not a reason to speed through the original story. The crossover has no release date, episode count or confirmed streaming plan. It is also unclear whether it is related to the four anniversary episodes announced in 2023 and delayed before broadcast. Treat the announcement as an invitation to sample Ninku, not as a deadline.",
          "The more important 2026 context is simpler: Naruto is finished. You can watch it at your own pace without waiting for a new season, and the ending is available in both anime and manga. A complete story with a known destination is a different proposition from an ongoing weekly series, and that makes a curated approach easier to plan.",
        ],
      },
      {
        heading: "A practical first month",
        body: [
          "Watch the opening Land of Waves arc without a filler guide. It is the cleanest test of whether the show's tone, comedy and emotional logic work for you. If you are still engaged, continue through the Chunin Exams and decide whether you want the full canon route or a faster one.",
          "Do not measure progress by episode count. Measure it by arcs: finish a story, take a break, come back when you want the next one. Naruto is long enough that forcing a daily quota will turn a story about endurance into an endurance test. The series is best consumed with room to think about it.",
          "If you reach Shippuden and feel the pace drop, switch to a canon guide rather than quitting outright. If you still feel nothing after a major arc, stop. A 720-episode commitment is not a personality test, and the correct answer to “is it worth watching?” is allowed to be “not for me, right now.”",
        ],
      },
      {
        heading: "Verdict",
        body: [
          "Naruto is worth watching in 2026 for viewers who want a foundational shonen, a strong central rivalry and a world with real emotional history. Start with the 2002 series, use a current filler guide for Shippuden, and treat Boruto as an optional sequel. The 2026 crossover is a bonus, not a prerequisite.",
          "Skip it, or postpone it, if you need tight pacing, hate recap-heavy long-runners, or want a complete story in under 50 episodes. The show's best material is still potent, but it does not come in a modern package. The honest recommendation is a curated commitment, not a completionist dare.",
        ],
      },
    ],
    related: [
      { label: "Anime like Naruto", href: "/guides/anime-like-naruto" },
      {
        label: "Anime like Hunter x Hunter",
        href: "/guides/anime-like-hunter-x-hunter",
      },
      {
        label: "The 100 best anime",
        href: "/guides/100-best-anime-of-all-time",
      },
      {
        label: "Naruto × Ninku crossover explained",
        href: "/pulse/naruto-x-ninku-crossover-explained",
      },
      { label: "Action anime", href: "/discover?genre=Action" },
      { label: "All guides", href: "/guides" },
    ],
    sources: [
      {
        label: "MyAnimeList: Naruto (2002), episode and broadcast data",
        url: "https://myanimelist.net/anime/20/Naruto",
      },
      {
        label: "MyAnimeList: Naruto Shippuden",
        url: "https://myanimelist.net/anime/1735/Naruto__Shippuuden",
      },
      {
        label: "MyAnimeList: Boruto - Naruto Next Generations",
        url: "https://myanimelist.net/anime/34566/Boruto__Naruto_Next_Generations",
      },
      {
        label:
          "Anime News Network: Naruto × Ninku crossover announcement and production details",
        url: "https://www.animenewsnetwork.com/news/2026-10-10/naruto-gets-crossover-anime-with-ninku-franchise/.242693",
      },
    ],
  },
  {
    slug: "the-boxer-anime-worth-watching",
    title: "The Boxer Anime: Is It Worth Watching?",
    description:
      "The Boxer anime has no release date yet. A spoiler-light guide to the webtoon's strengths, the adaptation's challenges and how to decide whether it is for you.",
    intro:
      "There is no Boxer anime to watch yet. The television adaptation was announced in October 2026, but no release date, episode count or streaming date has been confirmed. This guide answers the useful version of the question: is the completed webtoon worth your time, and what would the anime have to preserve to be worth watching when it arrives?",
    updated: "2026-10-23",
    genres: ["Sports", "Drama", "Psychological"],
    cardName: "The Boxer",
    cardSubtitle: "is the anime worth watching?",
    cardArtTitle: "The Boxer",
    sections: [
      {
        heading: "The honest answer, for now",
        body: [
          "The Boxer is a completed WEBTOON by JH, not a finished anime. The adaptation was announced during Crunchyroll's New York Comic Con showcase on October 8, 2026, with animation by breccia and Studio JEMI and production by HAYATE. That is a real production announcement, but it does not tell us what the show looks like, how long it will be or when it will arrive.",
          "So the first verdict is about the source. If you want a psychological sports drama about talent, exploitation and the stories people build around a fighter, The Boxer is worth reading now. If you only want a conventional underdog boxing story with a loud hero and a clear tournament ladder, the webtoon may be less satisfying than its premise suggests.",
          "The second verdict is conditional. The anime will be worth watching if it preserves the source's interiority, its uncomfortable silences and its interest in the people around Yu. It will not be worth watching if it turns a quiet character study into a nonstop fight reel. The production has the right ingredients; the execution is still unknown.",
        ],
      },
      {
        heading: "What The Boxer is",
        body: [
          "The story begins with K, a legendary trainer looking for a final prodigy, and Yu, a teenager who seems indifferent to the violence around him. K sees something in Yu's stillness and takes him into boxing. The premise sounds like a familiar rise-to-the-top story, but the webtoon is less interested in victory than in what a person does with an ability that feels like a curse.",
          "The series is full of fighters with distinct reasons to compete, and it gives many of them enough room to become more than opponents. That is the source's greatest structural advantage: Yu's talent creates a gravitational pull, but the narrative keeps cutting away to the people who are measured against him. The result is a sports story that is also an ensemble study of ambition and damage.",
          "It is also a story about class and power. Boxing is a way out, a way to be seen and a way to be used, and the webtoon does not pretend those are separate things. The fights matter because they make those pressures visible, not because the series needs another bracket.",
        ],
      },
      {
        heading: "Why the source is worth your time",
        body: [
          "The Boxer has more than 1.06 billion views globally as of September 2026 and won an award at the World Webtoon Awards in 2024. Those numbers do not prove quality, but they explain why an adaptation exists. More usefully, the completed series has a shape: it knows where it is going, and it is willing to spend time on the interior lives of characters who would be side notes in a less patient sports manga.",
          "Its visual language is unusually restrained for a fighting story. Panels often linger on faces, empty space and small shifts in posture. The action is not just a sequence of impacts; it is a way of showing how a fighter reads the situation. That restraint is why the webtoon can make a bout feel tense without needing a constant power-up.",
          "The series also has a strong sense of consequence. Talent does not solve the characters' emotional problems, and winning does not automatically mean being understood. The best chapters sit with that gap. If you want a sports story that treats psychology as the main event, this is the appeal.",
        ],
      },
      {
        heading: "What the anime has to solve",
        body: [
          "The first challenge is interiority. A comic can hold a character's thought in a single panel; an anime has to decide whether to voice it, stage it, or let silence do the work. Too much narration will make the series feel like an audiobook; too little will flatten Yu's detachment into blankness. The adaptation needs a visual grammar for thinking.",
          "The second challenge is rhythm. Boxing is repetitive by nature, and The Boxer's best fights are about anticipation, distance and the gap between what a fighter sees and what the audience sees. A television episode cannot simply reproduce a scrolling panel. It needs shot design that understands when to hold, when to cut and when to let a punch land in real time.",
          "The third challenge is the ensemble. The webtoon's detours into other fighters' lives are not filler; they are the argument. If the anime cuts them to keep the focus on Yu, it may gain momentum and lose the story's moral texture. The adaptation has to decide whether it is a hero's rise or a portrait of a system. The source is both.",
        ],
      },
      {
        heading: "The adaptation team and what it signals",
        body: [
          "The announced staff is credible on paper. Yudai Kubota and Kang Wonyeong are directing, with Masahiro Suwa handling character design and Toshiya Ono overseeing and writing the series scripts. The animation is a collaboration between breccia, a new Japanese studio, and Studio JEMI, with HAYATE producing and BLUE RIGHTS as creative producer. LINE Manga, Crunchyroll, XTORM and BLUE RIGHTS are among the co-producers.",
          "The cast includes Kōki Uchiyama as Yu, Kenshō Ono as Ryu, Tomokazu Seki as K, and Toshiyuki Toyonaga as J. That is a strong group, but casting names are not a guarantee of tone. The important question is whether the direction trusts the quiet moments that make the source distinctive, rather than treating them as dead air between fights.",
          "No release date, episode count or streaming territory has been announced. Crunchyroll's involvement as a co-producer makes a Crunchyroll release plausible, but “plausible” is not “confirmed.” Until the official channels announce a date, any specific window you see online is speculation.",
        ],
      },
      {
        heading: "How to decide whether to start",
        body: [
          "Start the webtoon if you want a character study with boxing as its pressure system: a talented, emotionally closed protagonist; a trainer who sees too much; opponents with full lives; and a story that is interested in what talent costs. It is a strong fit for readers who liked the psychological patience of Monster or the quiet devastation of a sports story that refuses to be only inspirational.",
          "Approach with care if you want a fast, funny underdog comedy or a clean power fantasy. The Boxer is about exploitation, bullying, violence and the way adults build futures on children's abilities. Those themes are handled with seriousness, but they are not background decoration. The series is also complete, so you can decide after a few chapters whether its tone is one you want to stay with.",
          "Do not start the anime yet, because there is nothing to start. You can read the webtoon legally on WEBTOON, and you can bookmark the official announcements rather than relying on release-date rumors. The most useful preparation is to notice what the source does well, so you can judge the adaptation on its actual ambitions instead of its marketing.",
        ],
      },
      {
        heading: "What would make the anime worth watching",
        body: [
          "A successful adaptation would preserve three things: Yu's interiority, the ensemble's moral weight and the sense that a fight is a meeting of two complete histories. It would use silence as a tool rather than a gap. It would let the camera stay on a face after a punch instead of cutting away to a reaction shot, and it would trust the audience to understand what a character is not saying.",
          "It would also need a clear ending. The webtoon is complete, so the anime has the advantage of a destination. A one-cour adaptation could work as a tight opening chapter, but the story's later turns need room. The format matters less than the promise: do not adapt the beginning and abandon the argument.",
          "Until a trailer and a release date exist, the fair verdict is “worth reading, promising adaptation.” The Boxer has the source material and the staff to become a serious sports drama. Whether it does is a question for the finished episodes, not the announcement.",
        ],
      },
    ],
    related: [
      {
        label: "Anime like Blue Lock",
        href: "/guides/anime-like-blue-lock",
      },
      {
        label: "The Boxer adaptation explained",
        href: "/pulse/the-boxer-anime-adaptation-what-to-expect",
      },
      {
        label: "The 100 best anime",
        href: "/guides/100-best-anime-of-all-time",
      },
      { label: "Sports anime", href: "/discover?genre=Sports" },
      { label: "All guides", href: "/guides" },
    ],
    sources: [
      {
        label:
          "BLUE RIGHTS press release: The Boxer TV anime announcement, staff and cast",
        url: "https://prtimes.jp/main/html/rd/p/000000008.000141283.html",
      },
      {
        label:
          "Anime News Network: The Boxer webtoon gets TV anime",
        url: "https://www.animenewsnetwork.com/news/2026-10-08/jh-the-boxer-webtoon-gets-tv-anime/.242628",
      },
      {
        label: "WEBTOON: The Boxer, official English release",
        url: "https://www.webtoons.com/en/sports/the-boxer/list?title_no=2027",
      },
    ],
  },
];

export { editorialGuides };
