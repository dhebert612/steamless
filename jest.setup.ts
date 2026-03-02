import "@testing-library/jest-dom";
import React from "react";

// Mock next/cache so unstable_cache works outside Next.js server runtime (e.g. in tests)
jest.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: unknown[]) => Promise<unknown>>(fn: T) => fn,
  revalidatePath: jest.fn(),
  revalidateTag: jest.fn(),
}));

// Mock next/image so tests don't depend on next.config images.remotePatterns
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: { src: string; alt?: string }) =>
    React.createElement("img", { src: props.src, alt: props.alt ?? "" }),
}));
