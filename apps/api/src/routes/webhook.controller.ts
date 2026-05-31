import { Body, Controller, Headers, Inject, Post, Req, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { verifyGitHubWebhookSignature } from "@issuepilot/github";
import { AppConfigService } from "../modules/app-config.service.js";
import { PrismaService } from "../modules/prisma.service.js";
import { WebhookQueueService } from "../modules/webhook-queue.service.js";

@Controller()
export class WebhookController {
  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(WebhookQueueService)
    private readonly queue: WebhookQueueService
  ) {}

  @Post("/webhooks/github")
  async githubWebhook(
    @Req() request: Request & { rawBody?: Buffer },
    @Body() body: Record<string, any>,
    @Headers("x-hub-signature-256") signature: string | undefined,
    @Headers("x-github-event") eventName: string | undefined,
    @Headers("x-github-delivery") deliveryId: string | undefined
  ) {
    if (!eventName || !deliveryId) {
      throw new UnauthorizedException("Missing GitHub webhook headers.");
    }

    const rawBody = request.rawBody ?? Buffer.from(JSON.stringify(body));
    const valid = verifyGitHubWebhookSignature(rawBody, signature, this.config.githubWebhookSecret);
    if (!valid) {
      throw new UnauthorizedException("Invalid GitHub webhook signature.");
    }

    const payload = { ...body, __deliveryId: deliveryId };
    await this.prisma.client.webhookEvent.upsert({
      where: { deliveryId },
      update: {
        eventName,
        action: body.action,
        payload
      },
      create: {
        deliveryId,
        eventName,
        action: body.action,
        payload
      }
    });

    await this.queue.enqueue({ eventName, deliveryId, payload });

    return { ok: true };
  }
}
