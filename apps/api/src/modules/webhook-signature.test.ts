import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyGitHubWebhookSignature } from "@issuepilot/github";

describe("GitHub webhook signature verification", () => {
  it("verifies the raw webhook body", () => {
    const body = Buffer.from(JSON.stringify({ zen: "Design for maintainer calm." }));
    const signature = `sha256=${createHmac("sha256", "secret").update(body).digest("hex")}`;

    expect(verifyGitHubWebhookSignature(body, signature, "secret")).toBe(true);
  });
});
