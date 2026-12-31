'use client';

import type { ReactNode } from 'react';

export interface StableHoverAnchorProps {
  readonly children: ReactNode;
  readonly as?: 'div' | 'span' | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly className?: string | undefined;
  readonly innerClassName?: string | undefined;
  readonly 'data-testid'?: string | undefined;
}

export function StableHoverAnchor({
  children,
  as = 'div',
  fullWidth = false,
  className,
  innerClassName,
  'data-testid': dataTestId,
}: StableHoverAnchorProps) {
  const outerClasses = ['stable-hover-anchor', fullWidth ? 'w-full' : null, className]
    .filter(Boolean)
    .join(' ');
  const innerClasses = ['stable-hover-inner', innerClassName].filter(Boolean).join(' ');

  if (as === 'span') {
    return (
      <span className={outerClasses} data-hover-anchor="stable" data-testid={dataTestId}>
        <span className={innerClasses} data-hover-inner="true">
          {children}
        </span>
      </span>
    );
  }

  return (
    <div className={outerClasses} data-hover-anchor="stable" data-testid={dataTestId}>
      <div className={innerClasses} data-hover-inner="true">
        {children}
      </div>
    </div>
  );
}
