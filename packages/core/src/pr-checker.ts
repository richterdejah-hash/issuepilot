import type { PrCheckKey, PullRequestRiskLevel, RepoConfig } from "@issuepilot/config";
import { defaultRepoConfig } from "@issuepilot/config";

export interface PullRequestFile {
  filename: string;
  additions?: number;
  deletions?: number;
  status?: string;
}

export interface PullRequestCommit {
  message: string;
}

export interface AnalyzePullRequestInput {
  title: string;
  body?: string | null;
  changedFiles: PullRequestFile[];
  commits?: PullRequestCommit[];
  config?: RepoConfig;
}

export interface PullRequestCheck {
  key: PrCheckKey;
  passed: boolean;
  message: string;
}

export interface PullRequestCheckResult {
  checks: PullRequestCheck[];
  riskLevel: PullRequestRiskLevel;
  reviewNotes: string[];
  needsMaintainerAttention: boolean;
}

const issueLinkPattern = /\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\s+#\d+\b|#\d+/i;
const testFilePattern = /(^|\/)(__tests__|tests?|spec)\/|(\.test|\.spec)\.[cm]?[tj]sx?$/i;
const docsPattern = /(^|\/)(docs|documentation)\/|readme\.md|\.mdx?$/i;
const apiPattern = /(^|\/)(api|routes|controllers|schemas|openapi|graphql|proto)\//i;

export function analyzePullRequest(input: AnalyzePullRequestInput): PullRequestCheckResult {
  const config = input.config ?? defaultRepoConfig;
  const totalChangeSize = input.changedFiles.reduce(
    (sum, file) => sum + (file.additions ?? 0) + (file.deletions ?? 0),
    0
  );
  const files = input.changedFiles.map((file) => file.filename);
  const checks: PullRequestCheck[] = [];

  if (config.pr_checks.require_linked_issue) {
    checks.push({
      key: "linked_issue",
      passed: issueLinkPattern.test(`${input.title}\n${input.body ?? ""}`),
      message: "PR should link a related Issue, for example `Fixes #123`."
    });
  }

  const changesCode = files.some((file) => /\.(ts|tsx|js|jsx|go|rs|py|java|rb|php|cs|cpp|c|h)$/.test(file));
  if (config.pr_checks.require_tests && changesCode) {
    checks.push({
      key: "tests",
      passed: files.some((file) => testFilePattern.test(file)),
      message: "Code changes should include or update tests."
    });
  }

  if (config.pr_checks.require_docs_for_api_change && files.some((file) => apiPattern.test(file))) {
    checks.push({
      key: "docs",
      passed: files.some((file) => docsPattern.test(file)),
      message: "API-facing changes should include documentation updates."
    });
  }

  checks.push({
    key: "sensitive_files",
    passed: !files.some((file) => config.pr_checks.sensitive_files.some((pattern) => file.includes(pattern))),
    message: "Sensitive project files were changed and need maintainer attention."
  });

  checks.push({
    key: "change_size",
    passed: totalChangeSize <= config.pr_checks.large_change_threshold,
    message: `PR changes ${totalChangeSize} lines, above the configured threshold of ${config.pr_checks.large_change_threshold}.`
  });

  const commitMessages = input.commits?.map((commit) => commit.message) ?? [];
  if (commitMessages.length > 0) {
    checks.push({
      key: "commit_message",
      passed: commitMessages.every((message) => /^[a-z]+(\(.+\))?: .{8,}/i.test(message.split("\n")[0] ?? "")),
      message: "Commit messages should follow a conventional format, such as `fix: handle upload error`."
    });
  }

  const failed = checks.filter((check) => !check.passed);
  const riskLevel = inferRiskLevel(failed, totalChangeSize);

  return {
    checks,
    riskLevel,
    reviewNotes: buildReviewNotes(input, failed, totalChangeSize),
    needsMaintainerAttention: riskLevel !== "low" || failed.some((check) => check.key === "sensitive_files")
  };
}

function inferRiskLevel(failed: PullRequestCheck[], totalChangeSize: number): PullRequestRiskLevel {
  if (failed.some((check) => check.key === "sensitive_files") || totalChangeSize > 1000) {
    return "high";
  }

  if (failed.length >= 2 || failed.some((check) => check.key === "tests" || check.key === "docs")) {
    return "medium";
  }

  return "low";
}

function buildReviewNotes(input: AnalyzePullRequestInput, failed: PullRequestCheck[], totalChangeSize: number): string[] {
  const notes = [
    `Changes ${input.changedFiles.length} files with ${totalChangeSize} total line changes.`
  ];

  for (const check of failed) {
    notes.push(check.message);
  }

  return notes;
}
