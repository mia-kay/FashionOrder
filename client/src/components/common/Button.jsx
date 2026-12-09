import React from 'react';

/**
 * Reusable Atelier Button Component
 * Features large touch targets, accessible contrast, and light-luxury styling.
 */
export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'left',
  disabled = false,
  onClick,
  className = '',
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 focus:ring-offset-2 focus:ring-offset-atelier-ivory disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variantStyles = {
    primary:
      'bg-atelier-burgundy text-atelier-ivory hover:bg-atelier-burgundy-dark active:bg-atelier-burgundy-dark shadow-atelier border border-transparent',
    secondary:
      'bg-atelier-cream text-atelier-espresso hover:bg-atelier-sand active:bg-atelier-taupe/40 border border-atelier-taupe/40 shadow-sm',
    outline:
      'bg-transparent text-atelier-espresso hover:bg-atelier-cream/80 active:bg-atelier-sand border border-atelier-taupe text-atelier-espresso',
    ghost:
      'bg-transparent text-atelier-espresso hover:bg-atelier-cream text-atelier-espresso-muted hover:text-atelier-espresso',
  };

  const sizeStyles = {
    sm: 'text-xs px-3.5 py-2 rounded-lg gap-1.5 min-h-[36px]',
    md: 'text-sm px-5 py-2.5 rounded-xl gap-2 min-h-[44px]',
    lg: 'text-base px-6 py-3 rounded-xl gap-2.5 min-h-[48px]',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseStyles} ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${className}`}
      {...props}
    >
      {Icon && iconPosition === 'left' && <Icon className="w-4 h-4 shrink-0" />}
      <span>{children}</span>
      {Icon && iconPosition === 'right' && <Icon className="w-4 h-4 shrink-0" />}
    </button>
  );
}

