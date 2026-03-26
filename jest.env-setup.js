/** Runs before setupFilesAfterEnv so `react` resolves to the development build (includes `act`). */
process.env.NODE_ENV = "test";
