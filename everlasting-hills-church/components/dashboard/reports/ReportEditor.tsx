"use client";

import { useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import { PROSE_CLASSES } from "./report-text-utils";
import EditorToolbar from "./EditorToolbar";
import LinkBar from "./LinkBar";
import { uploadEmailFile } from "@/lib/api/emails";
import { showToast } from "@/components/ui/toast/toast";

/** A real formatting toolbar (Tiptap/ProseMirror) instead of a plain textarea —
 * bold/italic/underline/strike, headings, lists, quotes, a divider, undo/redo.
 * Output is sanitized-by-construction: the schema only ever emits the elements
 * above, so there's no path for a user to inject arbitrary HTML/script tags. */
export default function ReportEditor({
  value,
  onChange,
  placeholder = "Write your report…",
  minHeight = 220,
  variant = "report",
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  /** "email" renders the content in the house email font (Arial, 11pt) so what
   * you compose looks like what gets delivered — see notifications/templates/layout.ts. */
  variant?: "report" | "email";
}) {
  const isEmail = variant === "email";
  const contentClass = isEmail ? "leading-relaxed [&_a]:text-[#87102C] dark:[&_a]:text-[#e8768a] [&_a]:underline" : "text-[15px] leading-relaxed";
  const contentStyle = isEmail ? { fontFamily: "Arial, Helvetica, sans-serif", fontSize: "11pt" } : undefined;
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2] },
        // Clicking a link while composing should place the cursor, not leave the page.
        ...(isEmail ? { link: { openOnClick: false, defaultProtocol: "https" } } : {}),
      }),
      Underline,
      Placeholder.configure({ placeholder }),
      // Inline images are an email-only affordance: the blast template sizes
      // them for the 560px card, whereas report rendering has no such handling.
      ...(isEmail ? [Image.configure({ inline: false, allowBase64: false })] : []),
    ],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: { class: contentClass },
    },
  });

  async function handleImagePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editor) return;
    setUploadingImage(true);
    try {
      const { url } = await uploadEmailFile(file);
      editor.chain().focus().setImage({ src: url, alt: file.name }).run();
    } catch (err) {
      showToast.error((err as Error).message || "Couldn't upload that image");
    } finally {
      setUploadingImage(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 transition-all focus-within:border-[#87102C]/40 focus-within:ring-2 focus-within:ring-[#87102C]/20">
      {isEmail && (
        <input ref={imageInputRef} type="file" accept="image/*" onChange={handleImagePicked} className="hidden" />
      )}
      {editor && (
        <EditorToolbar
          editor={editor}
          onLink={isEmail ? () => setLinkOpen((o) => !o) : undefined}
          onInsertImage={isEmail ? () => imageInputRef.current?.click() : undefined}
          uploadingImage={uploadingImage}
        />
      )}
      {editor && linkOpen && <LinkBar editor={editor} onClose={() => setLinkOpen(false)} />}
      <div style={{ minHeight, ...contentStyle }} className={`px-3.5 py-3 text-gray-900 dark:text-white ${PROSE_CLASSES}`}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
