const PATHS = {
  logo: <><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="M11 7.3 6.2 15.8M13 7.3l4.8 8.5M7.5 18h9" /></>,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" /></>,
  sliders: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  user: <><circle cx="9" cy="8" r="3.5" /><path d="M3 20c.6-3.6 3-5.500 6-5.5s5.4 1.9 6 5.5M16 4.8a3.5 3.5 0 0 1 0 6.5M18 14.8c1.800.8 2.700 2.600 3 5.200" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M16 7l3 3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  device: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  chevron: <path d="m9 5 7 7-7 7" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alert: <path d="M12 6v8M12 18h.01" />,
  info: <path d="M12 11v7M12 6h.01" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
};

/**
 * Decorative stroke icon.
 * @param name Key in the icon table.
 * @return SVG element.
 */
export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
