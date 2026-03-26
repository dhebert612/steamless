import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  dir: "./",
});

const config: Config = {
  coverageProvider: "v8",
  testEnvironment: "node",
  testMatch: ["**/*.test.ts", "**/*.test.tsx"],
  moduleNameMapper: {
    "^@crud$": "<rootDir>/lib/crud",
    "^@/(.*)$": "<rootDir>/$1",
  },
  /** Before React is loaded: production React omits `act`, breaking RTL under Jest's default NODE_ENV. */
  setupFiles: ["<rootDir>/jest.env-setup.js"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
};

export default createJestConfig(config);
