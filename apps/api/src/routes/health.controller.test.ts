import { ServiceUnavailableException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  it("reports process health without dependency checks", () => {
    const controller = new HealthController(createPrisma(true) as never, createQueue(true) as never);

    expect(controller.health()).toEqual({
      ok: true,
      service: "issuepilot-api"
    });
  });

  it("reports readiness when database and redis are available", async () => {
    const controller = new HealthController(createPrisma(true) as never, createQueue(true) as never);

    await expect(controller.ready()).resolves.toEqual({
      ok: true,
      checks: {
        database: true,
        redis: true
      }
    });
  });

  it("fails readiness when a dependency is unavailable", async () => {
    const controller = new HealthController(createPrisma(false) as never, createQueue(true) as never);

    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

function createPrisma(healthy: boolean) {
  return {
    client: {
      $queryRaw: vi.fn(async () => {
        if (!healthy) {
          throw new Error("database unavailable");
        }

        return [{ "?column?": 1 }];
      })
    }
  };
}

function createQueue(healthy: boolean) {
  return {
    ping: vi.fn(async () => healthy)
  };
}
