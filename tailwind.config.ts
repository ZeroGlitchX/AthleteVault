import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        vault: {
          ink: "#111318",
          night: "#171a21",
          red: "#d71920",
          gold: "#f2b632",
          field: "#f4f6f9"
        }
      },
      borderRadius: {
        panel: "8px"
      }
    }
  },
  plugins: []
};

export default config;
