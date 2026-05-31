import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16202a",
        mist: "#eef3f7",
        pine: "#0f6b57",
        coral: "#d85b46",
        amberline: "#d98f20"
      },
      boxShadow: {
        panel: "0 8px 24px rgba(15, 23, 42, 0.08)"
      }
    }
  },
  plugins: []
} satisfies Config;
