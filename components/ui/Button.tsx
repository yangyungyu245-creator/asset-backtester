import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ComponentPropsWithoutRef<"button"> & {
  asChild?: false;
  href?: never;
  variant?: ButtonVariant;
  size?: ButtonSize;
};

type ButtonHrefProps = ComponentPropsWithoutRef<typeof Link> & {
  asChild?: false;
  children: ReactNode;
  className?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
};

type ButtonLinkProps = ComponentPropsWithoutRef<typeof Link> & {
  asChild: true;
  children: ReactNode;
  className?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
};

const baseClass =
  "inline-flex items-center justify-center rounded-full border text-[14px] font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-40";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-primary text-page hover:opacity-85",
  secondary:
    "border-transparent bg-card-subtle text-primary hover:bg-border",
  ghost:
    "border-transparent bg-transparent text-primary hover:bg-card-subtle",
  danger: "border-up bg-up text-white hover:bg-up/90",
  outline:
    "border-border-strong bg-transparent text-primary hover:bg-card-subtle",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3",
  md: "h-11 px-5",
  lg: "h-13 min-h-[52px] px-7 text-[15px]",
};

export function Button(props: ButtonProps | ButtonHrefProps | ButtonLinkProps) {
  const variant = props.variant ?? "primary";
  const size = props.size ?? "md";
  const className = props.className
    ? `${baseClass} ${sizeClasses[size]} ${variantClasses[variant]} ${props.className}`
    : `${baseClass} ${sizeClasses[size]} ${variantClasses[variant]}`;

  if (props.asChild || ("href" in props && props.href !== undefined)) {
    const {
      asChild: _asChild,
      className: _className,
      variant: _variant,
      size: _size,
      ...linkProps
    } = props;
    return <Link className={className} {...linkProps} />;
  }

  const {
    asChild: _asChild,
    className: _className,
    variant: _variant,
    size: _size,
    ...buttonProps
  } = props;
  return <button className={className} {...buttonProps} />;
}
