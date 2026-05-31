import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyGitHubWebhookSignature } from "./webhook.js";

describe("verifyGitHubWebhookSignature", () => {
  it("accepts valid signatures", () => {
    const payload = JSON.stringify({ action: "opened" });
    const signature = `sha256=${createHmac("sha256", "secret").update(payload).digest("hex")}`;

    expect(verifyGitHubWebhookSignature(payload, signature, "secret")).toBe(true);
  });

  it("rejects invalid signatures", () => {
    expect(verifyGitHubWebhookSignature("{}", "sha256=bad", "secret")).toBe(false);
  });
});
