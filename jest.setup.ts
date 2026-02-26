import "@testing-library/jest-dom";
import React from "react";

// Mock next/image so tests don't depend on next.config images.remotePatterns
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: { src: string; alt?: string }) =>
    React.createElement("img", { src: props.src, alt: props.alt ?? "" }),
}));

// Mock redis-cache to avoid connecting to Redis during tests
jest.mock("@/lib/redis-cache", () => ({
  getCachedJson: jest.fn(async () => null),
  setCachedJson: jest.fn(async () => undefined),
}));
