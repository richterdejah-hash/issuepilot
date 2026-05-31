import { Inject, Injectable } from "@nestjs/common";
import { analyzeIssue, analyzePullRequest, renderTemplate } from "@issuepilot/core";
import { parseRepoConfig, type PrCheckKey, type RepoConfig } from "@issuepilot/config";
import { GitHubIntegrationService } from "./github-integration.service.js";
import { PrismaService } from "./prisma.service.js";

export interface WebhookJobData {
  eventName: string;
  deliveryId: string;
  payload: Record<string, any>;
}

@Injectable()
export class WebhookProcessorService {
  constructor(
    @Inject(GitHubIntegrationService)
    private readonly github: GitHubIntegrationService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService
  ) {}

  async process(job: WebhookJobData): Promise<void> {
    try {
      if (job.eventName === "issues" && ["opened", "edited"].includes(job.payload.action)) {
        await this.processIssueEvent(job);
      } else if (
        job.eventName === "pull_request" &&
        ["opened", "synchronize", "reopened"].includes(job.payload.action)
      ) {
        await this.processPullRequestEvent(job);
      } else if (job.eventName === "check_suite" && job.payload.action === "completed") {
        await this.processCheckSuiteEvent(job);
      }

      await this.prisma.client.webhookEvent.update({
        where: { deliveryId: job.deliveryId },
        data: { processedAt: new Date(), error: null }
      });
    } catch (error) {
      await this.prisma.client.webhookEvent.update({
        where: { deliveryId: job.deliveryId },
        data: { error: error instanceof Error ? error.message : String(error) }
      });
      throw error;
    }
  }

  private async processIssueEvent(job: WebhookJobData): Promise<void> {
    const payload = job.payload;
    if (payload.issue?.pull_request) {
      return;
    }

    const repository = await this.upsertRepository(payload);
    const repoRef = { owner: repository.owner, repo: repository.name };
    const config = await this.loadRepoConfig(Number(repository.installationId), repository.id, repoRef);
    const existingIssues = await this.prisma.client.issue.findMany({
      where: {
        repoId: repository.id,
        githubIssueNumber: { not: payload.issue.number }
      },
      select: {
        githubIssueNumber: true,
        title: true,
        body: true,
        status: true
      },
      take: 100,
      orderBy: { updatedAt: "desc" }
    });

    const analysis = analyzeIssue({
      title: payload.issue.title,
      body: payload.issue.body,
      config,
      existingIssues: existingIssues.map((issue) => ({
        number: issue.githubIssueNumber,
        title: issue.title,
        body: issue.body,
        state: issue.status === "OPEN" ? "open" : "closed"
      }))
    });

    const labels = [
      ...analysis.categoryLabels.map(toGitHubIssueLabel),
      analysis.priorityLabel,
      ...(analysis.needsMoreInfo ? ["needs reproduction"] : [])
    ];

    await this.prisma.client.issue.upsert({
      where: {
        repoId_githubIssueNumber: {
          repoId: repository.id,
          githubIssueNumber: payload.issue.number
        }
      },
      update: {
        title: payload.issue.title,
        body: payload.issue.body,
        authorUsername: payload.issue.user?.login ?? null,
        authorAvatarUrl: payload.issue.user?.avatar_url ?? null,
        category: analysis.categoryLabels[0] ?? "bug",
        priority: analysis.priorityLabel,
        labels,
        needsMoreInfo: analysis.needsMoreInfo,
        duplicateNumbers: analysis.duplicateCandidates,
        status: payload.issue.state === "closed" ? "CLOSED" : "OPEN",
        githubUrl: payload.issue.html_url,
        lastActivityAt: new Date(payload.issue.updated_at)
      },
      create: {
        repoId: repository.id,
        githubIssueNumber: payload.issue.number,
        title: payload.issue.title,
        body: payload.issue.body,
        authorUsername: payload.issue.user?.login ?? null,
        authorAvatarUrl: payload.issue.user?.avatar_url ?? null,
        category: analysis.categoryLabels[0] ?? "bug",
        priority: analysis.priorityLabel,
        labels,
        needsMoreInfo: analysis.needsMoreInfo,
        duplicateNumbers: analysis.duplicateCandidates,
        status: payload.issue.state === "closed" ? "CLOSED" : "OPEN",
        githubUrl: payload.issue.html_url,
        lastActivityAt: new Date(payload.issue.updated_at)
      }
    });

    if (config.issuepilot.auto_label) {
      await this.github.client.addLabels(Number(repository.installationId), repoRef, payload.issue.number, labels);
    }

    if (config.issuepilot.auto_reply && analysis.replyTemplateKey) {
      const template = config.templates[analysis.replyTemplateKey];
      const body = renderTemplate(template, {
        duplicates: formatDuplicateList(analysis.duplicateCandidates)
      });
      await this.github.client.createIssueComment(Number(repository.installationId), repoRef, payload.issue.number, body);
    }
  }

