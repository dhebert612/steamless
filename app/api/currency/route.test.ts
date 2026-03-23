import { PATCH } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

import { getSession } from "@/lib/session";

describe("PATCH /api/currency", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("updates session with valid currency and returns ok", async () => {
    const mockSave = jest.fn().mockResolvedValue(undefined);
    (getSession as jest.Mock).mockResolvedValue({
      currency: undefined,
      save: mockSave,
    });

    const request = new Request("http://localhost/api/currency", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency: "de" }),
    }) as NextRequest;

    const response = await PATCH(request);

    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.ok).toBe(true);
    expect(json.currency).toBe("de");
    expect(getSession).toHaveBeenCalled();
    expect(mockSave).toHaveBeenCalled();
  });

  it("falls back to default when currency is invalid", async () => {
    const mockSave = jest.fn().mockResolvedValue(undefined);
    (getSession as jest.Mock).mockResolvedValue({
      currency: undefined,
      save: mockSave,
    });

    const request = new Request("http://localhost/api/currency", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency: "invalid" }),
    }) as NextRequest;

    const response = await PATCH(request);

    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.ok).toBe(true);
    expect(json.currency).toBe("us");
  });

  it("falls back to default when body is empty", async () => {
    const mockSave = jest.fn().mockResolvedValue(undefined);
    (getSession as jest.Mock).mockResolvedValue({
      currency: undefined,
      save: mockSave,
    });

    const request = new Request("http://localhost/api/currency", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }) as NextRequest;

    const response = await PATCH(request);

    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.currency).toBe("us");
  });

  it("returns 500 when session.save fails", async () => {
    (getSession as jest.Mock).mockResolvedValue({
      currency: undefined,
      save: jest.fn().mockRejectedValue(new Error("DB error")),
    });

    const request = new Request("http://localhost/api/currency", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency: "gb" }),
    }) as NextRequest;

    const response = await PATCH(request);

    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toBe("Failed to update currency");
  });

  it("returns 500 when body is not valid JSON", async () => {
    const request = new Request("http://localhost/api/currency", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: "not json",
    }) as NextRequest;

    const response = await PATCH(request);

    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toBe("Failed to update currency");
  });
});
