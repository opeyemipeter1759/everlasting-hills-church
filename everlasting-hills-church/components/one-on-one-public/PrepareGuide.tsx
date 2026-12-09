import { DownloadSimple, FileText, Icon } from "@/components/icons";
import { btnPrimary } from "@/components/dashboard/one-on-one/manage/ui";

/** The annual growth template in public/. The backend attaches the same file to the "request sent" email. */
export const PREP_GUIDE_HREF = "/resources/annual-growth-template.pdf";
export const PREP_GUIDE_FILENAME = "Annual-Growth-Template.pdf";

/**
 * Shown to anyone with a one-on-one request in hand (visitor or member): the
 * planning template, and a few questions for those short on time. The point
 * is to arrive with something to say, not with every answer.
 */
export default function PrepareGuide({ pastor, className = "" }: { pastor?: string; className?: string }) {
  const who = pastor?.trim() || "your pastor";
  return (
    <section
      aria-labelledby="prepare-guide-title"
      className={`flex flex-col gap-4 rounded-2xl border border-[#E7CDD3]/60 bg-[#FFFBFC] p-6 dark:border-white/[0.09] dark:bg-white/[0.03] ${className}`}
    >
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFE8ED] text-[#87102C] dark:bg-[#87102C]/25 dark:text-[#FFB3C1]">
          <Icon icon={FileText} size={22} />
        </span>
        <div>
          <h2 id="prepare-guide-title" className="font-serif text-xl font-bold leading-tight text-[#111] dark:text-white">
            Prepare for your conversation
          </h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#3B2A2E] dark:text-white/80">
            Before your session, take some time to go through this template. It covers your walk with God, your habits, your relationships, your work or
            studies, your money and what you are learning. Going through it ahead of time will help you think about what you want to talk about, so you come
            with something to say. You don’t need to have all the answers.
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-white px-4 py-3 dark:bg-white/[0.04]">
        <p className="text-sm font-semibold text-[#111] dark:text-white">Only have a few minutes? Think about:</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-[#3B2A2E] marker:text-[#87102C] dark:text-white/75 dark:marker:text-[#FFB3C1]">
          <li>Where do you most want to grow this year?</li>
          <li>What is getting in the way?</li>
          <li>What would you like {who} to pray with you about?</li>
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <a href={PREP_GUIDE_HREF} download={PREP_GUIDE_FILENAME} className={btnPrimary}>
          <Icon icon={DownloadSimple} size={16} /> Download the template
        </a>
        <span className="text-xs text-[#7A6A6F] dark:text-white/50">PDF, 5 pages</span>
      </div>
    </section>
  );
}
