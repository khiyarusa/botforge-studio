import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "forge"
  | "mascot"
  | "new"
  | "template"
  | "continue"
  | "learn"
  | "examples"
  | "settings"
  | "sun"
  | "moon"
  | "globe"
  | "close"
  | "arrow"
  | "check"
  | "sparkles"
  | "undo"
  | "redo"
  | "zoom-in"
  | "zoom-out"
  | "fit"
  | "copy"
  | "group"
  | "collapse"
  | "expand"
  | "tidy"
  | "save"
  | "folder"
  | "export"
  | "bug"
  | "search";

interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
}

const paths: Record<IconName, ReactNode> = {
  forge: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" fill="currentColor" opacity="0.18" />
      <rect x="7" y="7" width="10" height="10" rx="3" fill="currentColor" />
      <path
        d="M12 8.6l1.2 2.2 2.2 1.2-2.2 1.2L12 15.4l-1.2-2.2L8.6 12l2.2-1.2L12 8.6z"
        fill="var(--color-surface, #fff)"
      />
    </>
  ),
  mascot: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="6" fill="currentColor" opacity="0.2" />
      <circle cx="8.6" cy="11" r="1.4" fill="currentColor" />
      <circle cx="15.4" cy="11" r="1.4" fill="currentColor" />
      <path
        d="M8.5 15c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M12 1.8l.8 1.6 1.6.8-1.6.8L12 6.6l-.8-1.6-1.6-.8 1.6-.8L12 1.8z"
        fill="currentColor"
      />
    </>
  ),
  new: (
    <>
      <path
        d="M12 5v14M5 12h14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  template: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" opacity="0.35" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" opacity="0.35" />
    </>
  ),
  continue: (
    <>
      <path d="M8 5.5l9.5 6.5L8 18.5V5.5z" fill="currentColor" />
    </>
  ),
  learn: (
    <>
      <path
        d="M4 6.5c2.7-.8 5.3-.6 8 1 2.7-1.6 5.3-1.8 8-1v11c-2.7-.8-5.3-.6-8 1-2.7-1.6-5.3-1.8-8-1v-11z"
        fill="currentColor"
        opacity="0.25"
      />
      <path
        d="M12 7.5v11M6 9.5c1.3-.2 2.5 0 3.5.5M6 12.5c1.3-.2 2.5 0 3.5.5M14.5 10c1-.5 2.2-.7 3.5-.5M14.5 13c1-.5 2.2-.7 3.5-.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  examples: (
    <>
      <path
        d="M12 3l2.2 5.3L19.5 6l-2.3 5.3L22.5 14l-5.7.7L18 20.5 12 17l-6 3.5 1.2-5.8L1.5 14l5.3-2.7L4.5 6l5.3 2.3L12 3z"
        fill="currentColor"
        opacity="0.25"
      />
      <path
        d="M12 7.2l1.4 3.4 3.4 1.4-3.4 1.4L12 16.8l-1.4-3.4-3.4-1.4 3.4-1.4L12 7.2z"
        fill="currentColor"
      />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" fill="currentColor" />
      <path
        d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  moon: (
    <>
      <path d="M20 14.2A8.2 8.2 0 019.8 4a8.4 8.4 0 1010.2 10.2z" fill="currentColor" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M3.5 12h17M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </>
  ),
  close: (
    <>
      <path
        d="M6 6l12 12M18 6L6 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  arrow: (
    <>
      <path
        d="M5 12h14M13 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  check: (
    <>
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z" fill="currentColor" />
      <path
        d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"
        fill="currentColor"
        opacity="0.7"
      />
    </>
  ),
  undo: (
    <>
      <path
        d="M9 7L4.5 11.5 9 16M5 11.5h8.5a5 5 0 015 5V18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  redo: (
    <>
      <path
        d="M15 7l4.5 4.5L15 16M19 11.5h-8.5a5 5 0 00-5 5V18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  "zoom-in": (
    <>
      <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M15 15l5 5M8 10.5h5M10.5 8v5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </>
  ),
  "zoom-out": (
    <>
      <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M15 15l5 5M8 10.5h5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </>
  ),
  fit: (
    <>
      <path
        d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="8.5" y="8.5" width="7" height="7" rx="2" fill="currentColor" opacity="0.35" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="2.5" fill="currentColor" opacity="0.25" />
      <rect
        x="5"
        y="5"
        width="11"
        height="11"
        rx="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
      />
    </>
  ),
  group: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" opacity="0.5" />
      <path
        d="M14 4h6v6M4 14v6h6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.5"
      />
    </>
  ),
  collapse: (
    <>
      <path
        d="M5 8l7-4 7 4M5 16l7 4 7-4M12 9v6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  expand: (
    <>
      <path
        d="M5 8l7-4 7 4M5 16l7 4 7-4M8 12h8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  tidy: (
    <>
      <path
        d="M4 6h10M4 12h7M4 18h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M18 4l.9 2.1L21 7l-2.1.9L18 10l-.9-2.1L15 7l2.1-.9L18 4z" fill="currentColor" />
    </>
  ),
  save: (
    <>
      <path d="M5 4h11l3 3v13H5V4z" fill="currentColor" opacity="0.25" />
      <path
        d="M5 4h11l3 3v13H5V4zM8 4v5h7V4M8 16h8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  ),
  folder: (
    <>
      <path
        d="M3.5 6.5a2 2 0 012-2h4l2 2.2h7a2 2 0 012 2v9a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11z"
        fill="currentColor"
        opacity="0.25"
      />
      <path
        d="M3.5 6.5a2 2 0 012-2h4l2 2.2h7a2 2 0 012 2v9a2 2 0 01-2 2h-13a2 2 0 01-2-2v-11z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </>
  ),
  export: (
    <>
      <path
        d="M12 3v11M8 7l4-4 4 4M5 14v4a2 2 0 002 2h10a2 2 0 002-2v-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M15.4 15.4L21 21"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </>
  ),
  bug: (
    <>
      <rect x="7" y="8" width="10" height="11" rx="5" fill="currentColor" opacity="0.25" />
      <path
        d="M9 8.5a3 3 0 016 0v10a3 3 0 01-6 0v-10zM4 11h3M17 11h3M4 16h3M17 16h3M5 6l3 2M19 6l-3 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
};

export function Icon({ name, size = 24, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
