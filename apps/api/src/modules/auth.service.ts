import { ForbiddenException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { AppConfigService } from "./app-config.service.js";
import { PrismaService } from "./prisma.service.js";
import { buildCookie, createState, parseCookies, signSession, verifySession } from "./session.js";

interface GitHubTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GitHubUserResponse {
  id: number;
  login: string;
  avatar_url?: string;
}

export interface AuthenticatedUser {
  id: string;
  githubId: string;
  username: string;
  avatarUrl: string | null;
  githubAccessToken: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService
  ) {}

  createLoginRedirect(): { url: string; stateCookie: string } {
    if (!this.config.hasGitHubOAuthConfig) {
      throw new ForbiddenException("GitHub OAuth is not configured.");
    }

    const state = createState();
    const params = new URLSearchParams({
      client_id: this.config.githubClientId,
      redirect_uri: this.config.githubOAuthCallbackUrl,
      scope: "read:user repo",
      state
    });

    return {
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
      stateCookie: buildCookie("issuepilot_oauth_state", state, 600)
    };
  }

  async completeGitHubOAuth(code: string, state: string, expectedState: string | undefined): Promise<string> {
    if (!expectedState || state !== expectedState) {
      throw new UnauthorizedException("OAuth state mismatch.");
    }

    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        client_id: this.config.githubClientId,
        client_secret: this.config.githubClientSecret,
        code,
        redirect_uri: this.config.githubOAuthCallbackUrl
      })
    });

    const token = (await tokenResponse.json()) as GitHubTokenResponse;
    if (!token.access_token) {
      throw new UnauthorizedException(token.error_description ?? token.error ?? "GitHub OAuth failed.");
    }

    const profileResponse = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${token.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "IssuePilot"
      }
    });

    if (!profileResponse.ok) {
      throw new UnauthorizedException("Could not fetch GitHub user profile.");
    }

    const profile = (await profileResponse.json()) as GitHubUserResponse;
    const user = await this.prisma.client.user.upsert({
      where: { githubId: String(profile.id) },
      update: {
        username: profile.login,
        avatarUrl: profile.avatar_url ?? null,
        githubAccessToken: token.access_token
      },
      create: {
        githubId: String(profile.id),
        username: profile.login,
        avatarUrl: profile.avatar_url ?? null,
        githubAccessToken: token.access_token
      }
    });

    return buildCookie(
      "issuepilot_session",
      signSession({ userId: user.id, username: user.username }, this.config.sessionSecret),
      60 * 60 * 24 * 14
    );
  }

  async requireUser(request: Request): Promise<AuthenticatedUser> {
    const cookies = parseCookies(request.headers.cookie);
    const session = verifySession(cookies.issuepilot_session, this.config.sessionSecret);
    if (!session) {
      throw new UnauthorizedException("Authentication required.");
    }

    const user = await this.prisma.client.user.findUnique({ where: { id: session.userId } });
    if (!user) {
      throw new UnauthorizedException("Session user no longer exists.");
    }

    return user;
  }
}
