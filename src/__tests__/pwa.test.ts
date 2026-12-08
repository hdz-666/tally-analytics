import { describe, it, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useInstallPrompt, useOnline } from "@/lib/pwa";

const installEvent = (outcome: "accepted" | "dismissed") => {
  const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: string }>;
  };
  e.prompt = vi.fn().mockResolvedValue(undefined);
  e.userChoice = Promise.resolve({ outcome });
  return e;
};

describe("install prompt", () => {
  it("keeps Android's install offer and shows it on demand", async () => {
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.canPrompt).toBe(false);

    const e = installEvent("accepted");
    act(() => {
      window.dispatchEvent(e);
    });
    // The browser's own mini-bar is suppressed; we show our button instead.
    expect(e.defaultPrevented).toBe(true);
    expect(result.current.canPrompt).toBe(true);

    let accepted = false;
    await act(async () => {
      accepted = await result.current.install();
    });
    expect(e.prompt).toHaveBeenCalledOnce();
    expect(accepted).toBe(true);
    // The event can only be used once.
    expect(result.current.canPrompt).toBe(false);
  });

  it("forgets the offer once the app is installed", () => {
    const { result } = renderHook(() => useInstallPrompt());
    act(() => {
      window.dispatchEvent(installEvent("dismissed"));
    });
    expect(result.current.canPrompt).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(result.current.canPrompt).toBe(false);
  });
});

describe("useOnline", () => {
  it("follows the browser's online/offline events", () => {
    const { result } = renderHook(() => useOnline());
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(result.current).toBe(false);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(result.current).toBe(true);
  });
});
