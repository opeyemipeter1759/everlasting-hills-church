import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SecurityTab } from "@/components/dashboard/profile/SecurityTab";

export const metadata = { title: "Change password — Dashboard" };

/** Change password on its own page, reached from the "Change password" button on the profile. */
export default function ChangePasswordPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link
        href="/dashboard/profile"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#87102C] hover:underline dark:text-[#FFB3C1]"
      >
        <ArrowLeft size={15} aria-hidden="true" /> Back to profile
      </Link>

      <section
        aria-labelledby="change-password-heading"
        className="rounded-2xl border border-[#E7CDD3]/60 bg-white p-5 shadow-sm dark:border-white/[0.09] dark:bg-white/[0.03] sm:p-6"
      >
        <h1 id="change-password-heading" className="mb-1 text-xl font-bold text-[#111] dark:text-white">
          Change password
        </h1>
        <p className="mb-5 text-sm text-[#8a7e80] dark:text-white/55">
          Choose a new password. You&apos;ll be signed out and asked to sign in again with it.
        </p>
        <SecurityTab />
      </section>
    </div>
  );
}
