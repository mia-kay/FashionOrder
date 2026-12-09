import React from 'react';

/**
 * Reusable Atelier Card Container
 * Provides warm cream background, delicate taupe border, and soft elevation.
 */
export default function Card({
  children,
  className = '',
  padding = 'p-6 sm:p-7',
  variant = 'default',
  ...props
}) {
  const variantStyles = {
    default: 'bg-atelier-cream border border-atelier-taupe/40 shadow-atelier',
    ivory: 'bg-atelier-ivory border border-atelier-taupe/40 shadow-sm',
    flat: 'bg-atelier-cream/60 border border-atelier-taupe/30',
    highlight: 'bg-atelier-cream border-2 border-atelier-burgundy/20 shadow-atelier-card',
  };

  return (
    <div
      className={`rounded-2xl transition-all duration-200 ${variantStyles[variant] || variantStyles.default} ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

