import { Mail } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-kit";

export default function EmployeeEmailsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Emails" />
      <div className="glass-panel rounded-2xl">
        <EmptyState icon={<Mail />} title="Email isn't connected yet" text="Customer emails will show up here once email is set up." />
      </div>
    </div>
  );
}
