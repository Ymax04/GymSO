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
  slugifyGymName,
} from "../src/lib/utils.ts";
import {
  createGymSchema,
  createMemberAccountSchema,
  dietPlanSchema,
  memberSchema,
  paymentSchema,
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

  assert.equal(
    workoutPlanSchema.safeParse({
      title: "Push Pull Legs",
      difficulty: "intermediate",
      schedule: [
        {
          day: "Monday",
          focus: "Push",
          exercises: [{ name: "Bench Press", sets: "4", reps: "8-10" }],
        },
      ],
      is_active: true,
    }).success,
    true
  );
});
