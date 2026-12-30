import { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import LinkBar from "./LinkBar";

function setup(content: string, selection: number | { from: number; to: number }) {
  const editor = new Editor({ extensions: [StarterKit], content });
  editor.commands.setTextSelection(selection);
  const onClose = vi.fn();
  render(<LinkBar editor={editor} onClose={onClose} />);
  return { editor, onClose, user: userEvent.setup() };
}
/** Types at the cursor the way a keypress does, keeping any active marks. */
const typeNext = (editor: Editor, text: string) => editor.view.dispatch(editor.state.tr.insertText(text));

describe("LinkBar", () => {
  it("links the selected words, and typing on is not part of the link", async () => {
    const { editor, onClose, user } = setup("<p>Register here</p>", { from: 10, to: 14 });
    expect(screen.queryByLabelText("Text to show")).toBeNull();
    await user.type(screen.getByLabelText("Link address"), "ehc.org/form{Enter}");
    typeNext(editor, " now");
    expect(editor.getHTML()).toMatch(/Register <a [^>]*href="https:\/\/ehc\.org\/form"[^>]*>here<\/a> now/);
    expect(onClose).toHaveBeenCalled();
  });

  it("inserts the given words when nothing is selected", async () => {
    const { editor, user } = setup("<p>Go: </p>", 5);
    await user.type(screen.getByLabelText("Text to show"), "our site");
    await user.type(screen.getByLabelText("Link address"), "https://ehc.org");
    await user.click(screen.getByRole("button", { name: "Add link" }));
    typeNext(editor, "!");
    expect(editor.getHTML()).toMatch(/<a [^>]*href="https:\/\/ehc\.org"[^>]*>our site<\/a>!/);
  });

  it("changes or removes an existing link", async () => {
    const { editor, user } = setup('<p><a href="https://old.org">here</a></p>', 3);
    expect(screen.getByLabelText("Link address")).toHaveValue("https://old.org");
    await user.click(screen.getByRole("button", { name: "Remove link" }));
    expect(editor.getHTML()).toBe("<p>here</p>");
  });

  it("refuses unsafe or malformed addresses", async () => {
    const { editor, user } = setup("<p>here</p>", { from: 1, to: 5 });
    await user.type(screen.getByLabelText("Link address"), "javascript:alert(1){Enter}");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(editor.getHTML()).toBe("<p>here</p>");
  });
});
