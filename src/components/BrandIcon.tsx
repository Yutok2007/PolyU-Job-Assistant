interface BrandIconProps {
  className?: string;
  markOnly?: boolean;
}

export function BrandIcon({ className = "", markOnly = false }: BrandIconProps): React.JSX.Element {
  return (
    <svg
      className={`brand-icon ${className}`.trim()}
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {!markOnly && <rect className="brand-icon-plate" width="180" height="180" rx="24" fill="#fff" />}
      <g strokeLinecap="round" strokeLinejoin="round">
        <path className="brand-icon-shell" d="M90 18 162 90 90 162 18 90 90 18Z" stroke="#d7a0aa" strokeWidth="5" />
        <path className="brand-icon-corners" d="M36 62H58V40M144 62H122V40M144 118H122V140M36 118H58V140" stroke="#171717" strokeOpacity=".42" strokeWidth="3" />
        <path className="brand-icon-shadow" d="M94 42 142 90 94 138 46 90 94 42Z" fill="#171717" />
        <path className="brand-icon-core" d="M90 38 142 90 90 142 38 90 90 38Z" fill="#a6192e" />
        {!markOnly && (
          <g className="brand-icon-letters">
            <path d="M68 117V66H86C104 66 105 91 86 91H68" stroke="#fff" strokeWidth="10" />
            <path d="M103 66H119V105C119 122 98 126 92 112" stroke="#fff" strokeWidth="9" />
          </g>
        )}
      </g>
    </svg>
  );
}
