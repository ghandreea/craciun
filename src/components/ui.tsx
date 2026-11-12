import type { ButtonHTMLAttributes, ReactNode } from "react";

export const P = {
  tree: "M12 3l5 7h-3l4 6H6l4-6H7zM12 16v5",
  mail: "M3 5h18v14H3zM3 7l9 6 9-6",
  openMail: "M3 9l9-6 9 6v11H3zM3 9l9 6 9-6",
  gift: "M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z",
  book: "M2 4h7a3 3 0 013 3v14a2 2 0 00-2-2H2zM22 4h-7a3 3 0 00-3 3v14a2 2 0 012-2h8z",
  shuffle: "M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5",
  arrowRight: "M5 12h14M12 5l7 7-7 7",
  arrowLeft: "M19 12H5M12 19l-7-7 7-7",
  key: "M21 2l-9.6 9.6M15.5 7.5l3 3M7.5 13a4.5 4.5 0 100 9 4.5 4.5 0 000-9z",
  pen: "M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z",
  bag: "M6 2L3 6v14h18V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
  check: "M20 6L9 17l-5-5",
  x: "M18 6L6 18M6 6l12 12",
  plus: "M12 5v14M5 12h14",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 018 0v4",
  snow: "M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7",
  external: "M7 17L17 7M7 7h10v10",
  eyeOff:
    "M3 3l18 18M10.6 6.1A10 10 0 0122 12a15 15 0 01-3.2 4M6.6 6.6A15 15 0 002 12s3.6 7 10 7a9.7 9.7 0 004.4-1M9.9 9.9a3 3 0 004.2 4.2",
  undo: "M3 12a9 9 0 109-9 9.8 9.8 0 00-6.7 2.7L3 8M3 3v5h5",
  userPlus:
    "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM19 8v6M22 11h-6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
};

export function Icon({ d, className = "size-[18px]" }: { d: string; className?: string }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

const variants = {
  default: "border-line bg-panel text-ink",
  primary: "border-green bg-green text-ongreen",
  cream: "border-cream bg-cream text-[#244e3d]",
};

export function Button({
  variant = "default",
  wide,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; wide?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3.5 py-2.5 text-center text-[13px] leading-snug font-medium hover:shadow-[0_2px_8px_var(--shadow)] disabled:cursor-not-allowed disabled:border-line disabled:bg-soft disabled:text-muted disabled:hover:shadow-none ${variants[variant]} ${wide ? "w-full" : ""} ${className}`}
      {...props}
    />
  );
}

export function TextButton({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 cursor-pointer items-center gap-[7px] border-0 bg-transparent py-[7px] text-[13px] text-red underline underline-offset-4 ${className}`}
      {...props}
    />
  );
}

export const inputCls =
  "block w-full min-w-0 min-h-11 rounded-[7px] border border-inputline bg-paper px-[11px] py-2.5 text-base sm:text-[15px] leading-normal text-ink placeholder:text-muted disabled:opacity-70";

export function Field({ label, htmlFor, children }: { label: ReactNode; htmlFor: string; children: ReactNode }) {
  return (
    <div className="mb-[15px] min-w-0">
      <label htmlFor={htmlFor} className="mb-[7px] block text-[13px] font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}

export const Small = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <p className={`text-xs leading-relaxed text-muted ${className}`}>{children}</p>
);

export const ErrorText = ({ children }: { children: ReactNode }) => (
  <p className="my-[9px] text-[13px] text-red" role="alert">
    {children}
  </p>
);

export const Help = ({ icon, children }: { icon: string; children: ReactNode }) => (
  <p className="mt-[15px] flex items-start gap-2 text-xs text-muted">
    <Icon d={icon} className="mt-0.5 size-[15px]" />
    <span>{children}</span>
  </p>
);

export const Notice = ({ icon, children, className = "mb-[18px]" }: { icon: string; children: ReactNode; className?: string }) => (
  <div className={`flex items-start gap-[9px] rounded-lg bg-soft px-[15px] py-[13px] text-[13px] text-green ${className}`}>
    <Icon d={icon} className="mt-0.5 size-4" />
    <span>{children}</span>
  </div>
);

export const Status = ({ icon, children }: { icon?: string; children: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-[9px] py-1 text-xs font-medium text-green">
    {icon && <Icon d={icon} className="size-[15px]" />}
    {children}
  </span>
);

export const Eyebrow = ({ children }: { children: ReactNode }) => (
  <div className="mb-1.5 text-[11px] font-semibold tracking-[1.4px] text-red uppercase">{children}</div>
);

export function PageHeading({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  sub: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-[23px] items-center justify-between gap-[22px] sm:flex [&>button]:mt-[15px] [&>button]:w-full sm:[&>button]:mt-0 sm:[&>button]:w-auto">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="font-serif text-[28px] leading-tight tracking-[-0.5px] sm:text-[29px]">{title}</h1>
        <p className="mt-[7px] text-sm leading-[1.65] text-muted">{sub}</p>
      </div>
      {action}
    </div>
  );
}

export const Brand = () => (
  <div className="flex items-center gap-2.5 font-serif text-[23px] leading-tight tracking-[-0.6px] sm:text-[25px]">
    <span className="grid h-10 w-9 place-items-center rounded-[15px_15px_5px_5px] border border-gold text-green">
      <Icon d={P.tree} className="size-[23px]" />
    </span>
    Dragă Moșule
  </div>
);
