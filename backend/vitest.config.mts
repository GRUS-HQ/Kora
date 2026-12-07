import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [
		cloudflareTest({
			wrangler: { configPath: "./wrangler.jsonc" },
			miniflare: {
				bindings: {
					JWT_SECRET: "test-jwt-secret",
					// Small caps so guardrail tests stay fast.
					MAX_RECORDS_PER_USER: "6",
					MAX_IMPORT_SIZE_KB: "64",
				},
			},
		}),
	],
});
