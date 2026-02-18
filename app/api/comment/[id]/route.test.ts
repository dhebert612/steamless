import type { NextRequest } from "next/server";
import { DELETE } from "./route";

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

import { getSession } from "@/lib/session";

function makeRequest() {
  return new Request("http://localhost:3000/api/comment/1") as NextRequest;
}

describe("DELETE /api/comment/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when id is not an integer", async () => {
    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "abc" }),
    });
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid commentId");
  });

  it("returns 401 when user is not logged in", async () => {
    (getSession as jest.Mock).mockRejectedValue(new Error("No session"));

    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toContain("Not authorized");
  });
});
