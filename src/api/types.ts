// Types basés sur les modèles Django backend

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'student' | 'admin';
  profile_image?: string;
  profile_image_url?: string;
  phone_number?: string;
  country?: string;
  country_code?: string;
  country_confirmed?: boolean;
  points?: number;
  badges_count?: number;
  created_at: string;
  is_verified?: boolean;
  is_active?: boolean;
}

export interface Option {
  id: string;
  text: string;
  is_correct?: boolean;
  order?: number;
}

export interface Question {
  id: string;
  text: string;
  order: number;
  options: Option[];
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  trainer_name: string;
  timer_minutes: number;
  min_score_percentage: number;
  max_attempts: number;
  validity_hours: number;
  is_active: boolean;
  expiration_date: string;
  created_at: string;
  questions_count?: number;
  attempts_count?: number;
  has_passed?: boolean;
  certifications_count?: number;
  pass_rate?: number;
  questions?: Question[];
}

export interface QuizSessionInfo {
  id: string;
  started_at: string;
  expires_at: string;
  remaining_seconds: number;
  saved_answers?: Record<string, string>;
}

export interface QuizDetail extends Quiz {
  questions: Question[];
  session?: QuizSessionInfo;
}

export interface Attempt {
  id: string;
  quiz: string;
  quiz_title: string;
  score: number;
  passed: boolean;
  attempt_date: string;
  remaining_attempts: number;
}

export interface AttemptHistoryItem {
  id: string;
  quiz: string;
  quiz_title: string;
  quiz_category?: string;
  score: number;
  passed: boolean;
  attempt_date: string;
  min_score_percentage?: number;
  questions_count?: number;
}

export interface QuestionReviewItem {
  question_id: string;
  order: number;
  text: string;
  selected_option_id: string | null;
  selected_option_text: string | null;
  correct_option_id: string | null;
  correct_option_text: string | null;
  is_correct: boolean;
  options: Array<{ id: string; text: string }>;
}

export interface UnlockedBadgeSummary {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color: string;
  points_reward?: number;
}

export interface AttemptSubmissionResult {
  attempt: Attempt;
  correct_answers?: Record<string, string>;
  question_review?: QuestionReviewItem[];
  remaining_attempts: number;
  already_passed?: boolean;
  certification_obtained?: boolean;
  points_earned?: number;
  total_points?: number;
  rewards_breakdown?: Array<{ label: string; points: number }>;
  newly_unlocked_badges?: UnlockedBadgeSummary[];
}

export interface Certification {
  id: string;
  quiz: string;
  quiz_title: string;
  obtained_date: string;
  png_file?: string;
  pdf_file?: string;
}

export interface CertificateVerification {
  valid: boolean;
  id: string;
  certificate_code: string;
  student_name: string;
  quiz_title: string;
  category: string;
  trainer_name: string;
  obtained_date: string;
  score?: number | null;
}

export interface QuizPerformanceItem {
  id: string;
  title: string;
  category: string;
  attempts_count: number;
  passed_count: number;
  certifications_count: number;
  pass_rate: number;
  is_active: boolean;
  average_rating?: number | null;
  reviews_count?: number;
}

export interface DailyActivityPoint {
  date: string;
  label: string;
  attempts: number;
  passed: number;
  certifications: number;
}

export interface FeedbackSummary {
  average_rating: number;
  total_reviews: number;
  distribution: Record<string, number>;
}

export interface CountryLeaderboardStat {
  country: string;
  country_code?: string;
  members_count: number;
  total_points: number;
  average_points?: number;
  certifications_count: number;
}

export interface AdminStats {
  total_users: number;
  total_quizzes: number;
  active_quizzes?: number;
  total_attempts: number;
  total_certifications: number;
  success_rate: number;
  users_growth: number;
  quizzes_growth: number;
  attempts_growth: number;
  certifications_growth: number;
  quiz_performance?: QuizPerformanceItem[];
  daily_activity?: DailyActivityPoint[];
  feedback_summary?: FeedbackSummary;
  top_countries?: CountryLeaderboardStat[];
  badges_summary?: {
    total_badges: number;
    active_badges: number;
    total_unlocks: number;
  };
  active_polls_count?: number;
}

export interface AdminQuizAttemptItem {
  id: string;
  user_id: string;
  student_name: string;
  student_email: string;
  score: number;
  passed: boolean;
  attempt_date: string;
  certified: boolean;
}

