import { Inject, Injectable } from "@nestjs/common";
import { IssuePilotGitHubClient, type RepositoryRef } from "@issuepilot/github";
import { AppConfigService } from "./app-config.service.js";

@Injectable()
export class GitHubIntegrationService {
  private appClient?: IssuePilotGitHubClient;

  constructor(@Inject(AppConfigService) private readonly config: AppConfigService) {}

  get client(): IssuePilotGitHubClient {
    if (!this.config.hasGitHubAppConfig) {
      throw new Error("GitHub App credentials are not configured.");
    }

    this.appClient ??= new IssuePilotGitHubClient({
      appId: this.config.githubAppId,
      privateKey: this.config.githubAppPrivateKey
    });

    return this.appClient;
  }

  async userCanMaintainRepository(accessToken: string, repo: RepositoryRef, username: string): Promise<boolean> {
    const permission = await this.client.getRepositoryPermission(accessToken, repo, username);
    return permission === "admin" || permission === "maintain" || permission === "write";
  }
}
