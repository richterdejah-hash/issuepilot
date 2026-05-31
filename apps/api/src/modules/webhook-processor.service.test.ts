import { describe, expect, it, vi } from "vitest";
import { WebhookProcessorService, type WebhookJobData } from "./webhook-processor.service.js";

describe("WebhookProcessorService", () => {
  it("uses dashboard templates when posting issue replies", async () => {
    const githubClient = createGitHubClient();
    const prisma = createPrismaClient({
      templates: [{ templateName: "missing_bug_info", templateContent: "Custom missing info request." }]
    });
    const service = new WebhookProcessorService({ client: githubClient } as never, { client: prisma } as never);

    await service.process(createIssueJob());

    expect(githubClient.createIssueComment).toHaveBeenCalledWith(
      123,
      { owner: "acme", repo: "repo" },
      7,
      "Custom missing info request."
    );
  });

  it("does not post PR feedback when auto replies are disabled", async () => {
    const githubClient = createGitHubClient({
      repoConfig: "issuepilot:\n  auto_reply: false\n"
    });
    const prisma = createPrismaClient();
    const service = new WebhookProcessorService({ client: githubClient } as never, { client: prisma } as never);

    await service.process(createPullRequestJob());

    expect(githubClient.createIssueComment).not.toHaveBeenCalled();
  });
});

function createGitHubClient(options: { repoConfig?: string | null } = {}) {
  return {
    fetchRepoConfig: vi.fn(async () => options.repoConfig ?? null),
    addLabels: vi.fn(async () => undefined),
    createIssueComment: vi.fn(async () => undefined),
    listPullRequestFiles: vi.fn(async () => [
      { filename: "src/upload.ts", additions: 40, deletions: 10, status: "modified" }
    ]),
    listPullRequestCommits: vi.fn(async () => [{ message: "Update upload validation" }])
  };
}

function createPrismaClient(options: { templates?: { templateName: string; templateContent: string }[] } = {}) {
  return {
    repository: {
      upsert: vi.fn(async () => ({
        id: "repo_1",
        owner: "acme",
        name: "repo",
        githubRepoId: BigInt(456),
        installationId: BigInt(123)
      }))
    },
    webhookEvent: {
      update: vi.fn(async () => undefined),
      updateMany: vi.fn(async () => undefined)
    },
    issue: {
      findMany: vi.fn(async () => []),
      upsert: vi.fn(async () => undefined)
    },
    pullRequest: {
      upsert: vi.fn(async () => undefined)
    },
    repoConfig: {
      upsert: vi.fn(async () => undefined)
    },
    template: {
      findMany: vi.fn(async () => options.templates ?? [])
    }
  };
}

function createIssueJob(): WebhookJobData {
  return {
    eventName: "issues",
    deliveryId: "delivery_1",
    payload: {
      __deliveryId: "delivery_1",
      action: "opened",
      installation: { id: 123 },
      repository: { id: 456, owner: { login: "acme" }, name: "repo" },
      issue: {
        number: 7,
        title: "App crashes on upload",
        body: "It crashes every time.",
        state: "open",
        updated_at: "2026-05-31T00:00:00.000Z",
        html_url: "https://github.com/acme/repo/issues/7",
        user: { login: "maintainer", avatar_url: null }
      }
    }
  };
}

function createPullRequestJob(): WebhookJobData {
  return {
    eventName: "pull_request",
    deliveryId: "delivery_2",
    payload: {
      __deliveryId: "delivery_2",
      action: "opened",
      installation: { id: 123 },
      repository: { id: 456, owner: { login: "acme" }, name: "repo" },
      pull_request: {
        number: 9,
        title: "Update upload validation",
        body: "Improves validation.",
        state: "open",
        merged: false,
        html_url: "https://github.com/acme/repo/pull/9",
        user: { login: "contributor", avatar_url: null }
      }
    }
  };
}
