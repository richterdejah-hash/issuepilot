import { describe, expect, it } from "vitest";
import { analyzeIssue } from "./issue-analyzer.js";

describe("analyzeIssue", () => {
  it("classifies crash reports as high-priority bugs with missing info", () => {
    const result = analyzeIssue({
      title: "The app crashes when I upload a large file",
      body: "It crashes every time."
    });

    expect(result.categoryLabels).toContain("bug");
    expect(result.priorityLabel).toBe("priority: high");
    expect(result.needsMoreInfo).toBe(true);
    expect(result.replyTemplateKey).toBe("missing_bug_info");
  });

  it("marks login outages as critical", () => {
    const result = analyzeIssue({
      title: "Login is completely broken for all users after latest release",
      body: "All users are blocked in production."
    });

    expect(result.categoryLabels).toContain("bug");
    expect(result.priorityLabel).toBe("priority: critical");
  });

  it("detects likely duplicates", () => {
    const result = analyzeIssue({
      title: "Upload crashes for large files",
      body: "Uploading a large file crashes the app.",
      existingIssues: [
        { number: 128, title: "Large file upload crashes app", body: "Crash during upload" },
        { number: 143, title: "Need dark mode", body: "Please add dark mode" }
      ]
    });

    expect(result.categoryLabels).toContain("duplicate");
    expect(result.duplicateCandidates).toEqual([128]);
  });
});
