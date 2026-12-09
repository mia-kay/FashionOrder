/**
 * Atelier Formatting & Status Utilities
 * Provides consistent formatting for dates, deadlines, and the 4 frozen production statuses.
 */

export const PRODUCTION_STATUSES = [
  { key: 'preparing', label: 'Preparing' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'fitting_adjustments', label: 'Fitting / Adjustments' },
  { key: 'completed', label: 'Completed' },
];

export const STATUS_CONFIG = {
  preparing: {
    key: 'preparing',
    label: 'Preparing',
    description: 'Initial consultation and preparation',
    badgeClass: 'bg-atelier-sand text-atelier-espresso-muted border-atelier-taupe/40',
    dotClass: 'bg-atelier-taupe-dark',
  },
  in_progress: {
    key: 'in_progress',
    label: 'In Progress',
    description: 'Fabric cutting and assembly underway',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    dotClass: 'bg-amber-600',
  },
  fitting_adjustments: {
    key: 'fitting_adjustments',
    label: 'Fitting / Adjustments',
    description: 'Client fitting and tailoring adjustments',
    badgeClass: 'bg-atelier-burgundy/10 text-atelier-burgundy border-atelier-burgundy/20',
    dotClass: 'bg-atelier-burgundy',
  },
  completed: {
    key: 'completed',
    label: 'Completed',
    description: 'Garment completed and delivered',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-700',
  },
};

/**
 * Get human-readable status label for one of the 4 frozen production statuses
 */
export function getStatusLabel(statusKey) {
  return STATUS_CONFIG[statusKey]?.label || statusKey || 'Unknown';
}

/**
 * Format ISO date string into readable atelier date (e.g., "14 Nov 2026")
 */
export function formatDate(dateString) {
  if (!dateString) return 'Not set';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid date';

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Format deadline with relative days context (e.g., "14 Nov 2026 (in 4 days)")
 */
export function formatDeadlineWithContext(dateString) {
  if (!dateString) return 'No deadline';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid date';

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - now.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  const formattedDate = formatDate(dateString);

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays);
    return `${formattedDate} (${daysAgo} ${daysAgo === 1 ? 'day' : 'days'} overdue)`;
  }
  if (diffDays === 0) {
    return `${formattedDate} (Due today)`;
  }
  if (diffDays === 1) {
    return `${formattedDate} (Due tomorrow)`;
  }
  return `${formattedDate} (in ${diffDays} days)`;
}
