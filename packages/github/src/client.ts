import { App } from "@octokit/app";
import { Octokit } from "@octokit/rest";

export interface GitHubAppConfig {
  appId: string;
  privateKey: string;
}

export interface RepositoryRef {
  owner: string;
  repo: string;
}

export interface PullRequestFileRef {
  filename: string;
  additions: number;
  deletions: number;
  status: string;
}

export interface PullRequestCommitRef {
  message: string;
}

export class IssuePilotGitHubClient {
  private readonly app: App<{ Octokit: typeof Octokit }>;

  constructor(config: GitHubAppConfig) {
    this.app = new App({
      appId: config.appId,
      privateKey: config.privateKey.replaceAll("\\n", "\n"),
      Octokit
    });
  }

  async addLabels(installationId: number, repo: RepositoryRef, issueNumber: number, labels: string[]): Promise<void> {
    if (labels.length === 0) {
      return;
    }

    const octokit = await this.getInstallationOctokit(installationId);
    await octokit.issues.addLabels({
      owner: repo.owner,
      repo: repo.repo,
      issue_number: issueNumber,
      labels
    });
  }

  async createIssueComment(installationId: number, repo: RepositoryRef, issueNumber: number, body: string): Promise<void> {
    if (!body.trim()) {
      return;
    }

    const octokit = await this.getInstallationOctokit(installationId);
    await octokit.issues.createComment({
      owner: repo.owner,
      repo: repo.repo,
      issue_number: issueNumber,
      body
    });
  }

  async fetchRepoConfig(installationId: number, repo: RepositoryRef): Promise<string | null> {
    const octokit = await this.getInstallationOctokit(installationId);

    try {
      const response = await octokit.repos.getContent({
        owner: repo.owner,
        repo: repo.repo,
        path: ".issuepilot.yml"
      });

      if (!("content" in response.data) || response.data.type !== "file") {
        return null;
      }

      return Buffer.from(response.data.content, "base64").toString("utf8");
    } catch (error: unknown) {
      if (isNotFound(error)) {
        return null;
      }

      throw error;
    }
  }

  async listPullRequestFiles(installationId: number, repo: RepositoryRef, pullNumber: number): Promise<PullRequestFileRef[]> {
    const octokit = await this.getInstallationOctokit(installationId);
    const files = await octokit.paginate(octokit.pulls.listFiles, {
      owner: repo.owner,
      repo: repo.repo,
      pull_number: pullNumber,
      per_page: 100
    });

    return files.map((file) => ({
      filename: file.filename,
      additions: file.additions,
      deletions: file.deletions,
      status: file.status
    }));
  }

  async listPullRequestCommits(installationId: number, repo: RepositoryRef, pullNumber: number): Promise<PullRequestCommitRef[]> {
    const octokit = await this.getInstallationOctokit(installationId);
    const commits = await octokit.paginate(octokit.pulls.listCommits, {
      owner: repo.owner,
      repo: repo.repo,
      pull_number: pullNumber,
      per_page: 100
    });

    return commits.map((commit) => ({ message: commit.commit.message }));
  }

  async getRepositoryPermission(accessToken: string, repo: RepositoryRef, username: string): Promise<string | null> {
    const octokit = new Octokit({ auth: accessToken });

    try {
      const response = await octokit.repos.getCollaboratorPermissionLevel({
        owner: repo.owner,
        repo: repo.repo,
        username
      });

      return response.data.permission;
    } catch (error: unknown) {
      if (isNotFound(error)) {
        return null;
      }

      throw error;
    }
  }

  private async getInstallationOctokit(installationId: number) {
    return this.app.getInstallationOctokit(installationId);
  }
}

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "status" in error && error.status === 404;
}
