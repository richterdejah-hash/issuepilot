import type { IssueCategory, IssuePriority, RepoConfig } from "@issuepilot/config";
import { defaultRepoConfig } from "@issuepilot/config";

export interface ExistingIssueCandidate {
  number: number;
  title: string;
  body?: string | null;
  state?: "open" | "closed";
}

export interface AnalyzeIssueInput {
  title: string;
  body?: string | null;
  config?: RepoConfig;
  existingIssues?: ExistingIssueCandidate[];
}

export interface IssueAnalysisResult {
  categoryLabels: IssueCategory[];
  priorityLabel: `priority: ${IssuePriority}`;
  needsMoreInfo: boolean;
  replyTemplateKey?: string;
  duplicateCandidates: number[];
}

const categoryLabelMap: Record<string, IssueCategory> = {
  bug: "bug",
  feature: "feature_request",
  question: "question",
  documentation: "documentation",
  invalid: "invalid",
  good_first_issue: "good_first_issue"
};

const requiredBugSignals = ["repro", "steps", "expected", "actual", "version", "environment", "logs", "stack"];

export function analyzeIssue(input: AnalyzeIssueInput): IssueAnalysisResult {
  const config = input.config ?? defaultRepoConfig;
  const haystack = normalize(`${input.title}\n${input.body ?? ""}`);
  const categoryLabels = new Set<IssueCategory>();

  for (const [configKey, rule] of Object.entries(config.labels)) {
    if (containsKeyword(haystack, rule.keywords)) {
      categoryLabels.add(categoryLabelMap[configKey] ?? (configKey as IssueCategory));
    }
  }

  if (categoryLabels.size === 0) {
    categoryLabels.add(inferFallbackCategory(haystack, input.title));
  }

  const priority = inferPriority(haystack, config);
  const needsMoreInfo = shouldRequestMoreBugInfo(haystack, categoryLabels);
  const duplicateCandidates = config.issuepilot.duplicate_detection
    ? findDuplicateCandidates(input, input.existingIssues ?? [])
    : [];

  if (duplicateCandidates.length > 0) {
    categoryLabels.add("duplicate");
  }

  return {
    categoryLabels: [...categoryLabels],
    priorityLabel: `priority: ${priority}`,
    needsMoreInfo,
    replyTemplateKey: duplicateCandidates.length > 0 ? "duplicate_issue" : needsMoreInfo ? "missing_bug_info" : undefined,
    duplicateCandidates
  };
}

function inferFallbackCategory(haystack: string, title: string): IssueCategory {
  if (title.trim().length < 8 || haystack.split(/\s+/).filter(Boolean).length < 6) {
    return "invalid";
  }

  if (haystack.includes("?") || haystack.startsWith("how ")) {
    return "question";
  }

  return "bug";
}

function inferPriority(haystack: string, config: RepoConfig): IssuePriority {
  for (const priority of ["critical", "high", "medium", "low"] as const) {
    if (containsKeyword(haystack, config.priority[priority].keywords)) {
      return priority;
    }
  }

  if (/security|data loss|all users|production down|login.*broken/.test(haystack)) {
    return "critical";
  }

  if (/crash|blocked|regression|cannot use|core/.test(haystack)) {
    return "high";
  }

  if (/typo|minor|cosmetic/.test(haystack)) {
    return "low";
  }

  return "medium";
}

function shouldRequestMoreBugInfo(haystack: string, categoryLabels: Set<IssueCategory>): boolean {
  if (!categoryLabels.has("bug")) {
    return false;
  }

  const presentSignals = requiredBugSignals.filter((signal) => haystack.includes(signal));
  return presentSignals.length < 2;
}

function findDuplicateCandidates(input: AnalyzeIssueInput, candidates: ExistingIssueCandidate[]): number[] {
  const incomingTokens = tokenSet(`${input.title}\n${input.body ?? ""}`);
  if (incomingTokens.size < 3) {
    return [];
  }

  return candidates
    .map((candidate) => ({
      number: candidate.number,
      score: jaccard(incomingTokens, tokenSet(`${candidate.title}\n${candidate.body ?? ""}`))
    }))
    .filter((candidate) => candidate.score >= 0.38)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((candidate) => candidate.number);
}

function containsKeyword(haystack: string, keywords: string[]): boolean {
  return keywords.some((keyword) => haystack.includes(normalize(keyword)));
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function tokenSet(value: string): Set<string> {
  const stopWords = new Set(["the", "a", "an", "and", "or", "to", "of", "in", "is", "it", "for", "with", "when"]);
  return new Set(
    normalize(value)
      .replace(/[^a-z0-9#\s-]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2 && !stopWords.has(token))
  );
}

function jaccard(left: Set<string>, right: Set<string>): number {
  const intersection = [...left].filter((token) => right.has(token)).length;
  const union = new Set([...left, ...right]).size;
  return union === 0 ? 0 : intersection / union;
}
