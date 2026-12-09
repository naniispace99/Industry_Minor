import { describe, expect, it } from "vitest";
import {
  assertWorkspaceRole,
  canManageWorkspaceSettings,
  canWriteWorkspace,
} from "@/lib/permissions/workspace";
import { isAuthPath, isProtectedPath } from "@/lib/supabase/middleware";
import { createAdminClient } from "@/lib/supabase/admin";

describe("security and route guards", () => {
  it("identifies protected and auth routes accurately", () => {
    expect(isProtectedPath("/dashboard")).toBe(true);
    expect(isProtectedPath("/invoices/123")).toBe(true);
    expect(isProtectedPath("/clients")).toBe(true);
    expect(isProtectedPath("/settings/reminders")).toBe(true);
    expect(isProtectedPath("/onboarding")).toBe(true);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/privacy")).toBe(false);

    expect(isAuthPath("/login")).toBe(true);
    expect(isAuthPath("/signup")).toBe(true);
    expect(isAuthPath("/dashboard")).toBe(false);
  });

  it("enforces workspace role permissions", () => {
    expect(canWriteWorkspace("owner")).toBe(true);
    expect(canWriteWorkspace("member")).toBe(true);
    expect(canWriteWorkspace("viewer")).toBe(false);

    expect(canManageWorkspaceSettings("owner")).toBe(true);
    expect(canManageWorkspaceSettings("admin")).toBe(true);
    expect(canManageWorkspaceSettings("member")).toBe(false);

    expect(() =>
      assertWorkspaceRole("viewer", ["owner", "admin", "member"], "create invoices")
    ).toThrow();
  });

  it("blocks admin client instantiation in simulated browser globals", () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {};
    try {
      expect(() => createAdminClient()).toThrow(/browser/i);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });
});
