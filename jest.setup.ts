import "@testing-library/jest-dom";
import React from "react";

// Mock next/image so tests don't depend on next.config images.remotePatterns
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: { src: string; alt?: string }) =>
    React.createElement("img", { src: props.src, alt: props.alt ?? "" }),
}));
