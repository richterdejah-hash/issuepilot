import "reflect-metadata";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./modules/app.module.js";
import { AppConfigService } from "./modules/app-config.service.js";

loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../..", ".env") });

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const config = app.get(AppConfigService);

  app.enableCors({
    origin: config.webOrigin,
    credentials: true
  });

  await app.listen(config.apiPort);
  console.log(`IssuePilot API listening on http://localhost:${config.apiPort}`);
}

void bootstrap();
