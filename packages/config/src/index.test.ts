import { describe, expect, it } from "vitest";
import { defaultRepoConfig, parseRepoConfig } from "./index.js";

describe("parseRepoConfig", () => {
  it("returns defaults when no repository config exists", () => {
    const result = parseRepoConfig(null);

    expect(result.ok).toBe(true);
    expect(result.config.issuepilot.auto_label).toBe(true);
    expect(result.config.pr_checks.require_linked_issue).toBe(true);
  });

  it("merges repository settings with defaults", () => {
    const result = parseRepoConfig(`
issuepilot:
  auto_reply: false
labels:
  bug:
    keywords:
      - panic
priority:
  critical:
    keywords:
      - outage
`);

    expect(result.ok).toBe(true);
    expect(result.config.issuepilot.auto_reply).toBe(false);
    expect(result.config.issuepilot.auto_label).toBe(true);
    expect(result.config.labels.bug.keywords).toEqual(["panic"]);
    expect(result.config.priority.critical.keywords).toEqual(["outage"]);
  });

  it("falls back to defaults for invalid yaml", () => {
    const result = parseRepoConfig("issuepilot: [");

    expect(result.ok).toBe(false);
    expect(result.config).toEqual(defaultRepoConfig);
  });
});
