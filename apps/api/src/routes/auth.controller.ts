import { Controller, Get, Inject, Post, Query, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { AppConfigService } from "../modules/app-config.service.js";
import { AuthService } from "../modules/auth.service.js";
import { buildCookie, parseCookies } from "../modules/session.js";

@Controller()
export class AuthController {
  constructor(
    @Inject(AuthService)
    private readonly auth: AuthService,
    @Inject(AppConfigService)
    private readonly config: AppConfigService
  ) {}

  @Get("/auth/github/login")
  login(@Res() response: Response): void {
    const redirect = this.auth.createLoginRedirect();
    response.setHeader("Set-Cookie", redirect.stateCookie);
    response.redirect(redirect.url);
  }

  @Get("/auth/github/callback")
  async callback(
    @Query("code") code: string,
    @Query("state") state: string,
    @Req() request: Request,
    @Res() response: Response
  ): Promise<void> {
    const cookies = parseCookies(request.headers.cookie);
    const sessionCookie = await this.auth.completeGitHubOAuth(code, state, cookies.issuepilot_oauth_state);
    response.setHeader("Set-Cookie", [
      sessionCookie,
      buildCookie("issuepilot_oauth_state", "", 0)
    ]);
    response.redirect(this.config.webOrigin);
  }

  @Post("/auth/logout")
  logout(@Res() response: Response): void {
    response.setHeader("Set-Cookie", buildCookie("issuepilot_session", "", 0));
    response.status(204).send();
  }

  @Get("/me")
  async me(@Req() request: Request) {
    const user = await this.auth.requireUser(request);
    return {
      id: user.id,
      githubId: user.githubId,
      username: user.username,
      avatarUrl: user.avatarUrl
    };
  }
}
