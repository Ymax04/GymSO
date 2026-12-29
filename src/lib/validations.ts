import { z } from "zod";

const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid 6-digit hex color (e.g. #2563EB)");

const optionalPhone = z
  .string()
  .trim()
  .max(30, "Phone number is too long")
  .optional()
  .or(z.literal(""));

export const createGymSchema = z.object({
  gymName: z.string().trim().min(2, "Gym name must be at least 2 characters").max(80),
  gymSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "URL slug must be at least 2 characters")
    .max(48)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug can only use lowercase letters, numbers, and hyphens"),
  ownerName: z.string().trim().min(2, "Owner name is required").max(80),
  phone: optionalPhone,
});

export const gymSettingsSchema = z.object({
  name: z.string().trim().min(2, "Gym name must be at least 2 characters").max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "URL slug must be at least 2 characters")
    .max(48)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug can only use lowercase letters, numbers, and hyphens"),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  phone: optionalPhone,
  address: z.string().trim().max(240).optional().or(z.literal("")),
  time_zone: z.string().trim().min(1).max(100),
  primary_color: hexColorSchema,
  secondary_color: hexColorSchema,
  accent_color: hexColorSchema,
});

export const membershipPlanSchema = z.object({
  name: z.string().trim().min(1, "Plan name is required").max(80),
  description: z.string().trim().max(400).optional().or(z.literal("")),
  price: z.coerce.number().min(0, "Price cannot be negative").max(1000000),
  currency: z.string().trim().length(3, "Use 3-letter currency code (e.g. USD)").transform((v) => v.toUpperCase()),
  duration_days: z.coerce.number().int().min(1, "Duration must be at least 1 day").max(3650),
  is_active: z.boolean().default(true),
});

export const memberSchema = z.object({
  full_name: z.string().trim().min(1, "Member name is required").max(100),
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, "Username must be 3-32 characters using letters, numbers, dots, underscores or hyphens")
    .optional()
    .or(z.literal("")),
  assigned_trainer_id: z.string().uuid("Invalid trainer").optional().or(z.literal("")),
  phone: optionalPhone,
  membership_plan_id: z.string().uuid("Invalid membership plan").optional().or(z.literal("")),
  joining_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid joining date"),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid expiry date").optional().or(z.literal("")),
  payment_status: z.enum(["paid", "pending", "overdue"]),
  status: z.enum(["active", "inactive"]),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const createMemberAccountSchema = memberSchema.extend({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, "Username must be 3-32 characters using letters, numbers, dots, underscores or hyphens"),
  password: z.string().min(8, "Member password must be at least 8 characters").max(128),
});

export const invitationSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  full_name: z.string().trim().max(100).optional().or(z.literal("")),
  member_id: z.string().uuid().optional().or(z.literal("")),
  role: z.enum(["member", "trainer"]).default("member"),
});

export const attendanceSchema = z.object({
  member_id: z.string().uuid("Please select a valid member"),
  check_in_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const paymentSchema = z.object({
  member_id: z.string().uuid("Please select a valid member"),
  membership_plan_id: z.string().uuid().optional().or(z.literal("")),
  amount: z.coerce.number().min(0, "Amount cannot be negative").max(1000000),
  currency: z.string().trim().length(3).transform((v) => v.toUpperCase()).default("USD"),
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid payment date"),
  payment_method: z.enum(["cash", "card", "bank_transfer", "upi", "other"]),
  payment_status: z.enum(["paid", "pending", "overdue", "refunded"]),
  reference_note: z.string().trim().max(300).optional().or(z.literal("")),
  sync_member_status: z.boolean().default(true),
});

export const workoutExerciseSchema = z.object({
  name: z.string().trim().min(1, "Exercise name is required").max(80),
  sets: z.string().trim().min(1, "Sets required").max(20),
  reps: z.string().trim().min(1, "Reps required").max(30),
  rest: z.string().trim().max(30).optional().or(z.literal("")),
  notes: z.string().trim().max(160).optional().or(z.literal("")),
});

export const workoutScheduleDaySchema = z.object({
  day: z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
  focus: z.string().trim().min(1, "Workout focus required").max(80),
  exercises: z.array(workoutExerciseSchema),
});

export const workoutPlanSchema = z.object({
  title: z.string().trim().min(2, "Plan title is required").max(100),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  schedule: z.array(workoutScheduleDaySchema).length(7, "Add a schedule for all seven weekdays"),
  is_active: z.boolean().default(true),
}).superRefine((plan, ctx) => {
  const weekdays = new Set(plan.schedule.map((day) => day.day));
  if (weekdays.size !== 7) {
    ctx.addIssue({
      code: "custom",
      message: "Each weekday must appear exactly once in the workout schedule",
      path: ["schedule"],
    });
  }
});

export const workoutAssignmentSchema = z.object({
  member_id: z.string().uuid("Select a valid member"),
  workout_plan_id: z.string().uuid("Select a valid workout plan"),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const workoutLogSchema = z.object({
  workout_assignment_id: z.string().uuid("Invalid workout assignment"),
  day_label: z.string().trim().min(1).max(60),
  completed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const workoutCompletionSchema = z.object({
  workout_assignment_id: z.string().uuid("Invalid workout assignment"),
  completed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid completion date"),
  weekday: z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
  time_zone: z.string().trim().min(1).max(100),
  exercise_index: z.number().int().min(0).optional(),
  complete_workout: z.boolean().default(false),
}).refine(
  (value) => value.complete_workout || value.exercise_index !== undefined,
  "Choose an exercise or mark the whole workout complete"
);

export const statementRangeSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date"),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid end date"),
}).refine((value) => value.from <= value.to, {
  message: "End date must be on or after the start date",
  path: ["to"],
});

export const dietPlanSchema = z.object({
  title: z.string().trim().min(2, "Diet plan title is required").max(100),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  chart: z.array(z.object({
    meal: z.string().trim().min(1, "Meal name is required").max(60),
    time: z.string().trim().max(30).optional().or(z.literal("")),
    foods: z.string().trim().min(1, "Add foods for each meal").max(500),
    notes: z.string().trim().max(240).optional().or(z.literal("")),
  })).min(1, "Add at least one meal"),
  is_active: z.boolean().default(true),
});

export const dietAssignmentSchema = z.object({
  member_id: z.string().uuid("Select a valid member"),
  diet_plan_id: z.string().uuid("Select a valid diet plan"),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export const adminGymUpdateSchema = z.object({
  gym_id: z.string().uuid(),
  subscription_plan: z.enum(["free", "growth", "pro"]),
  subscription_status: z.enum(["trial", "active", "past_due", "suspended"]),
  is_active: z.boolean(),
});
