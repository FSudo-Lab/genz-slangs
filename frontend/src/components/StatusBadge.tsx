import type { SlangStatus } from "@/lib/types";

const LABEL: Record<SlangStatus, string> = {
  pending: "In review",
  approved: "Approved",
  rejected: "Rejected",
};

export default function StatusBadge({ status, label }: { status: SlangStatus; label?: string }) {
  return <span className={`badge badge-${status}`}>{label ?? LABEL[status]}</span>;
}
