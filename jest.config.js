// eslint-disable-next-line @typescript-eslint/no-var-requires
const nextJest = require("next/jest");

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: "./",
});

// Add any custom config to be passed to Jest
const customJestConfig = {
  setupFilesAfterEnv: ["<rootDir>/src/test-utils/jest.setup.js"],
  testEnvironment: "jest-environment-jsdom",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testMatch: ["**/__tests__/**/*.[jt]s?(x)", "**/?(*.)+(spec|test).[jt]s?(x)"],
  testPathIgnorePatterns: [
    "/node_modules/",
    "/.next/",
    "/.claude/",
    "/__tests__/utils/",
  ],
  collectCoverageFrom: [
    "src/**/*.{js,jsx,ts,tsx}",
    "!src/**/*.d.ts",
    "!src/**/*.stories.{js,jsx,ts,tsx}",
    "!src/**/__tests__/**",
    "!src/**/*.test.{js,jsx,ts,tsx}",
    "!src/**/*.spec.{js,jsx,ts,tsx}",
    "!src/test-utils/**",
    "!src/lib/validation-schemas.ts",
  ],
  // Coverage thresholds set to current levels (as of Nov 2024)
  // Target: Gradually increase to 70% over time
  // Current: 12.48% statements, 9.35% branches, 8.52% functions, 12.95% lines
  // See docs/TESTING.md for coverage improvement roadmap
  coverageThreshold: {
    global: {
      statements: 12, // Current: 12.48% - set to 12% to pass
      branches: 9, // Current: 9.35% - set to 9% to pass
      functions: 8, // Current: 8.52% - set to 8% to pass
      lines: 12, // Current: 12.95% - set to 12% to pass
    },
  },
  extensionsToTreatAsEsm: [".ts", ".tsx"],
  testTimeout: 10000, // 10 seconds timeout for tests
  maxWorkers: "50%", // Use half of available CPUs to avoid resource contention
};

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = async () => {
  const config = await createJestConfig(customJestConfig)();
  // These packages are ES modules only, which Jest can't load as they are. Set here because
  // next/jest adds its own pattern that skips all of node_modules.
  const esm =
    "uncrypto|domutils|domhandler|dom-serializer|domelementtype|entities";
  config.transformIgnorePatterns = [
    `/node_modules/(?!(.*/)?(${esm})/)`,
    "^.+\\.module\\.(css|sass|scss)$",
  ];
  return config;
};
