"use client";

import type { ProfileViewModel } from "@/components/dashboard/profile/profile-view-model";
import { ROLE_LABEL } from "./constants";
import { initialsOf, isMarried as marriedOf, tenureFrom } from "./helpers";
import { getMyMinistries } from "./ministries";
import { PageHeader } from "./PageHeader";
import { HeroAndStorySection } from "./HeroAndStorySection";
import { CompletionCard } from "./CompletionCard";
import { ContactMembershipSection } from "./ContactMembershipSection";
import { PersonalDetailsSection } from "./PersonalDetailsSection";
import { TagsSection } from "./TagsSection";
import { SocialSection } from "./SocialSection";
import { MinistrySection } from "./MinistrySection";
import { ServingSection } from "./ServingSection";
import { CertificatesSection } from "./CertificatesSection";
import { FooterCta } from "./FooterCta";
import ScrollReveal from "@/components/home/ScrollReveal";
import { SecurityTab } from "@/components/dashboard/profile/SecurityTab";

export default function ProfileView({ profile }: { profile: ProfileViewModel }) {
  const displayName = `${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim() || "Member";
  const initials = initialsOf(profile.firstName, profile.lastName);
  const isWorker = profile.role === "MEMBER" && profile.units.length > 0;
  const role = isWorker ? "Worker" : profile.role ? (ROLE_LABEL[profile.role] ?? profile.role) : "Member";
  const tenure = tenureFrom(profile.joinedAt);
  const isMarried = marriedOf(profile);
  const ministries = getMyMinistries(profile.dateOfBirth, profile.gender, isMarried);

  return (
    <div className="space-y-8">
      <PageHeader memberId={profile.id ?? null} />

      <section
        id="account-security"
        aria-labelledby="account-security-heading"
        className="rounded-2xl border border-[#E7CDD3]/60 bg-white p-5 shadow-sm dark:border-white/[0.09] dark:bg-white/[0.03] sm:p-6"
      >
        <h2 id="account-security-heading" className="mb-1 text-lg font-bold text-[#111] dark:text-white">
          Account security
        </h2>
        <p className="mb-5 text-sm text-[#8a7e80] dark:text-white/55">
          Change your password and sign out of all devices.
        </p>
        <SecurityTab />
      </section>

      <HeroAndStorySection profile={profile} displayName={displayName} initials={initials} role={role} tenure={tenure} />

      <ScrollReveal delay={0.05}>
        <CompletionCard profile={profile} />
      </ScrollReveal>

      <ContactMembershipSection profile={profile} role={role} />

      <PersonalDetailsSection profile={profile} />

      <TagsSection tags={profile.tags} />

      <SocialSection profile={profile} />

      {ministries.length > 0 && <MinistrySection ministries={ministries} />}

      <ServingSection units={profile.units} />

      <CertificatesSection />

      <FooterCta />
    </div>
  );
}
