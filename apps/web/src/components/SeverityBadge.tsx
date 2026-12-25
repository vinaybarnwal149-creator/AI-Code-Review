import type { Severity } from '@ai-review/shared';

const STYLES: Record<Severity, { bg: string; text: string; border: string; label: string }> = {
  critical: {
    bg: 'bg-[#FDECEC]',
    text: 'text-[#B3261E]',
    border: 'border-[#F5B8B5]',
    label: 'Critical',
  },
  high: {
    bg: 'bg-[#FFF0E5]',
    text: 'text-[#A84600]',
    border: 'border-[#F4C8A8]',
    label: 'High',
  },
  medium: {
    bg: 'bg-[#FEF7E0]',
    text: 'text-[#7A5C00]',
    border: 'border-[#EBD794]',
    label: 'Medium',
  },
  low: {
    bg: 'bg-[#EBF4FA]',
    text: 'text-[#2F6690]',
    border: 'border-[#B8D7EC]',
    label: 'Low',
  },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  const s = STYLES[severity];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-[4px] border ${s.bg} ${s.text} ${s.border}`}
    >
      {s.label}
    </span>
  );
}
