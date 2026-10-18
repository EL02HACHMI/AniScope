import type { Locale } from "./i18n";
const messages = {
  visuals: ["La réalisation visuelle", "Visual direction", "الإخراج البصري"],
  sound: ["Le son et la musique", "Sound and music", "الصوت والموسيقى"],
  emotion: ["L’impact émotionnel", "Emotional impact", "الأثر العاطفي"],
  dialogue: ["Les dialogues", "Dialogue", "الحوارات"],
  serviceError: [
    "L’analyse est momentanément indisponible. Les avis sources restent accessibles.",
    "Analysis is temporarily unavailable. Source reviews remain accessible.",
    "التحليل غير متاح مؤقتًا. تبقى الآراء الأصلية متاحة.",
  ],
  budgetError: [
    "La limite d’analyse est atteinte. Réessaie plus tard ; aucun résultat n’a été inventé.",
    "The analysis limit has been reached. Try later; no result has been invented.",
    "وصل التحليل إلى الحد المسموح. حاول لاحقًا؛ لم تُختلق أي نتيجة.",
  ],
  authError: [
    "Le fournisseur IA refuse l’authentification ou l’autorisation. Vérifiez sa configuration côté serveur.",
    "The AI provider rejected authentication or authorization. Check its server-side configuration.",
    "رفض مزود الذكاء الاصطناعي المصادقة أو التفويض. تحقق من إعداداته على الخادم.",
  ],
  quotaError: [
    "Le quota ou le crédit du fournisseur IA est épuisé. Aucun résultat n’a été inventé.",
    "The AI provider quota or credit is exhausted. No result has been invented.",
    "انتهت حصة أو رصيد مزود الذكاء الاصطناعي. لم تُختلق أي نتيجة.",
  ],
  invalidError: [
    "Les arguments reçus n’ont pas pu être validés. Aucune analyse non vérifiée n’est affichée.",
    "The returned arguments could not be validated. No unverified analysis is displayed.",
    "تعذر التحقق من الحجج الواردة. لن يُعرض تحليل غير متحقق منه.",
  ],
  eyebrow: ["LE REGARD ANIWORTH", "THE ANIWORTH PERSPECTIVE", "نظرة أنيوورث"],
  title: [
    "Cet anime mérite-t-il ton temps ?",
    "Is this anime worth your time?",
    "هل يستحق هذا الأنمي وقتك؟",
  ],
  lead: [
    "Un jugement clair : regarde-le, passe ton chemin, ou sache exactement à quoi t’attendre.",
    "A clear judgment: watch it, skip it, or know exactly what you are getting into.",
    "حكم متوازن وتوقعات واضحة وآراء تستند إليها القراءة.",
  ],
  showDetails: [
    "Voir l’analyse complète",
    "See the full analysis",
    "لماذا هذا الحكم؟",
  ],
  hideDetails: [
    "Masquer la justification",
    "Hide the explanation",
    "إخفاء التبرير",
  ],
  analyze: [
    "Obtenir le verdict",
    "Get the verdict",
    "احصل على الحكم",
  ],
  loading: [
    "Calcul du verdict en cours…",
    "Calculating the verdict…",
    "جارٍ حساب الحكم…",
  ],
  preferences: [
    "Tes envies du moment (facultatif)",
    "What you feel like watching (optional)",
    "ما الذي تود مشاهدته الآن؟ (اختياري)",
  ],
  placeholder: [
    "Ex. : une histoire intense, des personnages nuancés ; pas de rythme trop lent.",
    "E.g. an intense story and layered characters; avoid a very slow pace.",
    "مثال: قصة مشوقة وشخصيات عميقة، ولا أحب الإيقاع البطيء جدًا.",
  ],
  privacyLocal: [
    "Les préférences restent sur ce serveur et ne sont pas enregistrées.",
    "Preferences stay on this server and are not saved.",
    "تبقى التفضيلات على هذا الخادم ولا تُحفظ.",
  ],
  privacyCloud: [
    "Les préférences sont transmises au service IA configuré, sans enregistrement dans AniWorth.",
    "Preferences are sent to the configured AI service and are not saved in AniWorth.",
    "تُرسل التفضيلات إلى خدمة الذكاء الاصطناعي المُعدّة، ولا تُحفظ في أنيوورث.",
  ],
  spoilers: [
    "Écarter les spoilers identifiés",
    "Exclude identified spoilers",
    "استبعاد الآراء المحددة كحرق للأحداث",
  ],
  spoilerHelp: [
    "Les fournisseurs peuvent déjà exclure ces avis. Un spoiler non signalé peut subsister dans les sources.",
    "Providers may already exclude these reviews. Unmarked spoilers can remain in the sources.",
    "قد تستبعد المصادر هذه الآراء مسبقًا. وقد تبقى تفاصيل حارقة لم يُبلّغ عنها.",
  ],
  disabled: [
    "L’analyse IA n’est pas configurée. Les avis et données sources restent accessibles.",
    "AI analysis is not configured. Reviews and source data remain available.",
    "لم تُعدّ خدمة التحليل بعد. تبقى الآراء وبيانات المصادر متاحة.",
  ],
  verdict: ["Le verdict", "The verdict", "الخلاصة"],
  divisive: [
    "Anime qui divise",
    "Divisive anime",
    "أنمي يثير الانقسام",
  ],
  priority: [
    "À regarder en priorité",
    "Move it up your watch list",
    "امنحه أولوية المشاهدة",
  ],
  try: [
    "À essayer selon tes goûts",
    "Try it if it fits your tastes",
    "جرّبه إذا وافق ذوقك",
  ],
  tradeoff: [
    "À regarder si tu acceptes ses défauts",
    "Watch if you accept its trade-offs",
    "شاهده إن تقبلت عيوبه",
  ],
  right_moment: [
    "À garder pour le bon moment",
    "Save it for the right mood",
    "احتفظ به للمزاج المناسب",
  ],
  not_priority: [
    "Pas prioritaire pour tes envies",
    "Not a priority for your preferences",
    "ليس أولوية وفق تفضيلاتك",
  ],
  limited: [
    "Trop peu d’éléments pour trancher",
    "Not enough evidence for a verdict",
    "الأدلة لا تكفي لإصدار حكم",
  ],
  scope: [
    "Une interprétation de l’échantillon, pas un verdict universel.",
    "An interpretation of this sample, not a universal verdict.",
    "قراءة لهذه العينة وليست حكمًا ينطبق على الجميع.",
  ],
  low: ["Confiance limitée", "Limited confidence", "ثقة محدودة"],
  moderate: ["Confiance modérée", "Moderate confidence", "ثقة متوسطة"],
  sources: ["Sources & méthode", "Sources & method", "المصادر والمنهج"],
  deepen: [
    "Approfondir cet argument",
    "Explore this argument",
    "تعمّق في هذه الحجة",
  ],
  quoted: [
    "avis cités dans l’échantillon",
    "cited reviews in this sample",
    "آراء مستشهد بها من العينة",
  ],
  isolated: [
    "Un avis cité : une perspective individuelle.",
    "One cited review: an individual perspective.",
    "رأي واحد مستشهد به: وجهة نظر فردية.",
  ],
  original: [
    "Extrait original, non réécrit",
    "Original excerpt, not rewritten",
    "مقتطف أصلي دون إعادة صياغة",
  ],
  context: [
    "Lire le contexte disponible",
    "Read the available context",
    "قراءة السياق المتاح",
  ],
  sourceLink: [
    "Lire l’avis à la source",
    "Read the source review",
    "قراءة الرأي في مصدره",
  ],
  unknownAuthor: [
    "Auteur non fourni",
    "Author not provided",
    "الكاتب غير متاح",
  ],
  forWhom: [
    "À qui s’adresse cette expérience ?",
    "Who is this experience for?",
    "لمن تناسب هذه التجربة؟",
  ],
  love: [
    "Tu vas probablement aimer si…",
    "You will probably enjoy it if…",
    "قد يعجبك إذا…",
  ],
  avoid: [
    "Tu risques d’être déçu si…",
    "You may be disappointed if…",
    "قد يخيب ظنك إذا…",
  ],
  surprise: [
    "Tu pourrais être surpris si…",
    "You might be surprised if…",
    "قد يفاجئك إذا…",
  ],
  experience: [
    "À quoi ressemble le visionnage ?",
    "What is it like to watch?",
    "كيف تبدو تجربة المشاهدة؟",
  ],
  pace: ["Le rythme", "Pacing", "الإيقاع"],
  mood: ["L’ambiance", "Mood", "الأجواء"],
  characters: ["Les personnages", "Characters", "الشخصيات"],
  action: ["L’action", "Action", "الأكشن"],
  humor: ["L’humour", "Humour", "الفكاهة"],
  story: ["L’intrigue", "Story", "الحبكة"],
  hook: [
    "L’envie de continuer",
    "What keeps you watching",
    "ما يدفعك للاستمرار",
  ],
  dropoff: ["Les raisons de décrocher", "Reasons to stop", "أسباب التوقف"],
  conditions: ["Le bon état d’esprit", "The right mindset", "المزاج المناسب"],
  debate: [
    "Là où les regards divergent",
    "Where perspectives diverge",
    "حيث تختلف وجهات النظر",
  ],
  appreciation: ["Ce qui convainc", "What works for some", "ما يقنع البعض"],
  criticism: ["Ce qui divise", "What divides opinion", "ما يثير الخلاف"],
  coexistence: [
    "Deux attentes qui se rencontrent",
    "Different expectations, same anime",
    "توقعات مختلفة للأنمي نفسه",
  ],
  strengths: ["Ce qui donne envie", "Reasons to watch", "ما يشجع على المشاهدة"],
  risks: ["Ce qui peut freiner", "Reasons for hesitation", "ما قد يدعو للتردد"],
  time: [
    "Ton temps, concrètement",
    "Your time, in practical terms",
    "وقتك بالأرقام",
  ],
  episodes: ["épisodes annoncés", "listed episodes", "حلقة معلنة"],
  minutes: ["min par épisode", "min per episode", "دقيقة للحلقة"],
  hours: ["heures environ", "hours approximately", "ساعة تقريبًا"],
  short: ["Engagement court", "Short commitment", "التزام قصير"],
  medium: ["Engagement modéré", "Moderate commitment", "التزام متوسط"],
  long: ["Engagement important", "Long commitment", "التزام طويل"],
  unknownTime: [
    "Durée totale non calculable : métadonnées incomplètes.",
    "Total time cannot be calculated: metadata is incomplete.",
    "لا يمكن حساب المدة الإجمالية لعدم اكتمال البيانات.",
  ],
  unfinished: [
    "La série n’est pas signalée comme terminée ; ce total peut évoluer.",
    "The series is not marked as finished; this total may change.",
    "لم يُحدد أن المسلسل مكتمل؛ قد يتغير هذا الإجمالي.",
  ],
  timeBasis: [
    "Épisodes × durée annoncée. Sans pauses ni épisodes supplémentaires.",
    "Episodes × listed runtime. Excludes breaks and additional episodes.",
    "عدد الحلقات × المدة المعلنة، دون الاستراحات أو الحلقات الإضافية.",
  ],
  noTurning: [
    "Les sources ne permettent pas de promettre un épisode où tout devient intéressant.",
    "These sources do not establish an episode where it suddenly becomes worthwhile.",
    "لا تثبت هذه المصادر حلقة محددة يصبح عندها العمل ممتعًا.",
  ],
  final: [
    "Alors, on lance le premier épisode ?",
    "So, should you press play?",
    "إذًا، هل تبدأ المشاهدة؟",
  ],
  watch: ["La raison de regarder", "The reason to watch", "سبب المشاهدة"],
  skip: ["La raison de passer", "The reason to skip", "سبب التجاوز"],
  compromise: [
    "Le compromis à accepter",
    "The compromise to accept",
    "التنازل الذي قد تتقبله",
  ],
  personalized: ["Selon tes envies", "For your preferences", "وفق تفضيلاتك"],
  noPersonalization: [
    "Ces préférences ne sont pas suffisamment documentées dans les avis pour les rapprocher de l’anime.",
    "The reviews do not document these preferences well enough for a tailored recommendation.",
    "لا تتناول الآراء هذه التفضيلات بما يكفي لتقديم توصية مخصصة.",
  ],
  missing: [
    "Les avis ne documentent pas suffisamment cet aspect.",
    "The reviews do not provide enough evidence for this aspect.",
    "لا توفر الآراء أدلة كافية عن هذا الجانب.",
  ],
  insufficient: [
    "Il manque des avis distincts et exploitables. Aucun consensus ni recommandation n’est fabriqué.",
    "More distinct, usable reviews are needed. No consensus or recommendation is fabricated.",
    "نحتاج إلى آراء مستقلة قابلة للتحليل. لن يُختلق إجماع أو توصية.",
  ],
  extractive: [
    "Lecture locale limitée : ce modèle sélectionne des extraits, mais ne rédige pas une critique argumentée. Les profils, le débat et le verdict restent ouverts.",
    "Limited local reading: this model selects excerpts but does not write an argued critique. Profiles, debate and verdict remain open.",
    "قراءة محلية محدودة: يختار هذا النموذج مقتطفات ولا يكتب نقدًا استدلاليًا. تبقى ملفات المشاهدين والنقاش والحكم دون حسم.",
  ],
  small_sample: [
    "Petit échantillon : moins de dix avis.",
    "Small sample: fewer than ten reviews.",
    "عينة صغيرة: أقل من عشرة آراء.",
  ],
  single_source: [
    "Les avis proviennent d’une seule plateforme.",
    "The reviews come from one platform.",
    "الآراء من منصة واحدة.",
  ],
  paged_sample: [
    "Première page récupérée, non représentative de tous les spectateurs.",
    "First fetched page, not representative of all viewers.",
    "أول صفحة مسترجعة لا تمثل جميع المشاهدين.",
  ],
  truncated_text: [
    "Certains textes sont des extraits tronqués.",
    "Some texts are truncated excerpts.",
    "بعض النصوص مقتطفات مبتورة.",
  ],
  unknown_spoilers: [
    "Le marquage des spoilers est incomplet.",
    "Spoiler labels are incomplete.",
    "وسوم حرق الأحداث غير مكتملة.",
  ],
  limited_method: [
    "Méthode locale extractive, sans rédaction générative.",
    "Local extractive method, without generative writing.",
    "منهج استخراجي محلي دون كتابة توليدية.",
  ],
  few_authors: [
    "Moins de trois auteurs identifiables.",
    "Fewer than three identifiable authors.",
    "أقل من ثلاثة كتّاب يمكن تمييزهم.",
  ],
  dedup: ["Doublons écartés", "Duplicates excluded", "التكرارات المستبعدة"],
  excluded: [
    "Spoilers identifiés écartés",
    "Identified spoilers excluded",
    "آراء حارقة مستبعدة",
  ],
  important: [
    "Un enjeu pour le choix",
    "A decision-relevant point",
    "نقطة مؤثرة في القرار",
  ],
  generated: [
    "Interprétation assistée par IA · sources vérifiables ci-dessous",
    "AI-assisted interpretation · verifiable sources below",
    "قراءة بمساعدة الذكاء الاصطناعي · مصادر قابلة للتحقق أدناه",
  ],
  methodology: [
    "Le verdict croise les arguments majeurs, leurs réserves et les recommandations explicites de la source. La priorité exige un soutien favorable documenté et une confiance modérée. Les notes et la popularité ne décident pas du verdict. La confiance reste plafonnée car l’échantillon est paginé.",
    "The verdict combines major arguments, caveats and explicit source recommendations. Priority requires documented positive support and moderate confidence. Ratings and popularity do not determine the verdict. Confidence is capped because the sample is paginated.",
    "يجمع الحكم بين الحجج الرئيسية والتحفظات والتوصيات الصريحة للمصدر. تتطلب الأولوية دعمًا إيجابيًا موثقًا وثقة متوسطة. لا تحدد الدرجات أو الشعبية الحكم، وتبقى الثقة محدودة لأن العينة من صفحة واحدة.",
  ],
} satisfies Record<string, [string, string, string]>;
export function editorialCopy(locale: Locale) {
  const index = { fr: 0, en: 1, ar: 2 }[locale];
  return (key: keyof typeof messages) => messages[key][index];
}
export type EditorialCopy = ReturnType<typeof editorialCopy>;
