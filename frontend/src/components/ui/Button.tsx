import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { cn } from "@/utils/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

const sizes: Record<Size, string> = {
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

export const buttonClasses = (
  variant: Variant = "primary",
  size: Size = "md",
  extra?: string,
) =>
  cn(
    "inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold tracking-wide transition-all duration-200",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080d1b]",
    "disabled:pointer-events-none disabled:opacity-50",
    variant === "primary"
      ? "bg-violet-500 text-white shadow-lg shadow-violet-500/20 hover:bg-violet-400"
      : variant === "secondary"
        ? "border border-white/15 bg-white/5 text-slate-200 hover:border-violet-400/50 hover:bg-white/10"
        : "text-slate-300 hover:bg-white/10 hover:text-white",
    sizes[size],
    extra,
  );

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { variant, size, loading, icon, children, className, disabled, ...rest },
    ref,
  ) {
    return (
      <button
        ref={ref}
        className={buttonClasses(variant, size, className)}
        disabled={disabled || loading}
        {...rest}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          icon
        )}
        {children}
      </button>
    );
  },
);

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  size?: Size;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...rest} />
  );
}