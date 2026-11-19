// Feed4Hope mark: a sun of hope rising from a patterned bowl
export function LogoMark({ size = 40, className = '', title = 'Feed4Hope' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Sun rays */}
      <g stroke="#E8A33D" strokeWidth="3" strokeLinecap="round">
        <line x1="20.4" y1="22.9" x2="14.6" y2="21.3" />
        <line x1="22.8" y1="18.3" x2="18.2" y2="14.4" />
        <line x1="26.9" y1="15.1" x2="24.4" y2="9.7" />
        <line x1="32" y1="14" x2="32" y2="8" />
        <line x1="37.1" y1="15.1" x2="39.6" y2="9.7" />
        <line x1="41.2" y1="18.3" x2="45.8" y2="14.4" />
        <line x1="43.6" y1="22.9" x2="49.4" y2="21.3" />
      </g>
      {/* Rising sun */}
      <circle cx="32" cy="26" r="9" fill="#E8A33D" />
      {/* Bowl rim */}
      <rect x="6" y="30" width="52" height="5" rx="2.5" fill="#1F5F4A" />
      {/* Bowl */}
      <path d="M9 35H55C55 47.5 45 55.5 32 55.5C19 55.5 9 47.5 9 35Z" fill="#C1440E" />
      {/* Zigzag and dot pattern on the bowl */}
      <polyline
        points="14,40 18,44 22,40 26,44 30,40 34,44 38,40 42,44 46,40 50,44"
        fill="none"
        stroke="#FBF5EC"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <g fill="#FBF5EC">
        <circle cx="25" cy="49.5" r="1.6" />
        <circle cx="32" cy="49.5" r="1.6" />
        <circle cx="39" cy="49.5" r="1.6" />
      </g>
    </svg>
  )
}

export function Wordmark({ light = false }) {
  return (
    <span className={`wordmark${light ? ' light' : ''}`}>
      Feed<span className="four">4</span>Hope
    </span>
  )
}

export default function Logo({ size = 40, light = false }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <Wordmark light={light} />
    </span>
  )
}
