/**
 * DPM Academy — authored curriculum (REFERENCE CONTENT, not user data).
 *
 * Single source of truth for the 22 modules, seeded into `AcademyModule` and
 * used by the client for display. Progress/rewards are NEVER derived from this
 * file — they come from real `LearningEvent`s (see server/learningEvents.ts).
 *
 * Ported from the Claude Design prototype (`academy-store.jsx`), corrected for
 * production: real event-type validation, full FR/EN, no seeded progress.
 */

export type AcademyLevelId = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type AcademyActionKind = "store" | "soft" | "leah";

/** Prototype "verb" -> real LearningEvent type used for validation. */
export const VERB_TO_EVENT: Record<string, string> = {
  "task-created": "task.created",
  "habit-checked": "habit.checked",
  "goal-created": "goal.created",
  "goal-linked": "goal.linked",
  "event-created": "calendar.event_created",
  "rule-created": "automation.created",
  "journal-quick": "journal.quick_created",
  "journal-evening": "journal.evening_created",
  "journal-weekly": "journal.weekly_review_created",
};

export const XP_BY_LEVEL: Record<AcademyLevelId, number> = {
  BEGINNER: 40,
  INTERMEDIATE: 70,
  ADVANCED: 110,
};

export interface AcademyPathDef {
  id: string;
  icon: string;
  hsl: string;
}
export const ACADEMY_PATHS: AcademyPathDef[] = [
  { id: "tasks", icon: "CheckSquare", hsl: "263 70% 62%" },
  { id: "calendar", icon: "Calendar", hsl: "217 91% 60%" },
  { id: "habits", icon: "Flame", hsl: "20 90% 55%" },
  { id: "goals", icon: "Target", hsl: "330 80% 60%" },
  { id: "journal", icon: "Pen", hsl: "168 62% 45%" },
  { id: "leah", icon: "Sparkles", hsl: "280 65% 62%" },
  { id: "planning", icon: "Sunrise", hsl: "38 92% 55%" },
  { id: "automations", icon: "Shield", hsl: "142 70% 45%" },
  { id: "collaboration", icon: "Users", hsl: "199 89% 55%" },
  { id: "sync", icon: "Refresh", hsl: "199 89% 55%" },
  { id: "music", icon: "Music", hsl: "142 70% 50%" },
  { id: "devices", icon: "Smartphone", hsl: "215 15% 60%" },
  { id: "settings", icon: "Settings", hsl: "215 15% 60%" },
];

export interface AcademyBadgeDef {
  id: string;
  icon: string;
  hsl: string;
}
export const ACADEMY_BADGES: AcademyBadgeDef[] = [
  { id: "task-starter", icon: "CheckSquare", hsl: "263 70% 62%" },
  { id: "habit-builder", icon: "Flame", hsl: "20 90% 55%" },
  { id: "reflective-planner", icon: "Pen", hsl: "168 62% 45%" },
  { id: "goal-architect", icon: "Target", hsl: "330 80% 60%" },
  { id: "leah-explorer", icon: "Sparkles", hsl: "280 65% 62%" },
  { id: "calendar-planner", icon: "Calendar", hsl: "217 91% 60%" },
  { id: "weekly-reviewer", icon: "Layers", hsl: "199 89% 55%" },
  { id: "automation-rookie", icon: "Shield", hsl: "142 70% 45%" },
  { id: "deep-work-builder", icon: "Rocket", hsl: "38 92% 55%" },
  { id: "dpm-master", icon: "Trophy", hsl: "45 92% 55%" },
];

export interface AcademyModuleDef {
  slug: string;
  path: string;
  level: AcademyLevelId;
  order: number;
  durationMinutes: number;
  badgeId: string | null;
  actionKind: AcademyActionKind;
  /** null for soft/leah modules; else the real LearningEvent type. */
  requiredActionType: string | null;
  actionRoute: string | null;
  actionLabel: { en: string; fr: string };
  title: { en: string; fr: string };
  summary: { en: string; fr: string };
  steps: { en: string; fr: string }[];
  question: { en: string; fr: string; options: { en: string; fr: string }[]; answer: number };
}

const m = (d: AcademyModuleDef) => d;

