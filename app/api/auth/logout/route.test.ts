import { POST } from "./route";

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

import { getSession } from "@/lib/session";

describe("POST /api/auth/logout", () => {
  it("destroys session and returns ok", async () => {
    const mockDestroy = jest.fn();
    (getSession as jest.Mock).mockResolvedValue({
      destroy: mockDestroy,
    });
    const response = await POST();
    expect(response.status).toBe(200);
    expect(mockDestroy).toHaveBeenCalled();
    const json = await response.json();
    expect(json.ok).toBe(true);
  });
});
