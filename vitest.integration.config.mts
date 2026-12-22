import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["tests/integration/**/*.test.ts"], env: loadEnv("", process.cwd(), "NEXT_PUBLIC_") } });
