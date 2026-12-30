"use client";

import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { normaliseHref } from "@/components/dashboard/member/articles/story-editor/useLinkEditor";

const INPUT =
  "min-w-0 flex-1 basis-40 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 px-2.5 py-1.5 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-[#87102C]/40";

/** Add, change or remove a link at the cursor. With words selected it links
 * them; with nothing selected it also asks for the words to show. */
export default function LinkBar({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  // Read once on open: the editor keeps its selection while focus is in here.
  const [editing] = useState(() => editor.isActive("link"));
  const [needsText] = useState(() => editor.state.selection.empty && !editing);
  const [href, setHref] = useState<string>(() => editor.getAttributes("link").href ?? "");
  const [text, setText] = useState("");
  const [error, setError] = useState(false);

  function apply() {
    const url = normaliseHref(href);
    if (!url) return setError(true);
    const chain = editor.chain().focus();
    if (needsText) {
      chain.insertContent({ type: "text", text: text.trim() || url, marks: [{ type: "link", attrs: { href: url } }] });
    } else {
      chain
        .extendMarkRange("link")
        .setLink({ href: url })
        .command(({ tr, commands }) => commands.setTextSelection(tr.selection.to));
    }
    // Otherwise whatever is typed next carries on as part of the link.
    chain
      .command(({ tr, state }) => {
        tr.removeStoredMark(state.schema.marks.link);
        return true;
      })
      .run();
    onClose();
  }

  function remove() {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    onClose();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      apply();
    } else if (e.key === "Escape") {
      // Close this bar only, not the dialog around it.
      e.stopPropagation();
      onClose();
      editor.commands.focus();
    }
  }

  return (
    <div className="border-b border-gray-100 dark:border-white/[0.06] bg-gray-50/60 dark:bg-white/[0.02] px-2 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {needsText && (
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Text to show"
            aria-label="Text to show"
            className={INPUT}
          />
        )}
        <input
          autoFocus
          value={href}
          onChange={(e) => {
            setHref(e.target.value);
            setError(false);
          }}
          onKeyDown={onKeyDown}
          placeholder="Paste a link, e.g. https://…"
          aria-label="Link address"
          aria-invalid={error}
          className={INPUT}
        />
        <button type="button" onClick={apply} className="rounded-lg bg-[#87102C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6E0C24]">
          {editing ? "Update link" : "Add link"}
        </button>
        {editing && (
          <button type="button" onClick={remove} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:text-white/60 dark:hover:bg-white/10">
            Remove link
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
          That doesn&apos;t look like a link. Try something like https://example.org.
        </p>
      )}
    </div>
  );
}
