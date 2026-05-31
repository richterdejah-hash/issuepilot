import { Module } from "@nestjs/common";
import { AuthController } from "../routes/auth.controller.js";
import { HealthController } from "../routes/health.controller.js";
import { RepositoriesController } from "../routes/repositories.controller.js";
import { WebhookController } from "../routes/webhook.controller.js";
import { AppConfigService } from "./app-config.service.js";
import { AuthService } from "./auth.service.js";
import { GitHubIntegrationService } from "./github-integration.service.js";
import { PrismaService } from "./prisma.service.js";
import { RepositoryAccessService } from "./repository-access.service.js";
import { WebhookProcessorService } from "./webhook-processor.service.js";
import { WebhookQueueService } from "./webhook-queue.service.js";

@Module({
  controllers: [AuthController, HealthController, RepositoriesController, WebhookController],
  providers: [
    AppConfigService,
    AuthService,
    GitHubIntegrationService,
    PrismaService,
    RepositoryAccessService,
    WebhookProcessorService,
    WebhookQueueService
  ]
})
export class AppModule {}
