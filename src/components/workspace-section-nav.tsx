import Link from "next/link";

export type WorkspaceNavIcon =
  | "announcements"
  | "attendance"
  | "chat"
  | "game"
  | "import"
  | "league"
  | "overview"
  | "player"
  | "roster"
  | "schedule"
  | "standings"
  | "settings";

export type WorkspaceNavItem = {
  key: string;
  label: string;
  href?: string;
  icon: WorkspaceNavIcon;
  title?: string;
  disabled?: boolean;
};

export function WorkspaceSectionNav({
  activeKey,
  ariaLabel,
  items
}: {
  activeKey: string;
  ariaLabel: string;
  items: WorkspaceNavItem[];
}) {
  return (
    <nav
      aria-label={ariaLabel}
      className="sticky top-2 z-20 flex gap-2 overflow-x-auto overflow-y-hidden rounded-panel border border-slate-200 bg-white/95 p-2 shadow-[0_12px_28px_rgba(17,19,24,.08)] backdrop-blur [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        const className = [
          "group inline-flex min-h-[58px] min-w-[76px] shrink-0 flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-center text-[11px] font-black uppercase leading-none transition sm:min-w-[88px]",
          item.disabled
            ? "cursor-not-allowed bg-slate-100 text-slate-400"
            : isActive
              ? "bg-vault-night text-white shadow-[0_14px_30px_rgba(17,19,24,.16)]"
              : "bg-slate-50 text-slate-600 hover:bg-white hover:text-vault-red hover:shadow-sm"
        ].join(" ");

        if (item.disabled || !item.href) {
          return (
            <span
              aria-disabled="true"
              className={className}
              key={item.key}
              title={item.title}
            >
              <WorkspaceNavGlyph icon={item.icon} />
              <span>{item.label}</span>
            </span>
          );
        }

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={className}
            href={item.href}
            key={item.key}
            title={item.title}
          >
            <WorkspaceNavGlyph icon={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function WorkspaceNavGlyph({ icon }: { icon: WorkspaceNavIcon }) {
  const className = "h-5 w-5";

  if (icon === "roster") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }

  if (icon === "schedule") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect height="18" rx="2" width="18" x="3" y="4" />
        <path d="M3 10h18" />
      </svg>
    );
  }

  if (icon === "announcements") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="m3 11 18-5v12L3 14z" />
        <path d="M11.6 16.4 13 21H8l-1.8-5.5" />
      </svg>
    );
  }

  if (icon === "chat") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />
        <path d="M8 10h.01" />
        <path d="M12 10h.01" />
        <path d="M16 10h.01" />
      </svg>
    );
  }

  if (icon === "settings") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21H9.6v-.1A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3V9.6h.1A1.7 1.7 0 0 0 4.6 8.5a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.1A1.7 1.7 0 0 0 15.5 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.36.26.6.62.6 1.05v3.9c0 .43-.24.8-.6 1.05Z" />
      </svg>
    );
  }

  if (icon === "league") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M3 21h18" />
        <path d="M5 21V8l7-5 7 5v13" />
        <path d="M9 21v-6h6v6" />
      </svg>
    );
  }

  if (icon === "standings") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M4 20V10" />
        <path d="M10 20V4" />
        <path d="M16 20v-7" />
        <path d="M22 20H2" />
      </svg>
    );
  }

  if (icon === "player") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <circle cx="12" cy="7" r="4" />
        <path d="M5.5 21a6.5 6.5 0 0 1 13 0" />
        <path d="m16 3 2-2" />
      </svg>
    );
  }

  if (icon === "game") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M5.7 5.7c3.5 3.5 9.1 9.1 12.6 12.6" />
        <path d="M18.3 5.7 5.7 18.3" />
        <path d="M3.3 10.2c5.8-1.7 11.6-1.7 17.4 0" />
      </svg>
    );
  }

  if (icon === "attendance") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    );
  }

  if (icon === "import") {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 21h14" />
      </svg>
    );
  }

  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M3 11 12 3l9 8" />
      <path d="M5 10v11h14V10" />
      <path d="M9 21v-6h6v6" />
    </svg>
  );
}
