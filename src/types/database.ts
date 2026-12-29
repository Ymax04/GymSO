export type UserRole = "super_admin" | "gym_owner" | "trainer" | "member";

export type SubscriptionPlan = "free" | "growth" | "pro";
export type SubscriptionStatus = "trial" | "active" | "past_due" | "suspended";

export type PaymentMethod = "cash" | "card" | "bank_transfer" | "upi" | "other";
export type PaymentStatus = "paid" | "pending" | "overdue" | "refunded";
export type MemberPaymentStatus = "paid" | "pending" | "overdue";
export type MemberStatus = "active" | "inactive";
export type WorkoutDifficulty = "beginner" | "intermediate" | "advanced";
export type WorkoutWeekday =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export interface Gym {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  time_zone: string;
  subscription_plan: SubscriptionPlan;
  subscription_status: SubscriptionStatus;
  is_active: boolean;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicGymBranding {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  is_active: boolean;
}

export interface Profile {
  id: string;
  gym_id: string | null;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MembershipPlan {
  id: string;
  gym_id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  duration_days: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  gym_id: string;
  user_id: string | null;
  username: string | null;
  assigned_trainer_id: string | null;
  membership_plan_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  joining_date: string;
  expiry_date: string | null;
  payment_status: MemberPaymentStatus;
  status: MemberStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  membership_plan?: Pick<MembershipPlan, "id" | "name" | "price" | "currency" | "duration_days"> | null;
  assigned_trainer?: Pick<Profile, "id" | "full_name"> | null;
}

export interface MemberInvitation {
  id: string;
  gym_id: string;
  member_id: string | null;
  email: string;
  full_name: string | null;
  token: string;
  role: "member" | "trainer";
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
  accepted_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface InvitationPreview {
  invitation_id: string;
  gym_id: string;
  gym_name: string;
  gym_slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  email: string;
  full_name: string | null;
  role: "member" | "trainer";
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
}

export interface AttendanceRecord {
  id: string;
  gym_id: string;
  member_id: string;
  checked_in_at: string;
  checked_out_at: string | null;
  check_in_date: string;
  recorded_by: string | null;
  notes: string | null;
  created_at: string;
  member?: Pick<Member, "id" | "full_name" | "email" | "status" | "expiry_date"> | null;
}

export interface DietPlan {
  id: string;
  gym_id: string;
  created_by: string | null;
  title: string;
  description: string | null;
  chart: DietPlanEntry[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DietPlanEntry {
  meal: string;
  time?: string;
  foods: string;
  notes?: string;
}

export interface DietAssignment {
  id: string;
  gym_id: string;
  member_id: string;
  diet_plan_id: string;
  assigned_by: string | null;
  start_date: string;
  end_date: string | null;
  status: "active" | "completed" | "archived";
  created_at: string;
  diet_plan?: DietPlan | null;
  member?: Pick<Member, "id" | "full_name"> | null;
}

export interface PaymentRecord {
  id: string;
  gym_id: string;
  member_id: string;
  membership_plan_id: string | null;
  amount: number;
  currency: string;
  payment_date: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  reference_note: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  member?: Pick<Member, "id" | "full_name" | "email"> | null;
  membership_plan?: Pick<MembershipPlan, "id" | "name"> | null;
}

export interface WorkoutExercise {
  name: string;
  sets: string;
  reps: string;
  rest?: string;
  notes?: string;
}

export interface WorkoutScheduleDay {
  day: WorkoutWeekday;
  focus: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutPlan {
  id: string;
  gym_id: string;
  created_by: string | null;
  title: string;
  description: string | null;
  difficulty: WorkoutDifficulty;
  schedule: WorkoutScheduleDay[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkoutAssignment {
  id: string;
  gym_id: string;
  member_id: string;
  workout_plan_id: string;
  assigned_by: string | null;
  start_date: string;
  end_date: string | null;
  status: "active" | "completed" | "archived";
  notes: string | null;
  created_at: string;
  updated_at: string;
  member?: Pick<Member, "id" | "full_name" | "email"> | null;
  workout_plan?: WorkoutPlan | null;
}

export interface WorkoutLog {
  id: string;
  gym_id: string;
  member_id: string;
  workout_assignment_id: string;
  workout_plan_id: string;
  day_label: string;
  completed_date: string;
  completed_at: string;
  notes: string | null;
  created_at: string;
  workout_plan?: Pick<WorkoutPlan, "id" | "title"> | null;
  member?: Pick<Member, "id" | "full_name"> | null;
}

export interface WorkoutCompletion {
  id: string;
  gym_id: string;
  member_id: string;
  workout_assignment_id: string;
  completed_date: string;
  weekday: WorkoutWeekday;
  completed_exercise_indices: number[];
  is_workout_completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GymStatement {
  id: string;
  gym_id: string;
  period_start: string;
  period_end: string;
  report_type: "weekly" | "custom";
  generated_at: string;
}

export interface AdminGymSummary {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  subscription_plan: SubscriptionPlan;
  subscription_status: SubscriptionStatus;
  is_active: boolean;
  created_at: string;
  member_count: number;
  active_member_count: number;
  staff_count: number;
}
