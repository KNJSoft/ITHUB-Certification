import { BadgeCriteriaType } from '../api/types';

export type BadgeCriteriaCategoryId =
  | 'evaluations'
  | 'precision'
  | 'challenge'
  | 'tracks'
  | 'consistency'
  | 'community'
  | 'prestige'
  | 'profile';

export interface BadgeCriteriaCategoryMeta {
  id: BadgeCriteriaCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface BadgeCriteriaDefinition {
  id: BadgeCriteriaType;
  category: BadgeCriteriaCategoryId;
  label: string;
  description: string;
  unit: string;
  defaultThreshold: number;
  maxRecommended?: number;
  isBinary?: boolean;
  formatRule: (threshold: number) => string;
}

export interface BadgeChallengePreset {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  criteria_type: BadgeCriteriaType;
  threshold_value: number;
  points_reward: number;
}

export const BADGE_CRITERIA_CATEGORIES: BadgeCriteriaCategoryMeta[] = [
  {
    id: 'evaluations',
    label: 'Évaluations & Parcours',
    shortLabel: 'Évaluations',
    description: 'Volume de tentatives, réussites, certifications et persévérance.',
  },
  {
    id: 'precision',
    label: 'Précision & Excellence',
    shortLabel: 'Précision',
    description: 'Scores parfaits, séries de victoires et taux de réussite.',
  },
  {
    id: 'challenge',
    label: 'Difficulté & Chrono',
    shortLabel: 'Défis',
    description: 'Niveaux difficiles, speedruns et marges de domination.',
  },
  {
    id: 'tracks',
    label: 'Spécialisations Tech',
    shortLabel: 'Tech',
    description: 'Polyvalence et maîtrise par domaine (Cloud, Cyber, Backend, IA…).',
  },
  {
    id: 'consistency',
    label: 'Régularité & Rythme',
    shortLabel: 'Régularité',
    description: 'Séries quotidiennes, horaires de session et ancienneté.',
  },
  {
    id: 'community',
    label: 'Communauté & Contribution',
    shortLabel: 'Communauté',
    description: 'Avis constructifs, votes de thèmes et formateurs validés.',
  },
  {
    id: 'prestige',
    label: 'Classement & Prestige',
    shortLabel: 'Prestige',
    description: 'Paliers de points, podiums mondiaux/nationaux et méta-badges.',
  },
  {
    id: 'profile',
    label: 'Profil & Identité',
    shortLabel: 'Profil',
    description: 'Complétion du profil, photo et pays vérifié.',
  },
];

const pl = (n: number, singular: string, plural: string) => (n > 1 ? plural : singular);

export const BADGE_CRITERIA_CATALOG: BadgeCriteriaDefinition[] = [
  // 1. Évaluations & Parcours (9)
  {
    id: 'attempts_count',
    category: 'evaluations',
    label: 'Tentatives complétées',
    description: 'Nombre total de soumissions de quiz effectuées.',
    unit: 'tentatives',
    defaultThreshold: 5,
    formatRule: (n) => `${n} ${pl(n, 'tentative de quiz', 'tentatives de quiz')}`,
  },
  {
    id: 'unique_quizzes_attempted',
    category: 'evaluations',
    label: 'Quiz distincts explorés',
    description: 'Nombre de quiz différents tentés au moins une fois.',
    unit: 'quiz',
    defaultThreshold: 5,
    formatRule: (n) => `${n} quiz distinct${n > 1 ? 's' : ''} exploré${n > 1 ? 's' : ''}`,
  },
  {
    id: 'quizzes_passed',
    category: 'evaluations',
    label: 'Quiz réussis',
    description: 'Nombre de quiz distincts validés au-dessus du seuil minimal.',
    unit: 'quiz',
    defaultThreshold: 3,
    formatRule: (n) => `${n} quiz réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'certifications_count',
    category: 'evaluations',
    label: 'Certifications obtenues',
    description: 'Nombre total d’attestations officielles décrochées.',
    unit: 'certifications',
    defaultThreshold: 3,
    formatRule: (n) => `${n} ${pl(n, 'certification', 'certifications')}`,
  },
  {
    id: 'quiz_sessions_completed',
    category: 'evaluations',
    label: 'Sessions chronométrées terminées',
    description: 'Nombre d’examens menés à terme dans le temps imparti.',
    unit: 'sessions',
    defaultThreshold: 5,
    formatRule: (n) => `${n} ${pl(n, 'session chronométrée', 'sessions chronométrées')}`,
  },
  {
    id: 'questions_answered_total',
    category: 'evaluations',
    label: 'Questions répondues au total',
    description: 'Cumul de toutes les questions auxquelles vous avez répondu.',
    unit: 'questions',
    defaultThreshold: 50,
    formatRule: (n) => `${n} ${pl(n, 'question répondue', 'questions répondues')}`,
  },
  {
    id: 'first_try_passes',
    category: 'evaluations',
    label: 'Réussites dès le 1er essai',
    description: 'Quiz validés directement lors de votre toute première tentative (Sniper).',
    unit: 'quiz',
    defaultThreshold: 3,
    formatRule: (n) => `${n} ${pl(n, 'réussite au 1er essai', 'réussites au 1er essai')}`,
  },
  {
    id: 'comeback_passes',
    category: 'evaluations',
    label: 'Réussites après un échec',
    description: 'Quiz réussis après avoir essuyé au moins un échec préalable (Persévérance).',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} ${pl(n, 'comeback réussi', 'comebacks réussis')}`,
  },
  {
    id: 'max_score_reached',
    category: 'evaluations',
    label: 'Meilleur score atteint (%)',
    description: 'Record personnel de score atteint sur un quiz.',
    unit: '%',
    defaultThreshold: 90,
    maxRecommended: 100,
    formatRule: (n) => `Record de score >= ${n}%`,
  },

  // 2. Précision & Excellence (7)
  {
    id: 'perfect_score',
    category: 'precision',
    label: 'Scores parfaits (100%)',
    description: 'Nombre de tentatives conclues avec 100 % de bonnes réponses.',
    unit: 'scores 100%',
    defaultThreshold: 1,
    formatRule: (n) => `${n} ${pl(n, 'score parfait (100%)', 'scores parfaits (100%)')}`,
  },
  {
    id: 'first_try_perfect',
    category: 'precision',
    label: '100% dès le 1er essai',
    description: 'Quiz bouclés à 100 % dès votre première tentative.',
    unit: 'quiz',
    defaultThreshold: 1,
    formatRule: (n) => `${n} ${pl(n, '100% au 1er essai', '100% au 1er essai')}`,
  },
  {
    id: 'score_90_plus',
    category: 'precision',
    label: 'Mentions Très Bien (>= 90%)',
    description: 'Nombre de tentatives avec un score d’au moins 90 %.',
    unit: 'tentatives',
    defaultThreshold: 5,
    formatRule: (n) => `${n} ${pl(n, 'score >= 90%', 'scores >= 90%')}`,
  },
  {
    id: 'score_80_plus',
    category: 'precision',
    label: 'Mentions Bien (>= 80%)',
    description: 'Nombre de tentatives avec un score d’au moins 80 %.',
    unit: 'tentatives',
    defaultThreshold: 5,
    formatRule: (n) => `${n} ${pl(n, 'score >= 80%', 'scores >= 80%')}`,
  },
  {
    id: 'win_streak',
    category: 'precision',
    label: 'Série de réussites consécutives',
    description: 'Plus longue suite de tentatives réussies sans aucun échec.',
    unit: 'réussites d’affilée',
    defaultThreshold: 3,
    formatRule: (n) => `Série de ${n} ${pl(n, 'réussite consécutive', 'réussites consécutives')}`,
  },
  {
    id: 'perfect_streak',
    category: 'precision',
    label: 'Série de 100% consécutifs',
    description: 'Suite de scores parfaits (100 %) obtenus coup sur coup.',
    unit: '100% d’affilée',
    defaultThreshold: 2,
    formatRule: (n) => `Série de ${n} ${pl(n, 'score 100% d’affilée', 'scores 100% d’affilée')}`,
  },
  {
    id: 'pass_rate_pct',
    category: 'precision',
    label: 'Taux de réussite global (%)',
    description: 'Pourcentage global de tentatives validées sur l’ensemble de votre parcours.',
    unit: '%',
    defaultThreshold: 80,
    maxRecommended: 100,
    formatRule: (n) => `Taux de réussite global >= ${n}%`,
  },

  // 3. Difficulté & Chrono (8)
  {
    id: 'easy_quizzes_passed',
    category: 'challenge',
    label: 'Quiz Faciles réussis',
    description: 'Nombre de quiz de difficulté Facile validés.',
    unit: 'quiz',
    defaultThreshold: 3,
    formatRule: (n) => `${n} quiz Facile${n > 1 ? 's' : ''} réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'medium_quizzes_passed',
    category: 'challenge',
    label: 'Quiz Moyens réussis',
    description: 'Nombre de quiz de difficulté Moyen validés.',
    unit: 'quiz',
    defaultThreshold: 3,
    formatRule: (n) => `${n} quiz Moyen${n > 1 ? 's' : ''} réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'hard_quizzes_passed',
    category: 'challenge',
    label: 'Quiz Difficiles réussis',
    description: 'Nombre de quiz de difficulté Difficile validés (Mode Élite).',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Difficile${n > 1 ? 's' : ''} réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'hard_perfect_scores',
    category: 'challenge',
    label: 'Scores 100% en niveau Difficile',
    description: 'Score parfait obtenu sur un quiz classé Difficile.',
    unit: 'exploits',
    defaultThreshold: 1,
    formatRule: (n) => `${n} score 100% en niveau Difficile`,
  },
  {
    id: 'speedrun_passes',
    category: 'challenge',
    label: 'Speedrun (< 50% du temps imparti)',
    description: 'Quiz validés en utilisant moins de la moitié du chrono autorisé.',
    unit: 'speedruns',
    defaultThreshold: 2,
    formatRule: (n) => `${n} ${pl(n, 'réussite Speedrun (<50% temps)', 'réussites Speedrun (<50% temps)')}`,
  },
  {
    id: 'lightning_passes',
    category: 'challenge',
    label: 'Éclair (réussite en < 5 min)',
    description: 'Quiz validés en moins de 5 minutes chrono.',
    unit: 'quiz',
    defaultThreshold: 1,
    formatRule: (n) => `${n} ${pl(n, 'réussite Éclair (< 5 min)', 'réussites Éclair (< 5 min)')}`,
  },
  {
    id: 'clutch_passes',
    category: 'challenge',
    label: 'In extremis (< 2 min restantes)',
    description: 'Quiz validés dans les 2 dernières minutes avant la fin du chrono.',
    unit: 'sauvetages',
    defaultThreshold: 1,
    formatRule: (n) => `${n} ${pl(n, 'validation In extremis', 'validations In extremis')}`,
  },
  {
    id: 'margin_20_passes',
    category: 'challenge',
    label: 'Domination (seuil min + 20%)',
    description: 'Quiz validés avec au moins 20 points au-dessus du seuil requis.',
    unit: 'quiz',
    defaultThreshold: 3,
    formatRule: (n) => `${n} quiz validé${n > 1 ? 's' : ''} avec +20% de marge`,
  },

  // 4. Spécialisations Tech (12)
  {
    id: 'categories_explored',
    category: 'tracks',
    label: 'Domaines tech explorés',
    description: 'Nombre de catégories techniques différentes tentées.',
    unit: 'domaines',
    defaultThreshold: 4,
    formatRule: (n) => `${n} ${pl(n, 'domaine tech exploré', 'domaines tech explorés')}`,
  },
  {
    id: 'categories_certified',
    category: 'tracks',
    label: 'Domaines tech certifiés',
    description: 'Nombre de catégories techniques différentes avec certification.',
    unit: 'domaines',
    defaultThreshold: 3,
    formatRule: (n) => `${n} ${pl(n, 'domaine tech certifié', 'domaines tech certifiés')}`,
  },
  {
    id: 'cat_cloud_passed',
    category: 'tracks',
    label: 'Quiz Cloud réussis',
    description: 'Quiz validés dans le domaine Cloud (AWS, Azure, GCP…).',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Cloud réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_devops_passed',
    category: 'tracks',
    label: 'Quiz DevOps réussis',
    description: 'Quiz validés dans le domaine DevOps (Docker, CI/CD, Kubernetes…).',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz DevOps réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_security_passed',
    category: 'tracks',
    label: 'Quiz Sécurité & Cyber réussis',
    description: 'Quiz validés en Cybersécurité et Sécurité applicative.',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Sécurité/Cyber réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_backend_passed',
    category: 'tracks',
    label: 'Quiz Backend réussis',
    description: 'Quiz validés en développement Backend & API.',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Backend réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_frontend_passed',
    category: 'tracks',
    label: 'Quiz Frontend réussis',
    description: 'Quiz validés en développement Frontend & UI.',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Frontend réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_data_ai_passed',
    category: 'tracks',
    label: 'Quiz Data & IA réussis',
    description: 'Quiz validés en Data Engineering, Analytics et Intelligence Artificielle.',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Data & IA réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_mobile_passed',
    category: 'tracks',
    label: 'Quiz Mobile réussis',
    description: 'Quiz validés en développement Mobile (Android, iOS, Flutter, React Native).',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Mobile réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_database_passed',
    category: 'tracks',
    label: 'Quiz Bases de données réussis',
    description: 'Quiz validés en Bases de données SQL & NoSQL.',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Bases de données réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_network_passed',
    category: 'tracks',
    label: 'Quiz Réseaux réussis',
    description: 'Quiz validés en Administration & Architecture Réseaux.',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Réseaux réussi${n > 1 ? 's' : ''}`,
  },
  {
    id: 'cat_emerging_passed',
    category: 'tracks',
    label: 'Quiz Blockchain & IoT réussis',
    description: 'Quiz validés dans les technologies Blockchain, Web3 et IoT.',
    unit: 'quiz',
    defaultThreshold: 2,
    formatRule: (n) => `${n} quiz Blockchain/IoT réussi${n > 1 ? 's' : ''}`,
  },

  // 5. Régularité & Rythme (6)
  {
    id: 'active_days_count',
    category: 'consistency',
    label: 'Jours d’activité distincts',
    description: 'Nombre total de journées différentes avec au moins une action.',
    unit: 'jours',
    defaultThreshold: 7,
    formatRule: (n) => `${n} ${pl(n, 'jour actif', 'jours actifs')}`,
  },
  {
    id: 'daily_streak',
    category: 'consistency',
    label: 'Série de jours consécutifs',
    description: 'Record de jours consécutifs d’activité sur la plateforme.',
    unit: 'jours de suite',
    defaultThreshold: 3,
    formatRule: (n) => `Série de ${n} ${pl(n, 'jour consécutif', 'jours consécutifs')}`,
  },
  {
    id: 'early_bird_attempts',
    category: 'consistency',
    label: 'Lève-tôt (05h – 09h)',
    description: 'Tentatives de quiz soumises tôt le matin entre 05h et 09h.',
    unit: 'sessions',
    defaultThreshold: 2,
    formatRule: (n) => `${n} ${pl(n, 'session matinale (05h-09h)', 'sessions matinales (05h-09h)')}`,
  },
  {
    id: 'night_owl_attempts',
    category: 'consistency',
    label: 'Oiseau de nuit (22h – 04h)',
    description: 'Tentatives de quiz complétées tard la nuit entre 22h et 04h.',
    unit: 'sessions',
    defaultThreshold: 2,
    formatRule: (n) => `${n} ${pl(n, 'session nocturne (22h-04h)', 'sessions nocturnes (22h-04h)')}`,
  },
  {
    id: 'weekend_attempts',
    category: 'consistency',
    label: 'Sessions du week-end',
    description: 'Tentatives réalisées le samedi ou le dimanche.',
    unit: 'sessions',
    defaultThreshold: 3,
    formatRule: (n) => `${n} ${pl(n, 'session le week-end', 'sessions le week-end')}`,
  },
  {
    id: 'account_seniority_days',
    category: 'consistency',
    label: 'Ancienneté sur IT HUB (jours)',
    description: 'Nombre de jours écoulés depuis l’inscription du membre.',
    unit: 'jours',
    defaultThreshold: 30,
    formatRule: (n) => `${n} ${pl(n, 'jour', 'jours')} d’ancienneté`,
  },

  // 6. Communauté & Contribution (7)
  {
    id: 'feedback_count',
    category: 'community',
    label: 'Avis publiés sur les quiz',
    description: 'Nombre total d’évaluations laissées à la fin des quiz.',
    unit: 'avis',
    defaultThreshold: 3,
    formatRule: (n) => `${n} avis publié${n > 1 ? 's' : ''}`,
  },
  {
    id: 'detailed_feedback_count',
    category: 'community',
    label: 'Avis détaillés (>= 30 caractères)',
    description: 'Avis accompagnés d’un commentaire constructif d’au moins 30 caractères.',
    unit: 'avis détaillés',
    defaultThreshold: 2,
    formatRule: (n) => `${n} ${pl(n, 'avis détaillé publié', 'avis détaillés publiés')}`,
  },
  {
    id: 'five_star_reviews_given',
    category: 'community',
    label: 'Notes 5 étoiles attribuées',
    description: 'Nombre de coups de cœur (5/5) décernés aux sessions.',
    unit: 'coups de cœur',
    defaultThreshold: 3,
    formatRule: (n) => `${n} ${pl(n, 'note 5 étoiles attribuée', 'notes 5 étoiles attribuées')}`,
  },
  {
    id: 'votes_count',
    category: 'community',
    label: 'Votes sur les prochains thèmes',
    description: 'Participation aux sondages pour choisir les futurs Meets.',
    unit: 'votes',
    defaultThreshold: 3,
    formatRule: (n) => `${n} ${pl(n, 'vote communautaire', 'votes communautaires')}`,
  },
  {
    id: 'winning_poll_votes',
    category: 'community',
    label: 'Votes sur le thème en tête',
    description: 'Sondages où vous avez voté pour l’option majoritaire (Visionnaire).',
    unit: 'votes gagnants',
    defaultThreshold: 2,
    formatRule: (n) => `${n} ${pl(n, 'vote sur le thème leader', 'votes sur les thèmes leaders')}`,
  },
  {
    id: 'community_actions_total',
    category: 'community',
    label: 'Actions communautaires cumulées',
    description: 'Somme totale des avis publiés et des votes enregistrés.',
    unit: 'actions',
    defaultThreshold: 5,
    formatRule: (n) => `${n} ${pl(n, 'action communautaire', 'actions communautaires')}`,
  },
  {
    id: 'unique_trainers_passed',
    category: 'community',
    label: 'Formateurs Meet validés',
    description: 'Nombre de formateurs ou animateurs distincts dont vous avez réussi un quiz.',
    unit: 'formateurs',
    defaultThreshold: 3,
    formatRule: (n) => `${n} ${pl(n, 'formateur validé', 'formateurs validés')}`,
  },

  // 7. Classement & Prestige (8)
  {
    id: 'points_reached',
    category: 'prestige',
    label: 'Points cumulés',
    description: 'Score total de points accumulés sur la plateforme.',
    unit: 'points',
    defaultThreshold: 500,
    formatRule: (n) => `${n} points cumulés`,
  },
  {
    id: 'quiz_points_reached',
    category: 'prestige',
    label: 'Points gagnés en quiz & certs',
    description: 'Points obtenus uniquement via les quiz, scores parfaits et certifications.',
    unit: 'points',
    defaultThreshold: 300,
    formatRule: (n) => `${n} points en quiz & certifications`,
  },
  {
    id: 'bonus_points_reached',
    category: 'prestige',
    label: 'Points bonus & communauté',
    description: 'Points gagnés grâce aux badges, avis et votes de thèmes.',
    unit: 'points',
    defaultThreshold: 150,
    formatRule: (n) => `${n} points bonus & communauté`,
  },
  {
    id: 'badges_unlocked_count',
    category: 'prestige',
    label: 'Badges déjà débloqués',
    description: 'Nombre de badges déjà acquis (Méta-badge Collectionneur).',
    unit: 'badges',
    defaultThreshold: 5,
    formatRule: (n) => `${n} ${pl(n, 'badge débloqué', 'badges débloqués')}`,
  },
  {
    id: 'is_top_10_global',
    category: 'prestige',
    label: 'Entrer dans le Top 10 mondial',
    description: 'Figurer parmi les 10 meilleurs membres du classement général (seuil = 1).',
    unit: 'statut (1)',
    defaultThreshold: 1,
    maxRecommended: 1,
    isBinary: true,
    formatRule: () => 'Atteindre le Top 10 mondial',
  },
  {
    id: 'is_top_3_global',
    category: 'prestige',
    label: 'Atteindre le Podium mondial (Top 3)',
    description: 'Figurer parmi les 3 meilleurs membres mondiaux (seuil = 1).',
    unit: 'statut (1)',
    defaultThreshold: 1,
    maxRecommended: 1,
    isBinary: true,
    formatRule: () => 'Atteindre le Top 3 mondial',
  },
  {
    id: 'is_top_3_country',
    category: 'prestige',
    label: 'Atteindre le Top 3 de son pays',
    description: 'Figurer sur le podium de votre pays de résidence (seuil = 1).',
    unit: 'statut (1)',
    defaultThreshold: 1,
    maxRecommended: 1,
    isBinary: true,
    formatRule: () => 'Atteindre le Top 3 national',
  },
  {
    id: 'is_country_champion',
    category: 'prestige',
    label: 'Devenir #1 de son pays',
    description: 'Occuper la 1ère place du classement national de votre pays (seuil = 1).',
    unit: 'statut (1)',
    defaultThreshold: 1,
    maxRecommended: 1,
    isBinary: true,
    formatRule: () => 'Classé #1 de son pays',
  },

  // 8. Profil & Identité (3)
  {
    id: 'profile_completed_pct',
    category: 'profile',
    label: 'Profil complété (%)',
    description: 'Pourcentage de complétion du profil (nom, email vérifié, pays, téléphone, photo).',
    unit: '%',
    defaultThreshold: 100,
    maxRecommended: 100,
    formatRule: (n) => `Profil complété à ${n}%`,
  },
  {
    id: 'has_profile_photo',
    category: 'profile',
    label: 'Photo de profil ajoutée',
    description: 'Personnaliser son compte en téléversant un avatar (seuil = 1).',
    unit: 'statut (1)',
    defaultThreshold: 1,
    maxRecommended: 1,
    isBinary: true,
    formatRule: () => 'Photo de profil ajoutée',
  },
  {
    id: 'has_confirmed_country',
    category: 'profile',
    label: 'Pays confirmé sur le profil',
    description: 'Valider son pays de résidence pour intégrer le classement national (seuil = 1).',
    unit: 'statut (1)',
    defaultThreshold: 1,
    maxRecommended: 1,
    isBinary: true,
    formatRule: () => 'Pays de résidence confirmé',
  },
];

export const BADGE_CRITERIA_MAP: Record<BadgeCriteriaType, BadgeCriteriaDefinition> =
  BADGE_CRITERIA_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<BadgeCriteriaType, BadgeCriteriaDefinition>,
  );

export const BADGE_CRITERIA_LABELS: Record<BadgeCriteriaType, string> =
  BADGE_CRITERIA_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item.label;
      return acc;
    },
    {} as Record<BadgeCriteriaType, string>,
  );

export function formatBadgeRule(criteriaType: BadgeCriteriaType, threshold: number): string {
  const safeThreshold = Math.max(1, threshold || 1);
  const def = BADGE_CRITERIA_MAP[criteriaType];
  if (def) {
    return def.formatRule(safeThreshold);
  }
  return `${safeThreshold} objectif(s)`;
}

export function getCriteriaCategoryLabel(criteriaType: BadgeCriteriaType): string {
  const def = BADGE_CRITERIA_MAP[criteriaType];
  if (!def) return 'Général';
  const cat = BADGE_CRITERIA_CATEGORIES.find((c) => c.id === def.category);
  return cat?.shortLabel || 'Général';
}

export function filterBadgeCriteria(
  query: string,
  category: BadgeCriteriaCategoryId | 'all',
): BadgeCriteriaDefinition[] {
  const q = query.trim().toLowerCase();
  return BADGE_CRITERIA_CATALOG.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (!q) return true;
    return (
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
    );
  });
}

export const BADGE_CHALLENGE_PRESETS: BadgeChallengePreset[] = [
  {
    id: 'preset-sniper',
    name: 'Sniper 1er Essai',
    description: 'Validez 3 quiz différents dès votre toute première tentative.',
    icon: 'target',
    color: '#7c3aed',
    criteria_type: 'first_try_passes',
    threshold_value: 3,
    points_reward: 90,
  },
  {
    id: 'preset-speedrunner',
    name: 'Speedrunner',
    description: 'Réussissez 2 quiz en utilisant moins de 50 % du temps imparti.',
    icon: 'zap',
    color: '#06b6d4',
    criteria_type: 'speedrun_passes',
    threshold_value: 2,
    points_reward: 100,
  },
  {
    id: 'preset-night-owl',
    name: 'Oiseau de Nuit',
    description: 'Complétez 3 sessions nocturnes entre 22h et 04h.',
    icon: 'clock',
    color: '#6366f1',
    criteria_type: 'night_owl_attempts',
    threshold_value: 3,
    points_reward: 60,
  },
  {
    id: 'preset-hardcore',
    name: 'Élite Hardcore',
    description: 'Décrochez un score de 100 % sur un quiz de difficulté Difficile.',
    icon: 'flame',
    color: '#f97316',
    criteria_type: 'hard_perfect_scores',
    threshold_value: 1,
    points_reward: 150,
  },
  {
    id: 'preset-polyglot',
    name: 'Explorateur Full-Stack',
    description: 'Obtenez une certification dans au moins 4 domaines tech différents.',
    icon: 'compass',
    color: '#10b981',
    criteria_type: 'categories_certified',
    threshold_value: 4,
    points_reward: 180,
  },
  {
    id: 'preset-champion',
    name: 'Champion National',
    description: 'Hissez-vous à la 1ère place du classement de votre pays.',
    icon: 'crown',
    color: '#f59e0b',
    criteria_type: 'is_country_champion',
    threshold_value: 1,
    points_reward: 250,
  },
];
