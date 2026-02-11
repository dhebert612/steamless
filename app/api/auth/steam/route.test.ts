import type { NextRequest } from "next/server";
import { GET } from "./route";

describe("GET /api/auth/steam", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("returns 500 when STEAM_API_KEY is not set", async () => {
    delete process.env.STEAM_API_KEY;
    const request = new Request("http://localhost:3000/api/auth/steam") as NextRequest;
    const response = await GET(request);
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Steam API key");
  });

  it("redirects to Steam login URL when API key is set", async () => {
    process.env.STEAM_API_KEY = "test-key";
    const request = new Request("http://localhost:3000/api/auth/steam") as NextRequest;
    const response = await GET(request);
    expect(response.status).toBe(307);
    const location = response.headers.get("location");
    expect(location).toContain("steamcommunity.com/openid/login");
    expect(location).toContain("openid.mode=checkid_setup");
  });
});
