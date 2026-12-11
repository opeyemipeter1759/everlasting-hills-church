import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrepareGuide, { PREP_GUIDE_FILENAME, PREP_GUIDE_HREF } from "./PrepareGuide";

describe("PrepareGuide", () => {
  it("offers the template as a download from public/", () => {
    render(<PrepareGuide pastor="Pastor Tunde" />);
    const link = screen.getByRole("link", { name: /download the template/i });
    expect(link.getAttribute("href")).toBe(PREP_GUIDE_HREF);
    expect(link.getAttribute("download")).toBe(PREP_GUIDE_FILENAME);
    const file = join(process.cwd(), "public", PREP_GUIDE_HREF);
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file).subarray(0, 2).toString()).toBe("PK"); // a .docx is a zip
    expect(PREP_GUIDE_FILENAME).toMatch(/\.docx$/);
  });

  it("tells them they don't need every answer, and names the pastor", () => {
    render(<PrepareGuide pastor="Pastor Tunde" />);
    expect(screen.getByText(/You don’t need to have all the answers/)).toBeTruthy();
    expect(screen.queryByText(/fill in|N\/A/i)).toBeNull();
    expect(screen.getByText("What would you like Pastor Tunde to pray with you about?")).toBeTruthy();
  });

  it("falls back to 'your pastor' without a name", () => {
    render(<PrepareGuide />);
    expect(screen.getByText("What would you like your pastor to pray with you about?")).toBeTruthy();
  });
});
