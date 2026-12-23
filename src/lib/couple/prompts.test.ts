import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DAILY_PROMPTS, DEFAULT_QUESTION_PREFERENCES, promptForDay, promptForProfiles, questionPoolForProfiles } from "./prompts.ts";

function dayAfter(start: string, offset: number): string {
  const [year, month, day] = start.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day! + offset));
  return date.toISOString().slice(0, 10);
}

describe("daily couple question rotation", () => {
  it("contains a substantial library of varied questions", () => {
    assert.ok(DAILY_PROMPTS.length >= 100);
    assert.ok(DAILY_PROMPTS.every((question) => question.trim().endsWith("?")));
  });

  it("does not repeat a question until the full library has rotated", () => {
    const firstCycle = Array.from(
      { length: DAILY_PROMPTS.length },
      (_, index) => promptForDay(dayAfter("2026-01-01", index)),
    );
    assert.equal(new Set(firstCycle).size, DAILY_PROMPTS.length);
    assert.deepEqual(
      promptForDay(dayAfter("2026-01-01", DAILY_PROMPTS.length)),
      firstCycle[0],
    );
  });

  it("returns the same question for the same calendar date", () => {
    assert.equal(promptForDay("2026-12-23"), promptForDay("2026-12-23"));
  });

  it("handles malformed day strings safely", () => {
    assert.equal(promptForDay("not-a-date"), DAILY_PROMPTS[0]);
    assert.equal(promptForDay("2026-02-31"), DAILY_PROMPTS[0]);
  });
  it("uses valid calendar dates to rotate questions instead of falling back to the first prompt", () => {
    assert.notEqual(promptForDay("2026-12-23"), DAILY_PROMPTS[0]);
    assert.equal(promptForDay("2026-12-23"), promptForDay("2026-12-23"));
  });

  it("includes names only when both partners opt in", () => {
    const first = { id: "a", name: "Ari", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, useNames: true } };
    const second = { id: "b", name: "Mina", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, useNames: true } };
    const oneOptedIn = questionPoolForProfiles([first, { ...second, questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES } }]);
    const bothOptedIn = questionPoolForProfiles([first, second]);
    assert.equal(oneOptedIn.some((question) => question.includes("Ari") || question.includes("Mina")), false);
    assert.equal(bothOptedIn.some((question) => question.includes("Ari") && question.includes("Mina")), true);
  });

  it("uses age-aware questions only when both partners opt in to the same age range", () => {
    const first = { id: "a", name: "Ari", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, ageAware: true, ageGroup: "18-24" as const } };
    const second = { id: "b", name: "Mina", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, ageAware: true, ageGroup: "18-24" as const } };
    const sharedAgePool = questionPoolForProfiles([first, second]);
    assert.ok(sharedAgePool.some((question) => question.includes("first jobs")));
    const mismatchPool = questionPoolForProfiles([
      first,
      { ...second, questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, ageAware: true, ageGroup: "25-34" as const } },
    ]);
    assert.equal(mismatchPool.some((question) => question.includes("first jobs")), false);
  });

  it("keeps personalized prompts consistent when partner profiles arrive in a different order", () => {
    const first = { id: "a", name: "Ari", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, useNames: true, tone: "romantic" as const } };
    const second = { id: "b", name: "Mina", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, useNames: true, tone: "romantic" as const } };
    assert.equal(
      promptForProfiles("2026-12-23", [first, second]),
      promptForProfiles("2026-12-23", [second, first]),
    );
  });

  it("returns the original shared rotation when either partner turns personalisation off", () => {
    const first = { id: "a", name: "Ari", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, enabled: false, tone: "deep" as const } };
    const second = { id: "b", name: "Mina", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, tone: "deep" as const } };
    assert.equal(promptForProfiles("2026-12-23", [first, second]), promptForDay("2026-12-23"));
  });


  it("adds relationship-stage and distance prompts only when choices are compatible", () => {
    const sharedStage = { id: "a", name: "Ari", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, relationshipStage: "married" as const, distance: "long-distance" as const } };
    const partnerSameStage = { id: "b", name: "Mina", questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, relationshipStage: "married" as const, distance: "both" as const } };
    const compatiblePool = questionPoolForProfiles([sharedStage, partnerSameStage]);
    assert.ok(compatiblePool.some((question) => question.includes("everyday life")));
    assert.ok(compatiblePool.some((question) => question.includes("video call")));

    const mismatchedStagePool = questionPoolForProfiles([
      sharedStage,
      { ...partnerSameStage, questionPreferences: { ...DEFAULT_QUESTION_PREFERENCES, relationshipStage: "dating" as const, distance: "nearby" as const } },
    ]);
    assert.equal(mismatchedStagePool.some((question) => question.includes("everyday life")), false);
    assert.equal(mismatchedStagePool.some((question) => question.includes("video call")), false);
  });

});
