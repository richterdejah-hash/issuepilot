import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { PrismaService } from "../modules/prisma.service.js";
import { WebhookQueueService } from "../modules/webhook-queue.service.js";

@Controller()
export class HealthController {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(WebhookQueueService)
    private readonly queue: WebhookQueueService
  ) {}

  @Get("/healthz")
  health() {
    return {
      ok: true,
      service: "issuepilot-api"
    };
  }

  @Get("/readyz")
  async ready() {
    const checks = {
      database: await this.checkDatabase(),
      redis: await this.queue.ping()
    };

    if (!checks.database || !checks.redis) {
      throw new ServiceUnavailableException({
        ok: false,
        checks
      });
    }

    return {
      ok: true,
      checks
    };
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await withTimeout(this.prisma.client.$queryRaw`SELECT 1`, 1500);
      return true;
    } catch {
      return false;
    }
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise.finally(() => clearTimeout(timeout)),
    new Promise<T>((_resolve, reject) => {
      timeout = setTimeout(() => reject(new Error("Operation timed out.")), timeoutMs);
    })
  ]);
}
