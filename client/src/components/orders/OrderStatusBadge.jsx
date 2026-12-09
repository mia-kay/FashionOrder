import React from 'react';
import { STATUS_CONFIG } from '../../utils/formatters';

export default function OrderStatusBadge({ status, size = 'md', className = '' }) {
  const config = STATUS_CONFIG[status] || {
    label: status || 'Unknown',
    badgeClass: 'bg-atelier-sand text-atelier-espresso border-atelier-taupe/40',
    dotClass: 'bg-atelier-espresso-muted',
  };

  const sizeClasses = {
    sm: 'text-[11px] px-2.5 py-0.5 gap-1.5',
    md: 'text-xs px-3 py-1 gap-2',
    lg: 'text-sm px-3.5 py-1.5 gap-2.5',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium border ${config.badgeClass} ${
        sizeClasses[size] || sizeClasses.md
      } ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClass}`} />
      <span className="truncate">{config.label}</span>
    </span>
  );
}
