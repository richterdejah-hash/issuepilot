import { Injectable } from "@nestjs/common";

@Injectable()
export class AppConfigService {
  readonly apiPort = Number(process.env.API_PORT ?? 4000);
  readonly webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
  readonly redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
  readonly githubAppId = process.env.GITHUB_APP_ID ?? "";
  readonly githubAppPrivateKey = process.env.GITHUB_APP_PRIVATE_KEY ?? "";
  readonly githubWebhookSecret = process.env.GITHUB_WEBHOOK_SECRET ?? "";
  readonly githubClientId = process.env.GITHUB_CLIENT_ID ?? "";
  readonly githubClientSecret = process.env.GITHUB_CLIENT_SECRET ?? "";
  readonly githubOAuthCallbackUrl =
    process.env.GITHUB_OAUTH_CALLBACK_URL ?? `http://localhost:${this.apiPort}/auth/github/callback`;
  readonly sessionSecret = process.env.SESSION_SECRET ?? "change-me-in-development";

  get hasGitHubAppConfig(): boolean {
    return Boolean(this.githubAppId && this.githubAppPrivateKey);
  }

  get hasGitHubOAuthConfig(): boolean {
    return Boolean(this.githubClientId && this.githubClientSecret);
  }
}
