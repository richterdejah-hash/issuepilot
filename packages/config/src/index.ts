import YAML from "yaml";
import { z } from "zod";

export const issueCategorySchema = z.enum([
  "bug",
  "feature_request",
  "question",
  "documentation",
  "duplicate",
  "invalid",
  "good_first_issue"
]);

export const issuePrioritySchema = z.enum(["critical", "high", "medium", "low"]);
export const pullRequestRiskLevelSchema = z.enum(["low", "medium", "high"]);
export const prCheckKeySchema = z.enum([
  "linked_issue",
  "tests",
  "docs",
  "commit_message",
  "sensitive_files",
  "change_size"
]);

export type IssueCategory = z.infer<typeof issueCategorySchema>;
export type IssuePriority = z.infer<typeof issuePrioritySchema>;
export type PullRequestRiskLevel = z.infer<typeof pullRequestRiskLevelSchema>;
export type PrCheckKey = z.infer<typeof prCheckKeySchema>;

const keywordRuleSchema = z.object({
  keywords: z.array(z.string()).default([])
});

const repoConfigSchema = z.object({
  issuepilot: z
    .object({
      auto_label: z.boolean().default(true),
      auto_reply: z.boolean().default(true),
      duplicate_detection: z.boolean().default(true)
    })
    .default({}),
  labels: z
    .object({
      bug: keywordRuleSchema.default({ keywords: [] }),
      feature: keywordRuleSchema.default({ keywords: [] }),
      question: keywordRuleSchema.default({ keywords: [] }),
      documentation: keywordRuleSchema.default({ keywords: [] }),
      invalid: keywordRuleSchema.default({ keywords: [] }),
      good_first_issue: keywordRuleSchema.default({ keywords: [] })
    })
    .default({}),
  priority: z
    .object({
      critical: keywordRuleSchema.default({ keywords: [] }),
      high: keywordRuleSchema.default({ keywords: [] }),
      medium: keywordRuleSchema.default({ keywords: [] }),
      low: keywordRuleSchema.default({ keywords: [] })
    })
    .default({}),
  pr_checks: z
    .object({
      require_linked_issue: z.boolean().default(true),
      require_tests: z.boolean().default(true),
      require_docs_for_api_change: z.boolean().default(true),
      large_change_threshold: z.number().int().positive().default(500),
      sensitive_files: z.array(z.string()).default([
        ".github/workflows/",
        "package.json",
        "pnpm-lock.yaml",
        "yarn.lock",
        "package-lock.json",
        ".env",
        "Dockerfile",
        "docker-compose.yml"
      ])
    })
    .default({}),
  templates: z.record(z.string()).default({})
});

export type RepoConfig = z.infer<typeof repoConfigSchema>;

export const defaultRepoConfig: RepoConfig = {
  issuepilot: {
    auto_label: true,
    auto_reply: true,
    duplicate_detection: true
  },
  labels: {
    bug: {
      keywords: ["bug", "crash", "error", "failed", "broken", "exception", "regression"]
    },
    feature: {
      keywords: ["feature", "request", "support", "add", "enhancement", "proposal"]
    },
    question: {
      keywords: ["question", "how do i", "how to", "usage", "help", "?"]
    },
    documentation: {
      keywords: ["docs", "documentation", "readme", "guide", "typo", "example"]
    },
    invalid: {
      keywords: ["no details", "help me", "urgent", "asap"]
    },
    good_first_issue: {
      keywords: ["good first issue", "beginner", "starter", "easy", "first contribution"]
    }
  },
  priority: {
    critical: {
      keywords: ["security", "data loss", "login broken", "crash all users", "all users", "production down"]
    },
    high: {
      keywords: ["regression", "blocked", "core feature", "major", "cannot use", "production"]
    },
    medium: {
      keywords: ["important", "confusing", "workaround", "intermittent"]
    },
    low: {
      keywords: ["minor", "cosmetic", "typo", "nice to have"]
    }
  },
  pr_checks: {
    require_linked_issue: true,
    require_tests: true,
    require_docs_for_api_change: true,
    large_change_threshold: 500,
    sensitive_files: [
      ".github/workflows/",
      "package.json",
      "pnpm-lock.yaml",
      "yarn.lock",
      "package-lock.json",
      ".env",
      "Dockerfile",
      "docker-compose.yml"
    ]
  },
  templates: {
    missing_bug_info:
      "Thanks for reporting this issue.\n\nPlease provide reproduction steps, expected behavior, actual behavior, and environment details.",
    duplicate_issue:
      "This issue may be related to {{duplicates}}. Please check those discussions first. If your problem is different, please provide more details.",
    pr_missing_issue:
      "Thanks for your contribution. Please link this PR to a related Issue, for example: `Fixes #123`.",
    pr_missing_tests:
      "This PR changes core logic but does not include tests. Please add test cases before review.",
    pr_missing_docs:
      "This PR changes API-facing code. Please update the related documentation or note why docs are not needed.",
    pr_sensitive_files:
      "This PR changes sensitive project files. A maintainer should review the impact carefully before merge.",
    pr_large_change:
      "This PR is larger than the configured review threshold. Consider splitting it or explaining the review plan.",
    pr_commit_message:
      "Please keep commit messages in a conventional format, such as `fix: handle upload error`.",
    welcome_contributor:
      "Welcome to the project! Thanks for your first contribution.\n\nBefore review, please read CONTRIBUTING.md and the development setup guide."
  }
};

export type ParseRepoConfigResult =
  | { ok: true; config: RepoConfig; source: "default" | "repository" }
  | { ok: false; config: RepoConfig; error: string; source: "fallback" };

export function parseRepoConfig(source?: string | null): ParseRepoConfigResult {
  if (!source?.trim()) {
    return { ok: true, config: defaultRepoConfig, source: "default" };
  }

  try {
    const parsed = YAML.parse(source);
    const merged = deepMerge(defaultRepoConfig, parsed ?? {});
    return { ok: true, config: repoConfigSchema.parse(merged), source: "repository" };
  } catch (error) {
    return {
      ok: false,
      config: defaultRepoConfig,
      error: error instanceof Error ? error.message : "Unknown configuration parse error",
      source: "fallback"
    };
  }
}

function deepMerge<T>(base: T, override: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return (override === undefined ? base : override) as T;
  }

  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const existing = (base as Record<string, unknown>)[key];
    result[key] = isPlainObject(existing) && isPlainObject(value) ? deepMerge(existing, value) : value;
  }

  return result as T;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
