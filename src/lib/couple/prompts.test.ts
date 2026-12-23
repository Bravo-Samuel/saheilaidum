import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DAILY_PROMPTS, promptForDay } from "./prompts.ts";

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
});
