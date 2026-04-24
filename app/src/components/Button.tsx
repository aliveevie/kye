import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "primary" | "ghost" | "danger";
};

export function Button({ children, variant = "primary", className = "", ...rest }: Props) {
  const base =
    "w-full rounded-2xl px-5 py-4 font-semibold transition active:scale-[0.98] disabled:active:scale-100";
  const style =
    variant === "primary"
      ? "bg-brand text-brand-ink hover:bg-brand/90"
      : variant === "danger"
        ? "bg-red-500 text-white hover:bg-red-400"
        : "bg-white/10 text-white hover:bg-white/15";
  return (
    <button className={`${base} ${style} ${className}`} {...rest}>
      {children}
    </button>
  );
}
