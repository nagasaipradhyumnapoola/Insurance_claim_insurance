/** Inline stroke icons — no icon package, no network fetch, theme-inheriting. */
type P = { size?: number; className?: string }

const wrap = (path: React.ReactNode) => ({ size = 18, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    {path}
  </svg>
)

export const IconShield = wrap(<>
  <path d="M12 3l8 3.5v5.2c0 4.9-3.4 9.2-8 10.3-4.6-1.1-8-5.4-8-10.3V6.5L12 3z" />
  <path d="M9 12.2l2.2 2.2L15.5 10" />
</>)

export const IconDashboard = wrap(<>
  <rect x="3" y="3" width="7.5" height="8.5" rx="1.5" />
  <rect x="13.5" y="3" width="7.5" height="5" rx="1.5" />
  <rect x="3" y="15" width="7.5" height="6" rx="1.5" />
  <rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.5" />
</>)

export const IconClaims = wrap(<>
  <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
  <path d="M14 3v5h5M9 13h6M9 17h4" />
</>)

export const IconUpload = wrap(<>
  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
  <path d="M7 9l5-5 5 5M12 4v12" />
</>)

export const IconGov = wrap(<>
  <path d="M3 10l9-6 9 6" /><path d="M5 10v9M19 10v9M9 10v9M15 10v9" /><path d="M3 21h18" />
</>)

export const IconPolicy = wrap(<>
  <rect x="4" y="3" width="16" height="18" rx="2" />
  <path d="M8 8h8M8 12h8M8 16h5" />
</>)

export const IconNetwork = wrap(<>
  <circle cx="12" cy="5" r="2.2" /><circle cx="5" cy="18" r="2.2" /><circle cx="19" cy="18" r="2.2" />
  <path d="M10.6 6.8L6.4 15.9M13.4 6.8l4.2 9.1M7.2 18h9.6" />
</>)

export const IconSettings = wrap(<>
  <circle cx="12" cy="12" r="3" />
  <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.5 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.7 8.5a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z" />
</>)

export const IconAlert = wrap(<>
  <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
  <path d="M12 9v4M12 17h.01" />
</>)

export const IconCheck = wrap(<><path d="M20 6L9 17l-5-5" /></>)
export const IconX = wrap(<><path d="M18 6L6 18M6 6l12 12" /></>)
export const IconSearch = wrap(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>)
export const IconLogout = wrap(<>
  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" />
</>)
export const IconDoc = wrap(<>
  <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" /><path d="M14 3v5h5" />
</>)
export const IconClock = wrap(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>)
export const IconUser = wrap(<>
  <circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
</>)
export const IconSparkle = wrap(<>
  <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
  <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" />
</>)
export const IconArrowLeft = wrap(<><path d="M19 12H5M12 19l-7-7 7-7" /></>)
export const IconPlus = wrap(<><path d="M12 5v14M5 12h14" /></>)
export const IconRefresh = wrap(<>
  <path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 4v5h-5" />
</>)
export const IconTrend = wrap(<><path d="M3 17l6-6 4 4 8-8" /><path d="M21 7v5h-5" /></>)
export const IconRupee = wrap(<>
  <path d="M7 4h10M7 9h10M15 4c0 4-3 5-8 5l8 10" />
</>)