export const ACADEMY_MODULES: AcademyModuleDef[] = [
  // ===== BEGINNER =====
  m({
    slug: "task-create", path: "tasks", level: "BEGINNER", order: 1, durationMinutes: 3, badgeId: "task-starter",
    actionKind: "store", requiredActionType: "task.created", actionRoute: "tasks",
    actionLabel: { en: "Create a task", fr: "Créer une tâche" },
    title: { en: "Create your first task", fr: "Créez votre première tâche" },
    summary: { en: "A task is anything you want to get done. Capturing it frees your mind and lets DPM schedule, prioritize and remind you.", fr: "Une tâche, c'est tout ce que vous voulez accomplir. La capturer libère votre esprit et laisse DPM la planifier, la prioriser et vous la rappeler." },
    steps: [
      { en: "Open the New task dialog", fr: "Ouvrez la fenêtre Nouvelle tâche" },
      { en: "Give it a clear, verb-first name", fr: "Donnez-lui un nom clair commençant par un verbe" },
      { en: "Set a duration and priority", fr: "Définissez une durée et une priorité" },
      { en: "Save — it lands in your inbox", fr: "Enregistrez — elle arrive dans votre boîte" },
    ],
    question: { en: "What makes a good task name?", fr: "Qu'est-ce qu'un bon nom de tâche ?", options: [{ en: "A vague topic", fr: "Un sujet vague" }, { en: "A clear action verb", fr: "Un verbe d'action clair" }, { en: "Just a date", fr: "Juste une date" }], answer: 1 },
  }),
  m({
    slug: "plan-day", path: "planning", level: "BEGINNER", order: 2, durationMinutes: 4, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "daily-planning",
    actionLabel: { en: "Open Daily planning", fr: "Ouvrir la Planification" },
    title: { en: "Plan your day", fr: "Planifiez votre journée" },
    summary: { en: "Daily planning turns a pile of tasks into a realistic sequence. Pick a few priorities, place them, and leave breathing room.", fr: "La planification transforme un tas de tâches en une séquence réaliste. Choisissez quelques priorités, placez-les et gardez de la marge." },
    steps: [
      { en: "Open Daily planning", fr: "Ouvrez la Planification" },
      { en: "Review your suggested workload", fr: "Regardez la charge suggérée" },
      { en: "Drag 2–3 priorities into the day", fr: "Glissez 2–3 priorités dans la journée" },
      { en: "Keep a buffer — don't fill every hour", fr: "Gardez un tampon — ne remplissez pas chaque heure" },
    ],
    question: { en: "A realistic day plan…", fr: "Un plan de journée réaliste…", options: [{ en: "Fills every minute", fr: "Remplit chaque minute" }, { en: "Leaves buffer for the unexpected", fr: "Laisse de la marge pour l'imprévu" }, { en: "Ignores priorities", fr: "Ignore les priorités" }], answer: 1 },
  }),
  m({
    slug: "habit-create", path: "habits", level: "BEGINNER", order: 3, durationMinutes: 3, badgeId: "habit-builder",
    actionKind: "store", requiredActionType: "habit.checked", actionRoute: "habits",
    actionLabel: { en: "Create & check a habit", fr: "Créer et cocher une habitude" },
    title: { en: "Create a habit", fr: "Créez une habitude" },
    summary: { en: "A habit is a small action you repeat. Keep it tiny at first — consistency beats intensity. Check it off to start your streak.", fr: "Une habitude est une petite action répétée. Gardez-la minuscule au début — la régularité l'emporte sur l'intensité. Cochez-la pour lancer votre série." },
    steps: [
      { en: "Open Habits", fr: "Ouvrez les Habitudes" },
      { en: "Add a habit with an honest cadence", fr: "Ajoutez une habitude à une cadence honnête" },
      { en: "Make it small enough to never skip", fr: "Rendez-la assez petite pour ne jamais la sauter" },
      { en: "Check it off today", fr: "Cochez-la aujourd'hui" },
    ],
    question: { en: "The best first habit is…", fr: "La meilleure première habitude est…", options: [{ en: "Ambitious and hard", fr: "Ambitieuse et difficile" }, { en: "Small and repeatable", fr: "Petite et répétable" }, { en: "Vague", fr: "Vague" }], answer: 1 },
  }),
  m({
    slug: "journal-quick", path: "journal", level: "BEGINNER", order: 4, durationMinutes: 2, badgeId: "reflective-planner",
    actionKind: "store", requiredActionType: "journal.quick_created", actionRoute: "journal",
    actionLabel: { en: "Write an entry", fr: "Écrire une entrée" },
    title: { en: "Write a quick journal entry", fr: "Écrivez une note de journal rapide" },
    summary: { en: "A quick entry captures a thought, a mood or a moment. No pressure, no streak — just a line that helps you notice patterns later.", fr: "Une note rapide capture une pensée, une humeur ou un moment. Sans pression, sans série — juste une ligne pour repérer des schémas plus tard." },
    steps: [
      { en: "Open the Journal", fr: "Ouvrez le Journal" },
      { en: "Tap Quick entry", fr: "Touchez Note rapide" },
      { en: "Write one honest line", fr: "Écrivez une ligne honnête" },
      { en: "Add a mood if you like", fr: "Ajoutez une humeur si vous voulez" },
    ],
    question: { en: "A journal entry should be…", fr: "Une note de journal devrait être…", options: [{ en: "Long and perfect", fr: "Longue et parfaite" }, { en: "Honest, even if short", fr: "Honnête, même courte" }, { en: "Skipped when busy", fr: "Sautée quand on est occupé" }], answer: 1 },
  }),
  m({
    slug: "home-understand", path: "settings", level: "BEGINNER", order: 5, durationMinutes: 3, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "home",
    actionLabel: { en: "Open Home", fr: "Ouvrir l'Accueil" },
    title: { en: "Understand your Home", fr: "Comprenez votre Accueil" },
    summary: { en: "The Home surfaces your day: workload, current task, upcoming events and gentle advice from Leah. Everything else is one click away.", fr: "L'Accueil montre votre journée : charge, tâche en cours, événements à venir et conseils doux de Leah. Tout le reste est à un clic." },
    steps: [
      { en: "Open Home", fr: "Ouvrez l'Accueil" },
      { en: "Read the day overview", fr: "Lisez l'aperçu du jour" },
      { en: "Find your current task", fr: "Trouvez votre tâche en cours" },
      { en: "Notice the widgets you can customize", fr: "Repérez les widgets personnalisables" },
    ],
    question: { en: "The Home is best used to…", fr: "L'Accueil sert surtout à…", options: [{ en: "Store files", fr: "Stocker des fichiers" }, { en: "See your day at a glance", fr: "Voir votre journée d'un coup d'œil" }, { en: "Chat with friends", fr: "Discuter avec des amis" }], answer: 1 },
  }),
  m({
    slug: "leah-suggestion", path: "leah", level: "BEGINNER", order: 6, durationMinutes: 3, badgeId: "leah-explorer",
    actionKind: "leah", requiredActionType: null, actionRoute: null,
    actionLabel: { en: "Consider Leah's suggestion", fr: "Considérer la suggestion de Leah" },
    title: { en: "Ask Leah for a suggestion", fr: "Demandez une suggestion à Leah" },
    summary: { en: "Leah reads your context and offers a next best step. The skill isn't obeying — it's making a conscious call each time.", fr: "Leah lit votre contexte et propose la meilleure prochaine étape. Le vrai savoir-faire n'est pas d'obéir, mais de choisir consciemment à chaque fois." },
    steps: [
      { en: "Read Leah's suggestion", fr: "Lisez la suggestion de Leah" },
      { en: "Weigh whether it fits today", fr: "Évaluez si elle convient aujourd'hui" },
      { en: "Accept it, or consciously decline", fr: "Acceptez, ou déclinez consciemment" },
      { en: "Notice: you stayed in control", fr: "Constatez : vous gardez le contrôle" },
    ],
    question: { en: "The right way to use Leah is to…", fr: "La bonne façon d'utiliser Leah est de…", options: [{ en: "Always obey blindly", fr: "Toujours obéir aveuglément" }, { en: "Decide consciously each time", fr: "Décider consciemment à chaque fois" }, { en: "Ignore it entirely", fr: "L'ignorer complètement" }], answer: 1 },
  }),
  m({
    slug: "goal-create", path: "goals", level: "BEGINNER", order: 7, durationMinutes: 4, badgeId: "goal-architect",
    actionKind: "store", requiredActionType: "goal.created", actionRoute: "goals",
    actionLabel: { en: "Create a goal", fr: "Créer un objectif" },
    title: { en: "Set a simple goal", fr: "Fixez un objectif simple" },
    summary: { en: "Goals are the 'why' behind your tasks and habits. Keep your first one simple and measurable — you can refine it anytime.", fr: "Les objectifs sont le « pourquoi » de vos tâches et habitudes. Gardez le premier simple et mesurable — vous pourrez l'affiner à tout moment." },
    steps: [
      { en: "Open Goals", fr: "Ouvrez les Objectifs" },
      { en: "Name one outcome you care about", fr: "Nommez un résultat qui compte pour vous" },
      { en: "Give it a measurable target", fr: "Donnez-lui une cible mesurable" },
      { en: "Save it", fr: "Enregistrez-le" },
    ],
    question: { en: "A good goal is…", fr: "Un bon objectif est…", options: [{ en: "Impossible to measure", fr: "Impossible à mesurer" }, { en: "Measurable and meaningful", fr: "Mesurable et significatif" }, { en: "A daily chore", fr: "Une corvée quotidienne" }], answer: 1 },
  }),

  // ===== INTERMEDIATE =====
  m({
    slug: "link-everything", path: "goals", level: "INTERMEDIATE", order: 1, durationMinutes: 5, badgeId: null,
    actionKind: "store", requiredActionType: "goal.linked", actionRoute: "goals",
    actionLabel: { en: "Link a goal", fr: "Lier un objectif" },
    title: { en: "Link tasks, goals & habits", fr: "Reliez tâches, objectifs et habitudes" },
    summary: { en: "When a task or habit is linked to a goal, finishing it moves the goal forward automatically. That's how daily action adds up.", fr: "Quand une tâche ou une habitude est liée à un objectif, la terminer fait avancer l'objectif automatiquement. C'est ainsi que l'action quotidienne compte double." },
    steps: [
      { en: "Open a goal", fr: "Ouvrez un objectif" },
      { en: "Link an existing habit or task to it", fr: "Liez-y une habitude ou une tâche existante" },
      { en: "Notice the progress connection", fr: "Observez la connexion de progression" },
      { en: "Repeat for one more goal", fr: "Répétez pour un autre objectif" },
    ],
    question: { en: "Linking a habit to a goal means…", fr: "Lier une habitude à un objectif signifie…", options: [{ en: "Nothing changes", fr: "Rien ne change" }, { en: "Progress flows automatically", fr: "La progression circule automatiquement" }, { en: "The goal is deleted", fr: "L'objectif est supprimé" }], answer: 1 },
  }),
  m({
    slug: "weekly-review", path: "journal", level: "INTERMEDIATE", order: 2, durationMinutes: 6, badgeId: "weekly-reviewer",
    actionKind: "store", requiredActionType: "journal.weekly_review_created", actionRoute: "journal",
    actionLabel: { en: "Do a weekly review", fr: "Faire une revue de semaine" },
    title: { en: "Run a weekly review", fr: "Faites une revue de semaine" },
    summary: { en: "The weekly review is the highest-leverage 6 minutes in your week. It turns a blur of days into insight and a clear next step.", fr: "La revue de semaine, ce sont les 6 minutes les plus rentables de votre semaine. Elle transforme un flou de journées en clarté et une prochaine étape nette." },
    steps: [
      { en: "Open the Journal", fr: "Ouvrez le Journal" },
      { en: "Start a Week review", fr: "Commencez une Revue de semaine" },
      { en: "Answer honestly — proud of, drained by, simplify", fr: "Répondez honnêtement — fierté, épuisement, à simplifier" },
      { en: "Name one next small step", fr: "Nommez un prochain petit pas" },
    ],
    question: { en: "The weekly review helps you…", fr: "La revue de semaine vous aide à…", options: [{ en: "Feel guilty", fr: "Culpabiliser" }, { en: "See patterns and adjust", fr: "Voir des schémas et ajuster" }, { en: "Do more busywork", fr: "Faire plus de tâches inutiles" }], answer: 1 },
  }),
  m({
    slug: "calendar-effective", path: "calendar", level: "INTERMEDIATE", order: 3, durationMinutes: 5, badgeId: "calendar-planner",
    actionKind: "store", requiredActionType: "calendar.event_created", actionRoute: "calendar",
    actionLabel: { en: "Schedule on the calendar", fr: "Planifier sur le calendrier" },
    title: { en: "Use the calendar effectively", fr: "Utilisez le calendrier efficacement" },
    summary: { en: "Scheduling a task turns intention into commitment. Drag it onto the calendar, size the block honestly, and protect it.", fr: "Planifier une tâche transforme l'intention en engagement. Glissez-la sur le calendrier, dimensionnez le bloc honnêtement, et protégez-le." },
    steps: [
      { en: "Open the Calendar", fr: "Ouvrez le Calendrier" },
      { en: "Drag an unscheduled task onto a slot", fr: "Glissez une tâche non planifiée sur un créneau" },
      { en: "Size the block to the real effort", fr: "Dimensionnez le bloc selon l'effort réel" },
      { en: "Leave space between blocks", fr: "Laissez de l'espace entre les blocs" },
    ],
    question: { en: "Scheduling a task…", fr: "Planifier une tâche…", options: [{ en: "Guarantees nothing", fr: "Ne garantit rien" }, { en: "Turns intention into commitment", fr: "Transforme l'intention en engagement" }, { en: "Wastes time", fr: "Perd du temps" }], answer: 1 },
  }),
  m({
    slug: "reschedule", path: "planning", level: "INTERMEDIATE", order: 4, durationMinutes: 4, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "daily-planning",
    actionLabel: { en: "Try rescheduling", fr: "Essayer de reporter" },
    title: { en: "Reschedule without guilt", fr: "Reportez sans culpabilité" },
    summary: { en: "Rescheduling is a healthy, normal part of planning. DPM makes it a two-second drag — no shame, no lost work.", fr: "Reporter fait partie d'une planification saine et normale. DPM en fait un glisser de deux secondes — sans honte, sans travail perdu." },
    steps: [
      { en: "Find a task that didn't fit today", fr: "Trouvez une tâche qui n'a pas tenu aujourd'hui" },
      { en: "Move it to a realistic day", fr: "Déplacez-la vers un jour réaliste" },
      { en: "Notice: nothing is lost", fr: "Constatez : rien n'est perdu" },
      { en: "Adjust your plan kindly", fr: "Ajustez votre plan avec bienveillance" },
    ],
    question: { en: "Rescheduling a task is…", fr: "Reporter une tâche est…", options: [{ en: "A personal failure", fr: "Un échec personnel" }, { en: "A normal part of planning", fr: "Une partie normale de la planification" }, { en: "Never allowed", fr: "Jamais permis" }], answer: 1 },
  }),
  m({
    slug: "customize-dashboard", path: "settings", level: "INTERMEDIATE", order: 5, durationMinutes: 4, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "home",
    actionLabel: { en: "Customize your Home", fr: "Personnaliser votre Accueil" },
    title: { en: "Personalize your dashboard", fr: "Personnalisez votre tableau de bord" },
    summary: { en: "Your Home and dashboard are modular. Show the widgets you use, hide the rest, and reorder them to match how you think.", fr: "Votre Accueil et votre tableau de bord sont modulaires. Affichez les widgets utiles, cachez le reste, et réorganisez-les selon votre façon de penser." },
    steps: [
      { en: "Open Home", fr: "Ouvrez l'Accueil" },
      { en: "Enter Customize", fr: "Entrez dans Personnaliser" },
      { en: "Toggle widgets on or off", fr: "Activez ou désactivez des widgets" },
      { en: "Reorder them to fit your flow", fr: "Réorganisez-les selon votre flux" },
    ],
    question: { en: "A good dashboard…", fr: "Un bon tableau de bord…", options: [{ en: "Shows everything possible", fr: "Montre tout le possible" }, { en: "Shows what you actually use", fr: "Montre ce que vous utilisez vraiment" }, { en: "Can't be changed", fr: "Ne peut pas changer" }], answer: 1 },
  }),
  m({
    slug: "use-reminders", path: "settings", level: "INTERMEDIATE", order: 6, durationMinutes: 3, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "notifications",
    actionLabel: { en: "Set up reminders", fr: "Configurer les rappels" },
    title: { en: "Use reminders well", fr: "Utilisez bien les rappels" },
    summary: { en: "Reminders carry the load of remembering so you don't have to. Use them for time-sensitive things and let go of the mental tab.", fr: "Les rappels portent la charge de se souvenir à votre place. Utilisez-les pour ce qui est urgent et lâchez la charge mentale." },
    steps: [
      { en: "Open Notifications settings", fr: "Ouvrez les réglages de Notifications" },
      { en: "Turn on a reminder that helps", fr: "Activez un rappel utile" },
      { en: "Pick a time that fits your rhythm", fr: "Choisissez une heure qui suit votre rythme" },
      { en: "Trust it to nudge you", fr: "Faites-lui confiance pour vous relancer" },
    ],
    question: { en: "Reminders are best for…", fr: "Les rappels sont parfaits pour…", options: [{ en: "Everything, constantly", fr: "Tout, constamment" }, { en: "Time-sensitive things", fr: "Ce qui est urgent" }, { en: "Nothing", fr: "Rien" }], answer: 1 },
  }),
  m({
    slug: "leah-planning", path: "leah", level: "INTERMEDIATE", order: 7, durationMinutes: 5, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "ai-planning",
    actionLabel: { en: "Plan with Leah", fr: "Planifier avec Leah" },
    title: { en: "Improve your plan with Leah", fr: "Améliorez votre plan avec Leah" },
    summary: { en: "Leah can spot an overloaded day and propose a gentler shape. You stay the editor: accept the moves that help, skip the rest.", fr: "Leah repère une journée surchargée et propose une forme plus douce. Vous restez l'éditeur : acceptez ce qui aide, ignorez le reste." },
    steps: [
      { en: "Open AI Planning", fr: "Ouvrez la Planification IA" },
      { en: "Ask Leah to balance your day", fr: "Demandez à Leah d'équilibrer votre journée" },
      { en: "Review the proposed changes", fr: "Revoyez les changements proposés" },
      { en: "Accept consciously, or adjust", fr: "Acceptez consciemment, ou ajustez" },
    ],
    question: { en: "When Leah rebalances your day…", fr: "Quand Leah rééquilibre votre journée…", options: [{ en: "You lose control", fr: "Vous perdez le contrôle" }, { en: "You stay the editor", fr: "Vous restez l'éditeur" }, { en: "It's final", fr: "C'est définitif" }], answer: 1 },
  }),

  // ===== ADVANCED =====
  m({
    slug: "ai-planning", path: "planning", level: "ADVANCED", order: 1, durationMinutes: 7, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "ai-planning",
    actionLabel: { en: "Generate a plan", fr: "Générer un plan" },
    title: { en: "Master AI Planning", fr: "Maîtrisez la Planification IA" },
    summary: { en: "AI Planning drafts a full schedule from your tasks, energy and working hours. Treat it as a first draft you refine — powerful, not magic.", fr: "La Planification IA ébauche un emploi du temps complet à partir de vos tâches, votre énergie et vos horaires. Voyez-la comme un premier jet à affiner — puissante, pas magique." },
    steps: [
      { en: "Open AI Planning", fr: "Ouvrez la Planification IA" },
      { en: "Set your constraints and energy profile", fr: "Définissez vos contraintes et votre profil d'énergie" },
      { en: "Generate a draft week", fr: "Générez une semaine brouillon" },
      { en: "Refine and commit the parts that fit", fr: "Affinez et validez ce qui convient" },
    ],
    question: { en: "An AI-generated plan is…", fr: "Un plan généré par l'IA est…", options: [{ en: "Untouchable", fr: "Intouchable" }, { en: "A first draft you refine", fr: "Un premier jet à affiner" }, { en: "Always wrong", fr: "Toujours faux" }], answer: 1 },
  }),
  m({
    slug: "automations", path: "automations", level: "ADVANCED", order: 2, durationMinutes: 6, badgeId: "automation-rookie",
    actionKind: "store", requiredActionType: "automation.created", actionRoute: "automations",
    actionLabel: { en: "Create a rule", fr: "Créer une règle" },
    title: { en: "Build an automation", fr: "Créez une automatisation" },
    summary: { en: "An automation is a rule: when X happens, do Y. Start simple — a focus block, a lunch break, a buffer between meetings.", fr: "Une automatisation est une règle : quand X arrive, faire Y. Commencez simple — un bloc focus, une pause déjeuner, un tampon entre réunions." },
    steps: [
      { en: "Open Automations", fr: "Ouvrez les Automatisations" },
      { en: "Create a simple rule", fr: "Créez une règle simple" },
      { en: "Pick a trigger and an action", fr: "Choisissez un déclencheur et une action" },
      { en: "Turn it on and let it work", fr: "Activez-la et laissez-la agir" },
    ],
    question: { en: "An automation rule is…", fr: "Une règle d'automatisation est…", options: [{ en: "When X, do Y", fr: "Quand X, faire Y" }, { en: "A to-do list", fr: "Une liste de tâches" }, { en: "A calendar event", fr: "Un événement de calendrier" }], answer: 0 },
  }),
  m({
    slug: "collaboration", path: "collaboration", level: "ADVANCED", order: 3, durationMinutes: 5, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "collaboration",
    actionLabel: { en: "Open Collaboration", fr: "Ouvrir la Collaboration" },
    title: { en: "Collaborate in a space", fr: "Collaborez dans un espace" },
    summary: { en: "Spaces keep work, personal and shared contexts separate. Share one to plan with a team or partner while keeping the rest private.", fr: "Les espaces gardent séparés les contextes travail, perso et partagé. Partagez-en un pour planifier à plusieurs tout en gardant le reste privé." },
    steps: [
      { en: "Open Collaboration", fr: "Ouvrez la Collaboration" },
      { en: "Create or open a shared space", fr: "Créez ou ouvrez un espace partagé" },
      { en: "Invite someone", fr: "Invitez quelqu'un" },
      { en: "Notice your other spaces stay private", fr: "Constatez que vos autres espaces restent privés" },
    ],
    question: { en: "Shared spaces let you…", fr: "Les espaces partagés vous permettent de…", options: [{ en: "Mix everything together", fr: "Tout mélanger" }, { en: "Keep contexts separate", fr: "Garder les contextes séparés" }, { en: "Delete your data", fr: "Supprimer vos données" }], answer: 1 },
  }),
  m({
    slug: "sync-calendar", path: "sync", level: "ADVANCED", order: 4, durationMinutes: 5, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "sync",
    actionLabel: { en: "Open Sync Center", fr: "Ouvrir le Centre de sync" },
    title: { en: "Sync your calendars", fr: "Synchronisez vos calendriers" },
    summary: { en: "Syncing brings your existing events into DPM so nothing collides. Two-way sync keeps both sides current automatically.", fr: "La synchronisation importe vos événements existants dans DPM pour éviter les collisions. La sync bidirectionnelle garde les deux côtés à jour automatiquement." },
    steps: [
      { en: "Open Sync Center", fr: "Ouvrez le Centre de synchronisation" },
      { en: "Connect a calendar provider", fr: "Connectez un fournisseur de calendrier" },
      { en: "Choose which calendars to show", fr: "Choisissez les calendriers à afficher" },
      { en: "Let two-way sync keep it current", fr: "Laissez la sync bidirectionnelle tout tenir à jour" },
    ],
    question: { en: "Calendar sync gives you…", fr: "La synchronisation vous donne…", options: [{ en: "Two conflicting schedules", fr: "Deux agendas en conflit" }, { en: "One source of truth", fr: "Une source de vérité unique" }, { en: "More manual work", fr: "Plus de travail manuel" }], answer: 1 },
  }),
  m({
    slug: "templates", path: "planning", level: "ADVANCED", order: 5, durationMinutes: 5, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "ai-planning",
    actionLabel: { en: "Explore templates", fr: "Explorer les modèles" },
    title: { en: "Use advanced templates", fr: "Utilisez des modèles avancés" },
    summary: { en: "Templates capture a repeatable structure — a project kickoff, an ideal week, a review ritual — so you set it up once and reuse forever.", fr: "Les modèles capturent une structure répétable — lancement de projet, semaine idéale, rituel de revue — pour la configurer une fois et la réutiliser." },
    steps: [
      { en: "Find a structure you repeat", fr: "Trouvez une structure que vous répétez" },
      { en: "Save it as a template", fr: "Enregistrez-la comme modèle" },
      { en: "Apply it to a new week or project", fr: "Appliquez-la à une semaine ou un projet" },
      { en: "Tweak per use", fr: "Ajustez à chaque usage" },
    ],
    question: { en: "Templates save you from…", fr: "Les modèles vous évitent de…", options: [{ en: "Ever planning", fr: "Planifier tout court" }, { en: "Rebuilding the same thing", fr: "Reconstruire la même chose" }, { en: "Using the calendar", fr: "Utiliser le calendrier" }], answer: 1 },
  }),
  m({
    slug: "analytics", path: "settings", level: "ADVANCED", order: 6, durationMinutes: 5, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "dashboard",
    actionLabel: { en: "Open Analytics", fr: "Ouvrir les Analyses" },
    title: { en: "Read your productivity analytics", fr: "Lisez vos analyses de productivité" },
    summary: { en: "Analytics reveal where your time and energy actually go. Use them to make one kind adjustment — not to judge yourself.", fr: "Les analyses révèlent où passent vraiment votre temps et votre énergie. Utilisez-les pour un ajustement bienveillant — pas pour vous juger." },
    steps: [
      { en: "Open the Dashboard", fr: "Ouvrez le Tableau de bord" },
      { en: "Read your focus and energy trends", fr: "Lisez vos tendances de focus et d'énergie" },
      { en: "Spot one honest pattern", fr: "Repérez un schéma honnête" },
      { en: "Choose one gentle adjustment", fr: "Choisissez un ajustement doux" },
    ],
    question: { en: "Your analytics are…", fr: "Vos analyses sont…", options: [{ en: "A scoreboard to win", fr: "Un tableau de score à gagner" }, { en: "A mirror to learn from", fr: "Un miroir pour apprendre" }, { en: "Meaningless", fr: "Sans intérêt" }], answer: 1 },
  }),
  m({
    slug: "full-system", path: "goals", level: "ADVANCED", order: 7, durationMinutes: 8, badgeId: "deep-work-builder",
    actionKind: "store", requiredActionType: "goal.linked", actionRoute: "goals",
    actionLabel: { en: "Wire the loop", fr: "Câbler la boucle" },
    title: { en: "The complete system", fr: "Le système complet" },
    summary: { en: "The full DPM loop: a goal sets direction, habits build momentum, tasks make it real, and the journal closes the loop with reflection.", fr: "La boucle DPM complète : un objectif donne la direction, les habitudes créent l'élan, les tâches concrétisent, et le journal boucle avec la réflexion." },
    steps: [
      { en: "Pick one meaningful goal", fr: "Choisissez un objectif qui compte" },
      { en: "Attach a habit that serves it", fr: "Rattachez une habitude qui le sert" },
      { en: "Break it into tasks on the calendar", fr: "Découpez-le en tâches sur le calendrier" },
      { en: "Reflect on it in your journal", fr: "Réfléchissez-y dans votre journal" },
    ],
    question: { en: "The complete loop ends with…", fr: "La boucle complète se termine par…", options: [{ en: "Reflection in the journal", fr: "La réflexion dans le journal" }, { en: "Deleting the goal", fr: "Supprimer l'objectif" }, { en: "Ignoring results", fr: "Ignorer les résultats" }], answer: 0 },
  }),
  m({
    slug: "leah-weekly-opt", path: "leah", level: "ADVANCED", order: 8, durationMinutes: 6, badgeId: null,
    actionKind: "soft", requiredActionType: null, actionRoute: "ai-planning",
    actionLabel: { en: "Optimize with Leah", fr: "Optimiser avec Leah" },
    title: { en: "Weekly optimization with Leah", fr: "Optimisation hebdo avec Leah" },
    summary: { en: "Leah combines your review, energy trends and goals to propose a stronger next week. It's the capstone habit of a DPM power user.", fr: "Leah combine votre revue, vos tendances d'énergie et vos objectifs pour proposer une meilleure semaine. C'est l'habitude finale d'un utilisateur aguerri de DPM." },
    steps: [
      { en: "Finish your weekly review", fr: "Terminez votre revue de semaine" },
      { en: "Ask Leah to plan next week", fr: "Demandez à Leah de planifier la semaine prochaine" },
      { en: "Review her rebalanced draft", fr: "Revoyez son brouillon rééquilibré" },
      { en: "Commit the week you actually want", fr: "Validez la semaine que vous voulez vraiment" },
    ],
    question: { en: "Weekly optimization works best…", fr: "L'optimisation hebdo marche mieux…", options: [{ en: "Never", fr: "Jamais" }, { en: "Paired with your review", fr: "Associée à votre revue" }, { en: "Only once a year", fr: "Une fois par an" }], answer: 1 },
  }),
];

export const TOTAL_XP = ACADEMY_MODULES.reduce((s, mod) => s + XP_BY_LEVEL[mod.level], 0);
export const ACADEMY_MODULE_BY_SLUG = Object.fromEntries(ACADEMY_MODULES.map((mod) => [mod.slug, mod]));
