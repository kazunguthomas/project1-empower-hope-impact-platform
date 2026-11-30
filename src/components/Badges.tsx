import type { ApplicationStatus, BeneficiaryStatus, PriorityLevel } from '../types';

const statusColors: Record<string, string> = {
  active: 'bg-success-100 text-success-700 border-success-200',
  inactive: 'bg-earth-100 text-earth-700 border-earth-200',
  graduated: 'bg-info-100 text-info-700 border-info-200',
  withdrawn: 'bg-error-100 text-error-700 border-error-200',
  planning: 'bg-warning-100 text-warning-700 border-warning-200',
  completed: 'bg-info-100 text-info-700 border-info-200',
  suspended: 'bg-error-100 text-error-700 border-error-200',
  open: 'bg-success-100 text-success-700 border-success-200',
  closed: 'bg-earth-100 text-earth-700 border-earth-200',
  enrolled: 'bg-success-100 text-success-700 border-success-200',
  pending: 'bg-warning-100 text-warning-700 border-warning-200',
  under_review: 'bg-info-100 text-info-700 border-info-200',
  approved: 'bg-success-100 text-success-700 border-success-200',
  rejected: 'bg-error-100 text-error-700 border-error-200',
};

export function StatusBadge({ status }: { status: BeneficiaryStatus | ApplicationStatus | string }) {
  const color = statusColors[status] || 'bg-earth-100 text-earth-700 border-earth-200';
  return <span className={`badge ${color}`}>{status.replace(/_/g, ' ')}</span>;
}

const priorityColors: Record<string, string> = {
  low: 'bg-success-100 text-success-700 border-success-200',
  medium: 'bg-warning-100 text-warning-700 border-warning-200',
  high: 'bg-orange-100 text-orange-700 border-orange-200',
  critical: 'bg-error-100 text-error-700 border-error-200',
};

export function PriorityBadge({ level }: { level: PriorityLevel | string | null }) {
  if (!level) return <span className="badge bg-earth-100 text-earth-700 border-earth-200">—</span>;
  return <span className={`badge ${priorityColors[level] || priorityColors.medium}`}>{level}</span>;
}
