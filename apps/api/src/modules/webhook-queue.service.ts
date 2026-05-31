import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { AppConfigService } from "./app-config.service.js";
import { WebhookProcessorService, type WebhookJobData } from "./webhook-processor.service.js";

@Injectable()
export class WebhookQueueService implements OnModuleInit, OnModuleDestroy {
  private connection?: Redis;
  private queue?: Queue<WebhookJobData, void, string>;
  private worker?: Worker<WebhookJobData, void, string>;

  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
    @Inject(WebhookProcessorService)
    private readonly processor: WebhookProcessorService
  ) {}

  onModuleInit(): void {
    const logRedisError = createThrottledErrorLogger("IssuePilot Redis connection error");
    const logQueueError = createThrottledErrorLogger("IssuePilot webhook queue error");
    const logWorkerError = createThrottledErrorLogger("IssuePilot webhook worker error");

    this.connection = new Redis(this.config.redisUrl, { maxRetriesPerRequest: null });
    this.connection.on("error", logRedisError);

    this.queue = new Queue<WebhookJobData, void, string>("github-webhooks", { connection: this.connection });
    this.queue.on("error", logQueueError);

    this.worker = new Worker<WebhookJobData, void, string>(
      "github-webhooks",
      async (job: Job<WebhookJobData, void, string>) => this.processor.process(job.data),
      { connection: this.connection }
    );
    this.worker.on("error", logWorkerError);
  }

  async enqueue(data: WebhookJobData): Promise<void> {
    if (!this.queue) {
      throw new Error("Webhook queue has not been initialized.");
    }

    await this.queue.add(`${data.eventName}:${data.deliveryId}`, data, {
      jobId: data.deliveryId,
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 1000,
      removeOnFail: 1000
    });
  }

  async ping(): Promise<boolean> {
    if (!this.connection) {
      return false;
    }

    try {
      return (await withTimeout(this.connection.ping(), 1500)) === "PONG";
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
    await this.connection?.quit();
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

function createThrottledErrorLogger(prefix: string): (error: Error) => void {
  let lastLoggedAt = 0;
  return (error) => {
    const now = Date.now();
    if (now - lastLoggedAt < 5000) {
      return;
    }

    lastLoggedAt = now;
    const message = error.message || error.name || "Unknown error";
    console.error(`${prefix}: ${message}`);
  };
}
