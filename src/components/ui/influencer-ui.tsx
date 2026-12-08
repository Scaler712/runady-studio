'use client';

import { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

// ============================================
// Design Tokens - Consistent color system
// ============================================

export const colors = {
  // Text colors - Paper hierarchy
  text: {
    primary: 'text-[#171717]',
    secondary: 'text-[#6B7280]',
    muted: 'text-[#9CA3AF]',
  },
  // Background colors
  bg: {
    page: 'bg-[#FCFCFC]',
    card: 'bg-white',
    muted: 'bg-[#F3F4F6]',
    hover: 'hover:bg-[#F3F4F6]',
  },
  // Border colors
  border: {
    default: 'border-[rgba(34,42,53,0.06)]',
    hover: 'hover:border-[#C15F3C]',
  },
  // Button colors
  button: {
    primary: 'bg-[#171717] hover:bg-[#2a2a2a] text-white',
    secondary: 'bg-white hover:bg-[#F3F4F6] text-[#6B7280] border border-[rgba(34,42,53,0.06)]',
    ghost: 'hover:bg-[#F3F4F6] text-[#6B7280] hover:text-[#171717]',
  },
  // Status colors
  status: {
    success: { bg: 'bg-emerald-50', text: 'text-emerald-600', icon: 'text-emerald-500' },
    warning: { bg: 'bg-amber-50', text: 'text-amber-600', icon: 'text-amber-500' },
    error: { bg: 'bg-red-50', text: 'text-red-600', icon: 'text-red-500' },
    info: { bg: 'bg-blue-50', text: 'text-blue-600', icon: 'text-blue-500' },
    purple: { bg: 'bg-[#C15F3C]/10', text: 'text-[#C15F3C]', icon: 'text-[#C15F3C]' },
  },
};

// ============================================
// PageHeader Component
// ============================================

interface PageHeaderProps {
  title: string;
  description?: string;
  backHref?: string;
  children?: ReactNode;
}

export function PageHeader({ title, description, backHref, children }: PageHeaderProps) {
  return (
    <div className="flex items-start justify-between mb-10">
      <div className="flex items-center gap-4">
        {backHref && (
          <Link
            href={backHref}
            className={cn(
              'p-2 rounded-xl transition-all',
              colors.text.secondary,
              colors.bg.hover
            )}
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <div>
          <h1 className={cn('text-3xl font-semibold tracking-tight', colors.text.primary)}>
            {title}
          </h1>
          {description && (
            <p className={cn('mt-2', colors.text.secondary)}>{description}</p>
          )}
        </div>
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  );
}

// ============================================
// StatCard Component
// ============================================

interface StatCardProps {
  icon: LucideIcon;
  iconColor?: 'success' | 'warning' | 'error' | 'info' | 'purple';
  value: number | string;
  label: string;
  className?: string;
}

export function StatCard({ icon: Icon, iconColor = 'purple', value, label, className }: StatCardProps) {
  const colorConfig = colors.status[iconColor];

  return (
    <div className={cn('bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5', className)} style={{ boxShadow: 'var(--shadow-card)' }}>
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', colorConfig.bg)}>
          <Icon className={cn('h-5 w-5', colorConfig.icon)} />
        </div>
        <div>
          <p className={cn('text-2xl font-semibold', colors.text.primary)}>{value}</p>
          <p className={cn('text-sm', colors.text.secondary)}>{label}</p>
        </div>
      </div>
    </div>
  );
}

// ============================================
// StatGrid Component
// ============================================

interface StatGridProps {
  children: ReactNode;
  columns?: 3 | 4;
}

export function StatGrid({ children, columns = 4 }: StatGridProps) {
  return (
    <div className={cn(
      'grid gap-4 mb-10',
      columns === 3 ? 'grid-cols-3' : 'grid-cols-4'
    )}>
      {children}
    </div>
  );
}

// ============================================
// EmptyState Component
// ============================================

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-16 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
      <div className="w-16 h-16 bg-[#F3F4F6] rounded-2xl flex items-center justify-center mx-auto mb-4">
        <Icon className={cn('h-8 w-8', colors.text.muted)} />
      </div>
      <h3 className={cn('text-lg font-medium mb-2', colors.text.primary)}>{title}</h3>
      {description && (
        <p className={cn('text-sm mb-6 max-w-md mx-auto', colors.text.secondary)}>
          {description}
        </p>
      )}
      {(actionLabel && (actionHref || onAction)) && (
        actionHref ? (
          <Link
            href={actionHref}
            className={cn(
              'inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all',
              colors.button.primary
            )}
          >
            <Plus className="h-4 w-4" />
            {actionLabel}
          </Link>
        ) : (
          <button
            onClick={onAction}
            className={cn(
              'inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all',
              colors.button.primary
            )}
          >
            <Plus className="h-4 w-4" />
            {actionLabel}
          </button>
        )
      )}
    </div>
  );
}

// ============================================
// FilterToggle Component
// ============================================

interface FilterOption {
  id: string;
  label: string;
}

interface FilterToggleProps {
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function FilterToggle({ options, value, onChange, className }: FilterToggleProps) {
  return (
    <div className={cn('bg-white p-1.5 rounded-xl border border-[rgba(34,42,53,0.06)] flex', className)}>
      {options.map((option) => (
        <button
          key={option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-all',
            value === option.id
              ? 'bg-[#171717] text-white'
              : 'text-[#6B7280] hover:text-[#171717]'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

// ============================================
// SearchInput Component
// ============================================

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  icon?: LucideIcon;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className,
  icon: Icon,
}: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      {Icon && (
        <Icon className={cn('absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4', colors.text.muted)} />
      )}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'w-full py-3 bg-white border border-[rgba(34,42,53,0.07)] rounded-xl text-[#171717] placeholder:text-[#D1D5DB]',
          'focus:outline-none focus:border-[#C15F3C] transition-all',
          Icon ? 'pl-11 pr-4' : 'px-4'
        )}
      />
    </div>
  );
}

// ============================================
// PrimaryButton Component
// ============================================

interface PrimaryButtonProps {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}

export function PrimaryButton({
  children,
  href,
  onClick,
  icon: Icon,
  disabled,
  loading,
  className,
}: PrimaryButtonProps) {
  const buttonClasses = cn(
    'inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all',
    colors.button.primary,
    disabled && 'opacity-50 cursor-not-allowed',
    className
  );

  const content = (
    <>
      {Icon && !loading && <Icon className="h-4 w-4" />}
      {loading && (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {children}
    </>
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={buttonClasses}>
        {content}
      </Link>
    );
  }

  return (
    <button onClick={onClick} disabled={disabled || loading} className={buttonClasses}>
      {content}
    </button>
  );
}

// ============================================
// SecondaryButton Component
// ============================================

interface SecondaryButtonProps {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
  disabled?: boolean;
  className?: string;
}

export function SecondaryButton({
  children,
  href,
  onClick,
  icon: Icon,
  disabled,
  className,
}: SecondaryButtonProps) {
  const buttonClasses = cn(
    'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all',
    colors.button.secondary,
    disabled && 'opacity-50 cursor-not-allowed',
    className
  );

  const content = (
    <>
      {Icon && <Icon className="h-4 w-4" />}
      {children}
    </>
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={buttonClasses}>
        {content}
      </Link>
    );
  }

  return (
    <button onClick={onClick} disabled={disabled} className={buttonClasses}>
      {content}
    </button>
  );
}

// ============================================
// Card Component
// ============================================

interface CardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  hover?: boolean;
}

export function Card({ children, className, onClick, hover }: CardProps) {
  const Component = onClick ? 'button' : 'div';

  return (
    <Component
      onClick={onClick}
      className={cn(
        'bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5 text-left',
        hover && 'hover:border-[rgba(34,42,53,0.12)] transition-all cursor-pointer',
        onClick && 'w-full',
        className
      )}
    >
      {children}
    </Component>
  );
}

// ============================================
// TipCard Component
// ============================================

interface TipCardProps {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  variant?: 'purple' | 'blue' | 'neutral';
}

export function TipCard({ icon: Icon, title, children, variant = 'purple' }: TipCardProps) {
  const variantStyles = {
    purple: 'bg-gradient-to-br from-[#C15F3C]/5 to-[#C15F3C]/10 border-[#C15F3C]/20',
    blue: 'bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-200',
    neutral: 'bg-[#F3F4F6] border-[rgba(34,42,53,0.06)]',
  };

  const textColor = variant === 'neutral' ? 'text-[#171717]' : variant === 'purple' ? 'text-[#171717]' : 'text-blue-900';
  const iconColor = variant === 'neutral' ? 'text-[#6B7280]' : variant === 'purple' ? 'text-[#C15F3C]' : 'text-blue-600';

  return (
    <div className={cn('rounded-2xl p-5 border', variantStyles[variant])} style={{ boxShadow: 'var(--shadow-card)' }}>
      <h3 className={cn('font-semibold text-sm mb-3 flex items-center gap-2', textColor)}>
        <Icon className={cn('h-4 w-4', iconColor)} />
        {title}
      </h3>
      <div className={cn('text-xs space-y-1.5', variant === 'neutral' ? 'text-[#374151]' : variant === 'purple' ? 'text-[#374151]' : 'text-blue-800')}>
        {children}
      </div>
    </div>
  );
}

// ============================================
// ContentGrid Component
// ============================================

interface ContentGridProps {
  children: ReactNode;
  columns?: 1 | 2 | 3;
}

export function ContentGrid({ children, columns = 3 }: ContentGridProps) {
  return (
    <div className={cn(
      'grid gap-4',
      columns === 1 && 'grid-cols-1',
      columns === 2 && 'grid-cols-1 md:grid-cols-2',
      columns === 3 && 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
    )}>
      {children}
    </div>
  );
}

// ============================================
// PageContainer Component
// ============================================

interface PageContainerProps {
  children: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
}

export function PageContainer({ children, maxWidth = 'xl' }: PageContainerProps) {
  const widthClasses = {
    sm: 'max-w-2xl',
    md: 'max-w-4xl',
    lg: 'max-w-5xl',
    xl: 'max-w-6xl',
    '2xl': 'max-w-7xl',
    full: 'max-w-full',
  };

  return (
    <div className={cn('mx-auto px-6 py-12', widthClasses[maxWidth])}>
      {children}
    </div>
  );
}

// ============================================
// Badge Component
// ============================================

interface BadgeProps {
  children: ReactNode;
  variant?: 'success' | 'warning' | 'error' | 'info' | 'purple' | 'neutral';
}

export function Badge({ children, variant = 'neutral' }: BadgeProps) {
  const variantStyles = {
    success: 'bg-emerald-50 text-emerald-700',
    warning: 'bg-amber-50 text-amber-700',
    error: 'bg-red-50 text-red-700',
    info: 'bg-blue-50 text-blue-700',
    purple: 'bg-[#C15F3C]/10 text-[#C15F3C]',
    neutral: 'bg-[#F3F4F6] text-[#374151]',
  };

  return (
    <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium', variantStyles[variant])}>
      {children}
    </span>
  );
}
