import type { SlangStatus } from "@/lib/types";

const LABEL: Record<SlangStatus, string> = {
  pending: "In review",
  approved: "Approved",
  rejected: "Needs changes",
};

export default function StatusBadge({ status }: { status: SlangStatus }) {
  return <span className={`badge badge-${status}`}>{LABEL[status]}</span>;
}
