export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M14.6 4.5h4.6L9 31.5H4.4L14.6 4.5Z" fill="currentColor" />
      <path d="M18 4.5h4.6l10.2 27h-4.6L18 4.5Z" fill="currentColor" />
      <path d="M9.6 21.5h17.6l2 5.2H7.6l2-5.2Z" fill="currentColor" />
      <path d="M28.6 5.5h5.2L21.4 34h-4.6L28.6 5.5Z" fill="currentColor" />
      <path d="M3.2 7.6h5.4l1.8 4.7-4 2.4-3.2-7.1Z" fill="#FF4D1C" />
      <path d="M27.6 22.6h5.8l1.8 4.9-6.2 2.1-1.4-7Z" fill="#FF4D1C" />
      <rect x="27.2" y="29" width="3.4" height="3.4" rx="1" fill="#60DFAC" />
    </svg>
  );
}

export function Brand({ sub = 'Career OS', size = 32 }: { sub?: string; size?: number }) {
  return (
    <div className="row" style={{ gap: 10 }}>
      <LogoMark size={size} />
      <div>
        <div className="brand-name">
          <span className="ai">Ai</span>Vance
        </div>
        {sub ? <div className="brand-sub">{sub}</div> : null}
      </div>
    </div>
  );
}
