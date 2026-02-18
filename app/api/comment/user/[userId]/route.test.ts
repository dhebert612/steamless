import type { NextRequest } from "next/server";
import { GET } from "./route";

function makeRequest() {
  return new Request(
    "http://localhost:3000/api/comment/user/1"
  ) as NextRequest;
}

describe("GET /api/comment/user/[userId]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when userId is not an integer", async () => {
    const response = await GET(makeRequest(), {
      params: Promise.resolve({ userId: "abc" }),
    });
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid userId");
  });
});