export interface QuizFeedbackItem {
  id: string;
  quiz: string;
  quiz_title: string;
  user: string;
  user_name: string;
  user_email: string;
  user_country?: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface AdminQuizResultsResponse {
  quiz: {
    id: string;
    title: string;
    category: string;
    min_score_percentage: number;
    max_attempts: number;
    total_attempts: number;
    passed_attempts: number;
    pass_rate: number;
    certifications_count: number;
    average_rating?: number | null;
    reviews_count?: number;
  };
  attempts: AdminQuizAttemptItem[];
  feedbacks?: QuizFeedbackItem[];
}

export interface PlatformSettings {
  platform_name: string;
  support_email: string;
  default_min_score_percentage: number;
  default_max_attempts: number;
  default_timer_minutes: number;
  default_validity_hours: number;
  updated_at?: string;
}

export interface UserListItem extends User {
  certifications_count: number;
  badges_count?: number;
  is_verified?: boolean;
  is_active?: boolean;
}

export type BadgeCriteriaType =
  | 'attempts_count'
  | 'unique_quizzes_attempted'
  | 'quizzes_passed'
  | 'certifications_count'
  | 'quiz_sessions_completed'
  | 'questions_answered_total'
  | 'first_try_passes'
  | 'comeback_passes'
  | 'max_score_reached'
  | 'perfect_score'
  | 'first_try_perfect'
  | 'score_90_plus'
  | 'score_80_plus'
  | 'win_streak'
  | 'perfect_streak'
  | 'pass_rate_pct'
  | 'easy_quizzes_passed'
  | 'medium_quizzes_passed'
  | 'hard_quizzes_passed'
  | 'hard_perfect_scores'
  | 'speedrun_passes'
  | 'lightning_passes'
  | 'clutch_passes'
  | 'margin_20_passes'
  | 'categories_explored'
  | 'categories_certified'
  | 'cat_cloud_passed'
  | 'cat_devops_passed'
  | 'cat_security_passed'
  | 'cat_backend_passed'
  | 'cat_frontend_passed'
  | 'cat_data_ai_passed'
  | 'cat_mobile_passed'
  | 'cat_database_passed'
  | 'cat_network_passed'
  | 'cat_emerging_passed'
  | 'active_days_count'
  | 'daily_streak'
  | 'early_bird_attempts'
  | 'night_owl_attempts'
  | 'weekend_attempts'
  | 'account_seniority_days'
  | 'feedback_count'
  | 'detailed_feedback_count'
  | 'five_star_reviews_given'
  | 'votes_count'
  | 'winning_poll_votes'
  | 'community_actions_total'
  | 'unique_trainers_passed'
  | 'points_reached'
  | 'quiz_points_reached'
  | 'bonus_points_reached'
  | 'badges_unlocked_count'
  | 'is_top_10_global'
  | 'is_top_3_global'
  | 'is_top_3_country'
  | 'is_country_champion'
  | 'profile_completed_pct'
  | 'has_profile_photo'
  | 'has_confirmed_country';

export interface BadgeItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  criteria_type: BadgeCriteriaType;
  threshold_value: number;
  points_reward: number;
  is_active?: boolean;
  unlocked_count?: number;
  unlocked?: boolean;
  unlocked_at?: string | null;
  current_value?: number;
  progress_percentage?: number;
  created_at?: string;
  updated_at?: string;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  country: string;
  country_code?: string;
  profile_image_url?: string | null;
  points: number;
  certifications_count: number;
  badges_count: number;
  badges: UnlockedBadgeSummary[];
}

export interface PointTransactionItem {
  id: string;
  points: number;
  reason: string;
  category: string;
  created_at: string;
}

export interface LeaderboardResponse {
  global_leaderboard: LeaderboardEntry[];
  country_leaderboard: LeaderboardEntry[];
  selected_country: string;
  countries: CountryLeaderboardStat[];
  badges: BadgeItem[];
  me: {
    id: string;
    name: string;
    country: string;
    points: number;
    global_rank: number | null;
    country_rank: number | null;
    total_students: number;
    unlocked_badges_count: number;
    total_badges_count: number;
    metrics: Record<string, number>;
    recent_transactions: PointTransactionItem[];
  };
}

export interface ThemeOptionItem {
  id?: string;
  title: string;
  description?: string;
  order?: number;
  votes_count?: number;
  percentage?: number;
}

export interface ThemePollItem {
  id: string;
  title: string;
  description: string;
  expiration_date: string;
  is_active: boolean;
  is_expired: boolean;
  is_open: boolean;
  total_votes: number;
  user_voted_option_id: string | null;
  options: ThemeOptionItem[];
  created_at: string;
  updated_at?: string;
}

export interface AdminFeedbackResponse {
  summary: FeedbackSummary;
  per_quiz: Array<{
    quiz_id: string;
    quiz_title: string;
    average_rating: number;
    reviews_count: number;
  }>;
  results: QuizFeedbackItem[];
}
