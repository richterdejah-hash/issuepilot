import { describe, expect, it } from "vitest";
import { analyzePullRequest } from "./pr-checker.js";

describe("analyzePullRequest", () => {
  it("requires linked issues and tests for code changes", () => {
    const result = analyzePullRequest({
      title: "Update upload validation",
      body: "Improves validation.",
      changedFiles: [{ filename: "src/upload/validator.ts", additions: 80, deletions: 20 }]
    });

    expect(result.checks.find((check) => check.key === "linked_issue")?.passed).toBe(false);
    expect(result.checks.find((check) => check.key === "tests")?.passed).toBe(false);
    expect(result.riskLevel).toBe("medium");
  });

  it("passes a small tested PR with a linked issue", () => {
    const result = analyzePullRequest({
      title: "fix: handle upload error",
      body: "Fixes #123",
      changedFiles: [
        { filename: "src/upload/validator.ts", additions: 12, deletions: 4 },
        { filename: "src/upload/validator.test.ts", additions: 20, deletions: 0 }
      ],
      commits: [{ message: "fix: handle upload error" }]
    });

    expect(result.checks.every((check) => check.passed)).toBe(true);
    expect(result.riskLevel).toBe("low");
  });
});
