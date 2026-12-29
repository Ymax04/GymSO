import test from "node:test";
import assert from "node:assert/strict";
import {
  computeExpiryDate,
  getDaysRemaining,
  getMemberEffectiveStatus,
  getMemberLoginEmail,
  getSafeContrastText,
  getVisitStreak,
  isMembershipExpired,
  normalizeWorkoutSchedule,
  slugifyGymName,
  WORKOUT_WEEKDAYS,
} from "../src/lib/utils.ts";
import {
  buildStatementPdf,
  getMostRecentCompletedWeek,
  normalizeStatementTimeZone,
} from "../src/lib/statements.ts";
import {
  createGymSchema,
  createMemberAccountSchema,
  dietPlanSchema,
  memberSchema,
  paymentSchema,
  statementRangeSchema,
  workoutCompletionSchema,
  workoutPlanSchema,
} from "../src/lib/validations.ts";

test("slugifyGymName creates clean lowercase URL slugs", () => {
  assert.equal(slugifyGymName("Iron Peak Fitness!"), "iron-peak-fitness");
  assert.equal(slugifyGymName("  24/7 Power Gym  "), "24-7-power-gym");
  assert.equal(slugifyGymName("---Gold's Club---"), "gold-s-club");
});

test("computeExpiryDate & membership expiry tracking work accurately", () => {
  assert.equal(computeExpiryDate("2026-01-01", 30), "2026-01-31");
  assert.equal(isMembershipExpired("2026-01-31", "2026-02-01"), true);
  assert.equal(isMembershipExpired("2026-01-31", "2026-01-31"), false);
  assert.equal(getDaysRemaining("2026-02-10", "2026-02-01"), 9);
  assert.equal(
    getMemberEffectiveStatus(
      { status: "active", expiry_date: "2026-01-15" },
      "2026-02-01"
    ),
    "expired"
  );
  assert.equal(
    getMemberEffectiveStatus(
      { status: "inactive", expiry_date: "2026-12-31" },
      "2026-02-01"
    ),
    "inactive"
  );
});

test("getSafeContrastText chooses readable foreground color", () => {
  assert.equal(getSafeContrastText("#0F172A"), "#FFFFFF");
  assert.equal(getSafeContrastText("#F8FAFC"), "#0F172A");
});

test("member login identities are gym-scoped and visit streaks deduplicate dates", () => {
  assert.equal(
    getMemberLoginEmail("550e8400-e29b-41d4-a716-446655440000", "Sam.Rivera"),
    "member.550e8400-e29b-41d4-a716-446655440000.sam.rivera@accounts.gymso.app"
  );
  assert.equal(
    getVisitStreak(["2026-03-03", "2026-03-02", "2026-03-02"], "2026-03-03"),
    2
  );
  assert.equal(getVisitStreak(["2026-03-01"], "2026-03-03"), 0);
});

test("weekly statements use the gym timezone and completed Monday-Sunday periods", () => {
  assert.deepEqual(
    getMostRecentCompletedWeek(new Date("2026-01-05T05:00:00.000Z"), "America/New_York"),
    { from: "2025-12-29", to: "2026-01-04" }
  );
  assert.deepEqual(
    getMostRecentCompletedWeek(new Date("2026-03-09T08:00:00.000Z"), "America/Los_Angeles"),
    { from: "2026-03-02", to: "2026-03-08" }
  );
  assert.deepEqual(
    getMostRecentCompletedWeek(new Date("2026-01-11T12:00:00.000Z"), "UTC"),
    { from: "2025-12-29", to: "2026-01-04" }
  );
});

test("statement PDF has a valid cross-reference offset", () => {
  const pdf = new TextDecoder().decode(buildStatementPdf(["Gym statement", "Check-in (manual)"]));
  const startXref = pdf.match(/startxref\n(\d+)\n%%EOF$/);

  assert.ok(startXref);
  assert.equal(pdf.slice(Number(startXref[1]), Number(startXref[1]) + 4), "xref");
  assert.match(pdf, /Check-in \\\(manual\\\)/);
});

test("statement timezone fallback is deterministic", () => {
  assert.equal(normalizeStatementTimeZone("America/New_York"), "America/New_York");
  assert.equal(normalizeStatementTimeZone("Not/AZone"), "UTC");
  assert.equal(normalizeStatementTimeZone(null), "UTC");
});

