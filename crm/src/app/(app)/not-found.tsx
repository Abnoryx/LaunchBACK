import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";

/** Shown inside the app (menu included) when a lead, deal or page doesn't exist, e.g. a deleted lead's link. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-[1400px]">
      <EmptyState icon={<SearchX className="size-7" />} title="This page doesn't exist" body="It may have been deleted, or the link is wrong."
        action={<Link href="/leads" className="label-lg text-primary">Go to Leads</Link>} />
    </div>
  );
}
