import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App.js";

describe("App", () => {
  it("shows the GitHub login screen when unauthenticated", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ message: "Authentication required." }), { status: 401 }))
    );

    render(<App />);

    expect(await screen.findByText("Sign in with GitHub")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
