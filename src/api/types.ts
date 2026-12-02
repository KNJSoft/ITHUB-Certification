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

export interface AttemptSubmissionResult {
  attempt: Attempt;
  correct_answers?: Record<string, string>;
  question_review?: QuestionReviewItem[];
  remaining_attempts: number;
  certification_obtained?: boolean;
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
  };
  attempts: AdminQuizAttemptItem[];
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
  is_verified?: boolean;
  is_active?: boolean;
}
