import assert from "node:assert/strict";
import test from "node:test";

// @ts-expect-error The eval harness is runtime JavaScript by design.
import { nativeResponseFromAnswers, normalizeNativeAnswers } from "../eval/src/simulator.mjs";

const questions = [
  {
    id: "storage",
    header: "Storage",
    question: "Where should state live?",
    options: [
      { label: "Database (Recommended)", description: "Durable." },
      { label: "Memory", description: "Ephemeral." }
    ]
  },
  {
    id: "expiry",
    header: "Expiry",
    question: "When should it expire?",
    options: [
      { label: "One day (Recommended)", description: "Bounded." },
      { label: "Never", description: "Persistent." }
    ]
  }
];

test("native answers keep explicit choices and free text in question order", () => {
  const normalized = normalizeNativeAnswers(questions, [
    { questionId: "expiry", answer: "Never" },
    { questionId: "unknown", answer: "ignored" },
    { questionId: "storage", answer: "  Use local files  " }
  ]);

  assert.deepEqual(normalized, [
    { questionId: "storage", answer: "Use local files" },
    { questionId: "expiry", answer: "Never" }
  ]);
});

test("confirmation requires one explicit reply even when approval is recommended", () => {
  const confirmation = [{ id: "confirm", options: [{ label: "Implement it (Recommended)" }] }];
  for (const answers of [
    [],
    [{ questionId: "other", answer: "Implement it (Recommended)" }],
    [{ questionId: "confirm", answer: " " }],
    [{ questionId: "confirm", answer: null }],
    [{ questionId: "confirm", answer: "Implement it" }, { questionId: "confirm", answer: "Revise" }]
  ]) {
    assert.throws(() => normalizeNativeAnswers(confirmation, answers), /explicit answer for "confirm"/);
  }
  const revise = [{ questionId: "confirm", answer: "Revise the brief" }];
  assert.deepEqual(normalizeNativeAnswers(confirmation, revise), revise);
  assert.throws(() => normalizeNativeAnswers([...confirmation, ...confirmation], revise), /unique ID/);
  assert.throws(() => normalizeNativeAnswers(questions, [
    { questionId: "storage", answer: "Memory" }
  ]), /explicit answer for "expiry"/);
});

test("native app-server responses map each id to its answer array", () => {
  const response = nativeResponseFromAnswers([
    { questionId: "storage", answer: "Memory" },
    { questionId: "expiry", answer: "A custom policy" }
  ]);

  assert.deepEqual(response, {
    answers: {
      storage: { answers: ["Memory"] },
      expiry: { answers: ["A custom policy"] }
    }
  });
});