  private async processPullRequestEvent(job: WebhookJobData): Promise<void> {
    const payload = job.payload;
    const repository = await this.upsertRepository(payload);
    const repoRef = { owner: repository.owner, repo: repository.name };
    const config = await this.loadRepoConfig(Number(repository.installationId), repository.id, repoRef);
    const files = await this.github.client.listPullRequestFiles(
      Number(repository.installationId),
      repoRef,
      payload.pull_request.number
    );
    const commits = await this.github.client.listPullRequestCommits(
      Number(repository.installationId),
      repoRef,
      payload.pull_request.number
    );
    const result = analyzePullRequest({
      title: payload.pull_request.title,
      body: payload.pull_request.body,
      changedFiles: files,
      commits,
      config
    });

    await this.prisma.client.pullRequest.upsert({
      where: {
        repoId_githubPrNumber: {
          repoId: repository.id,
          githubPrNumber: payload.pull_request.number
        }
      },
      update: {
        title: payload.pull_request.title,
        body: payload.pull_request.body,
        authorUsername: payload.pull_request.user?.login ?? null,
        authorAvatarUrl: payload.pull_request.user?.avatar_url ?? null,
        status: payload.pull_request.merged ? "MERGED" : payload.pull_request.state === "closed" ? "CLOSED" : "OPEN",
        riskLevel: result.riskLevel.toUpperCase() as "LOW" | "MEDIUM" | "HIGH",
        reviewSummary: result.reviewNotes.join("\n"),
        checkResults: toJson(result),
        githubUrl: payload.pull_request.html_url
      },
      create: {
        repoId: repository.id,
        githubPrNumber: payload.pull_request.number,
        title: payload.pull_request.title,
        body: payload.pull_request.body,
        authorUsername: payload.pull_request.user?.login ?? null,
        authorAvatarUrl: payload.pull_request.user?.avatar_url ?? null,
        status: payload.pull_request.merged ? "MERGED" : payload.pull_request.state === "closed" ? "CLOSED" : "OPEN",
        riskLevel: result.riskLevel.toUpperCase() as "LOW" | "MEDIUM" | "HIGH",
        reviewSummary: result.reviewNotes.join("\n"),
        checkResults: toJson(result),
        githubUrl: payload.pull_request.html_url
      }
    });

    const failedChecks = result.checks.filter((check) => !check.passed);
    if (config.issuepilot.auto_reply && failedChecks.length > 0) {
      await this.github.client.createIssueComment(
        Number(repository.installationId),
        repoRef,
        payload.pull_request.number,
        buildPrFeedback(failedChecks, config)
      );
    }
  }

  private async processCheckSuiteEvent(job: WebhookJobData): Promise<void> {
    const payload = job.payload;
    const repository = await this.upsertRepository(payload);
    const pullRequests = payload.check_suite?.pull_requests ?? [];

    for (const pullRequest of pullRequests) {
      const existing = await this.prisma.client.pullRequest.findUnique({
        where: {
          repoId_githubPrNumber: {
            repoId: repository.id,
            githubPrNumber: pullRequest.number
          }
        },
        select: { checkResults: true }
      });

      if (!existing) {
        continue;
      }

      await this.prisma.client.pullRequest.update({
        where: {
          repoId_githubPrNumber: {
            repoId: repository.id,
            githubPrNumber: pullRequest.number
          }
        },
        data: {
          checkResults: toJson({
            ...asObject(existing.checkResults),
            ci: {
              status: payload.check_suite.status,
              conclusion: payload.check_suite.conclusion,
              completedAt: payload.check_suite.completed_at
            }
          })
        }
      });
    }
  }