test("legacy workout schedules normalize to one slot per weekday", () => {
  const schedule = normalizeWorkoutSchedule([
    {
      day: "Monday",
      focus: "Push",
      exercises: [{ name: "Press", sets: "3", reps: "8" }],
    },
    {
      day: "Monday",
      focus: "Push",
      exercises: [{ name: "Fly", sets: "3", reps: "12" }],
    },
  ]);
  assert.deepEqual(schedule.map((day) => day.day), WORKOUT_WEEKDAYS);
  assert.equal(schedule[0].exercises.length, 2);
  assert.equal(schedule[1].focus, "Rest day");
});

test("Zod schemas reject invalid inputs and accept valid tenant payloads", () => {
  assert.equal(
    createGymSchema.safeParse({
      gymName: "Apex Gym",
      gymSlug: "apex-gym",
      ownerName: "Jane Doe",
      phone: "+1 555 0100",
    }).success,
    true
  );

  assert.equal(
    createGymSchema.safeParse({
      gymName: "A",
      gymSlug: "INVALID SLUG!",
      ownerName: "Jane",
    }).success,
    false
  );

  assert.equal(
    memberSchema.safeParse({
      full_name: "Sam Rivera",
      email: "SAM@example.com",
      joining_date: "2026-03-01",
      payment_status: "paid",
      status: "active",
    }).success,
    true
  );

  assert.equal(
    createMemberAccountSchema.safeParse({
      full_name: "Sam Rivera",
      email: "sam@example.com",
      username: "sam.rivera",
      password: "safe-password-123",
      joining_date: "2026-03-01",
      payment_status: "paid",
      status: "active",
    }).success,
    true
  );
  assert.equal(
    createMemberAccountSchema.safeParse({
      full_name: "Sam Rivera",
      email: "sam@example.com",
      username: "sa",
      password: "short",
      joining_date: "2026-03-01",
      payment_status: "paid",
      status: "active",
    }).success,
    false
  );

  assert.equal(
    dietPlanSchema.safeParse({
      title: "Balanced Plan",
      chart: [{ meal: "Breakfast", time: "8:00", foods: "Oats and eggs" }],
      is_active: true,
    }).success,
    true
  );
  assert.equal(
    dietPlanSchema.safeParse({
      title: "Balanced Plan",
      chart: [],
      is_active: true,
    }).success,
    false
  );

  assert.equal(
    paymentSchema.safeParse({
      member_id: "550e8400-e29b-41d4-a716-446655440000",
      amount: -10,
      currency: "USD",
      payment_date: "2026-03-01",
      payment_method: "cash",
      payment_status: "paid",
    }).success,
    false
  );

  const weeklySchedule = WORKOUT_WEEKDAYS.map((day, index) => ({
    day,
    focus: index === 0 ? "Push" : "Rest day",
    exercises:
      index === 0
        ? [{ name: "Bench Press", sets: "4", reps: "8-10" }]
        : [],
  }));
  assert.equal(
    workoutPlanSchema.safeParse({
      title: "Push Pull Legs",
      difficulty: "intermediate",
      schedule: weeklySchedule,
      is_active: true,
    }).success,
    true
  );
  assert.equal(
    workoutPlanSchema.safeParse({
      title: "Push Pull Legs",
      difficulty: "intermediate",
      schedule: weeklySchedule.slice(0, 6),
      is_active: true,
    }).success,
    false
  );
  assert.equal(
    workoutCompletionSchema.safeParse({
      workout_assignment_id: "550e8400-e29b-41d4-a716-446655440000",
      completed_date: "2026-03-02",
      weekday: "Monday",
      time_zone: "America/New_York",
      exercise_index: 0,
    }).success,
    true
  );
  assert.equal(
    workoutCompletionSchema.safeParse({
      workout_assignment_id: "550e8400-e29b-41d4-a716-446655440000",
      completed_date: "2026-03-02",
      weekday: "Funday",
      time_zone: "America/New_York",
      exercise_index: 0,
    }).success,
    false
  );
  assert.equal(
    statementRangeSchema.safeParse({ from: "2026-03-10", to: "2026-03-09" }).success,
    false
  );
});
