import React from 'react';

/**
 * Editorial Atelier Page Header
 * Renders page title in Cormorant Garamond serif with everyday English description
 * and optional call-to-action button or badge.
 */
export default function PageHeader({
  badge,
  title,
  description,
  action,
  className = '',
}) {
  return (
    <header className={`mb-8 sm:mb-10 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          {badge && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-atelier-sand/80 text-atelier-burgundy text-xs font-medium tracking-wide mb-3 border border-atelier-taupe/30">
              {badge}
            </div>
          )}
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-atelier-espresso leading-tight">
            {title}
          </h1>
          {description && (
            <p className="text-atelier-espresso-muted text-sm sm:text-base mt-2 max-w-2xl leading-relaxed font-light">
              {description}
            </p>
          )}
        </div>

        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="h-px bg-atelier-taupe/30 mt-6" />
    </header>
  );
}

