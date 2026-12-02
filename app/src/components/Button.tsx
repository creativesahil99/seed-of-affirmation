import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'blue' | 'secondary' | 'outline' | 'text';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  iconOnly?: boolean;
}

export function Button({
  variant = 'primary',
  fullWidth = false,
  iconOnly = false,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const variantClass = variant === 'primary' ? '' : variant;
  const classes = [
    'btn',
    variantClass,
    fullWidth ? 'full' : '',
    iconOnly ? 'icon-only' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return <button type={type} className={classes} {...rest} />;
}
