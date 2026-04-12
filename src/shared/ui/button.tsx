import type { ButtonHTMLAttributes, PropsWithChildren } from "react";

type ButtonProps = PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>>;

export function Button({ children, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      {...props}
      style={{
        borderRadius: "999px",
        border: "1px solid rgba(16, 35, 49, 0.12)",
        background: "#102331",
        color: "#f7f2e7",
        padding: "0.7rem 1rem",
      }}
    >
      {children}
    </button>
  );
}