  private async upsertRepository(payload: Record<string, any>) {
    const githubRepo = payload.repository;
    const installationId = payload.installation?.id;

    if (!githubRepo || !installationId) {
      throw new Error("Webhook payload is missing repository or installation information.");
    }

    const repository = await this.prisma.client.repository.upsert({
      where: { githubRepoId: BigInt(githubRepo.id) },
      update: {
        owner: githubRepo.owner.login,
        name: githubRepo.name,
        installationId: BigInt(installationId)
      },
      create: {
        owner: githubRepo.owner.login,
        name: githubRepo.name,
        githubRepoId: BigInt(githubRepo.id),
        installationId: BigInt(installationId)
      }
    });

    await this.prisma.client.webhookEvent.updateMany({
      where: { deliveryId: payload.__deliveryId },
      data: { repoId: repository.id }
    });

    return repository;
  }

  private async loadRepoConfig(
    installationId: number,
    repoId: string,
    repoRef: { owner: string; repo: string }
  ): Promise<RepoConfig> {
    let source: string | null = null;

    try {
      source = await this.github.client.fetchRepoConfig(installationId, repoRef);
    } catch (error) {
      await this.prisma.client.repoConfig.upsert({
        where: { repoId },
        update: { source: "fallback", error: error instanceof Error ? error.message : String(error) },
        create: { repoId, source: "fallback", error: error instanceof Error ? error.message : String(error) }
      });
      return this.applyDashboardTemplates(repoId, parseRepoConfig(null).config);
    }

    const parsed = parseRepoConfig(source);
    await this.prisma.client.repoConfig.upsert({
      where: { repoId },
      update: {
        source: parsed.source,
        content: source,
        error: parsed.ok ? null : parsed.error
      },
      create: {
        repoId,
        source: parsed.source,
        content: source,
        error: parsed.ok ? null : parsed.error
      }
    });

    return this.applyDashboardTemplates(repoId, parsed.config);
  }

  private async applyDashboardTemplates(repoId: string, config: RepoConfig): Promise<RepoConfig> {
    const templates = await this.prisma.client.template.findMany({
      where: { repoId },
      select: {
        templateName: true,
        templateContent: true
      }
    });

    if (templates.length === 0) {
      return config;
    }

    return {
      ...config,
      templates: {
        ...config.templates,
        ...Object.fromEntries(templates.map((template) => [template.templateName, template.templateContent]))
      }
    };
  }
}

function toGitHubIssueLabel(category: string): string {
  return category.replaceAll("_", " ");
}

function formatDuplicateList(numbers: number[]): string {
  return numbers.map((number) => `#${number}`).join(" and ");
}

const prTemplateKeyByCheck: Partial<Record<PrCheckKey, string>> = {
  linked_issue: "pr_missing_issue",
  tests: "pr_missing_tests",
  docs: "pr_missing_docs",
  sensitive_files: "pr_sensitive_files",
  change_size: "pr_large_change",
  commit_message: "pr_commit_message"
};

function buildPrFeedback(failedChecks: { key: PrCheckKey; message: string }[], config: RepoConfig): string {
  const lines = failedChecks.map((check) => {
    const templateKey = prTemplateKeyByCheck[check.key];
    const template = templateKey ? config.templates[templateKey] : undefined;
    return toFeedbackBullet(renderTemplate(template ?? check.message, { message: check.message }));
  });
  return ["## IssuePilot PR Check", "", ...lines].join("\n");
}

function toFeedbackBullet(value: string): string {
  const lines = value.trim().split(/\r?\n/);
  const [first = "", ...rest] = lines;
  return [`- ${first}`, ...rest.map((line) => `  ${line}`)].join("\n");
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function toJson(value: unknown): any {
  return JSON.parse(JSON.stringify(value));
}
