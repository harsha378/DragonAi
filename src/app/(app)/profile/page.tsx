import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { DeleteAccountForm, PasswordForm, ProfileForm, ResumeForm } from "@/components/app/ProfileForms";
import { PageHeader, Panel, formatDate } from "@/components/app/ui";

export const metadata: Metadata = { title: "Profile · Dragon AI" };

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <>
      <PageHeader title="Profile" subtitle="The more Dragon knows about you, the more your answers sound like you." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="Your details">
          <ProfileForm
            user={{
              name: user.name,
              email: user.email,
              phone: user.phone,
              targetRole: user.targetRole,
              experience: user.experience,
              jobDescription: user.jobDescription,
            }}
          />
        </Panel>

        <div className="space-y-6">
          <div id="resume" className="scroll-mt-24">
            <Panel title="Resume">
              <ResumeForm resumeName={user.resumeName} uploadedAt={user.resumeUploadedAt ? formatDate(user.resumeUploadedAt) : null} />
            </Panel>
          </div>
          <Panel title="Change password">
            <PasswordForm />
          </Panel>
          <Panel title={<span className="text-accent-600">Delete account</span>} className="border-accent-500/20">
            <DeleteAccountForm />
          </Panel>
        </div>
      </div>
    </>
  );
}
