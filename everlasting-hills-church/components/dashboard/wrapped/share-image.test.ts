import { afterEach, describe, expect, it, vi } from "vitest";
import { shareImage } from "./share-image";

const blob = new Blob(["png"], { type: "image/png" });

function stubDownload() {
  const click = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(click);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() }));
  return click;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("shareImage", () => {
  it("opens the share sheet when the device can share files", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });
    expect(await shareImage(blob, 2026)).toBe("shared");
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ files: [expect.any(File)] }));
  });

  it("downloads the image when the phone refuses to share", async () => {
    const click = stubDownload();
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("no", "NotAllowedError")) });
    expect(await shareImage(blob, 2026)).toBe("downloaded");
    expect(click).toHaveBeenCalled();
  });

  it("downloads when the device cannot share files", async () => {
    const click = stubDownload();
    vi.stubGlobal("navigator", {});
    expect(await shareImage(blob, 2026)).toBe("downloaded");
    expect(click).toHaveBeenCalled();
  });

  it("does nothing more when the member closes the share sheet", async () => {
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("no", "AbortError")) });
    expect(await shareImage(blob, 2026)).toBe("cancelled");
  });
});
