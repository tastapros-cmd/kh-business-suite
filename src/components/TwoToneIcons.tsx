import React from 'react';

export type ModuleIconName =
  | 'record'
  | 'dashboard'
  | 'sales'
  | 'unit-cost'
  | 'expenses'
  | 'inventory'
  | 'branches'
  | 'audit-ice'
  | 'audit-juice'
  | 'executive'
  | 'voice'
  | 'settings';

/**
 * Custom Two-Tone Charcoal-Line + Soft Mint-Teal & Warm Tangerine Accent SVG Icons
 * matching the exact 3x3 launcher tile aesthetic in the inspiration image.
 */
export function TwoToneModuleIcon({ name, size = 40, className }: { name: ModuleIconName; size?: number; className?: string }) {
  const stroke = '#263238';
  const teal = '#8CE0D4';
  const amber = '#FFBE7B';
  const blush = '#FFD6C4';

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {name === 'dashboard' && (
        <g>
          <rect x="8" y="8" width="13" height="13" rx="3" fill={teal} stroke={stroke} strokeWidth="1.8" />
          <rect x="27" y="8" width="13" height="13" rx="3" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <rect x="8" y="27" width="13" height="13" rx="3" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <path d="M27 30C27 28.3431 28.3431 27 30 27H37C38.6569 27 40 28.3431 40 30V33C40 36.866 36.866 40 33 40H30C28.3431 40 27 38.6569 27 37V30Z" fill={amber} stroke={stroke} strokeWidth="1.8" />
        </g>
      )}

      {name === 'record' && (
        <g>
          <rect x="9" y="10" width="24" height="30" rx="3.5" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <rect x="14" y="7" width="14" height="6" rx="2" fill={teal} stroke={stroke} strokeWidth="1.8" />
          <path d="M15 20H27M15 26H23M15 32H21" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="33" cy="31" r="8" fill={amber} stroke={stroke} strokeWidth="1.8" />
          <path d="M33 27.5V34.5M29.5 31H36.5" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      )}

      {name === 'sales' && (
        <g>
          <rect x="8" y="10" width="32" height="29" rx="4" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <path d="M8 17H40V14C40 11.7909 38.2091 10 36 10H12C9.79086 10 8 11.7909 8 14V17Z" fill={teal} stroke={stroke} strokeWidth="1.8" />
          <path d="M16 7V12M32 7V12" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16" cy="24" r="2" fill={amber} stroke={stroke} strokeWidth="1.5" />
          <circle cx="24" cy="24" r="2" fill={teal} stroke={stroke} strokeWidth="1.5" />
          <circle cx="32" cy="24" r="2" fill="#FFFFFF" stroke={stroke} strokeWidth="1.5" />
          <circle cx="16" cy="31.5" r="2" fill="#FFFFFF" stroke={stroke} strokeWidth="1.5" />
          <circle cx="24" cy="31.5" r="2" fill={amber} stroke={stroke} strokeWidth="1.5" />
          <circle cx="32" cy="31.5" r="2" fill={teal} stroke={stroke} strokeWidth="1.5" />
        </g>
      )}

      {name === 'unit-cost' && (
        <g>
          <rect x="10" y="7" width="28" height="34" rx="4" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <rect x="14.5" y="11.5" width="19" height="8" rx="2" fill={teal} stroke={stroke} strokeWidth="1.7" />
          <rect x="15" y="24" width="5" height="4.5" rx="1" fill={blush} stroke={stroke} strokeWidth="1.5" />
          <rect x="21.5" y="24" width="5" height="4.5" rx="1" fill="#FFFFFF" stroke={stroke} strokeWidth="1.5" />
          <rect x="28" y="24" width="5" height="12" rx="1.2" fill={amber} stroke={stroke} strokeWidth="1.5" />
          <rect x="15" y="31.5" width="5" height="4.5" rx="1" fill="#FFFFFF" stroke={stroke} strokeWidth="1.5" />
          <rect x="21.5" y="31.5" width="5" height="4.5" rx="1" fill={teal} stroke={stroke} strokeWidth="1.5" />
        </g>
      )}

      {name === 'expenses' && (
        <g>
          <path d="M11 8H33C34.6569 8 36 9.34315 36 11V39L31.5 36L27 39L22.5 36L18 39L13.5 36L11 38V8Z" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="15" y="13" width="17" height="5" rx="1.5" fill={amber} stroke={stroke} strokeWidth="1.6" />
          <path d="M15 23H28M15 28.5H24" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="34" cy="29" r="6" fill={teal} stroke={stroke} strokeWidth="1.7" />
          <path d="M34 26.2V31.8M32.2 28H35.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {name === 'inventory' && (
        <g>
          <path d="M24 8L39 15.5V32.5L24 40L9 32.5V15.5L24 8Z" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 8L39 15.5L24 23L9 15.5L24 8Z" fill={amber} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 23V40" stroke={stroke} strokeWidth="1.8" />
          <path d="M16.5 11.8L31.5 19.2" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
          <rect x="28" y="26" width="7" height="6" rx="1.2" fill={teal} stroke={stroke} strokeWidth="1.5" />
        </g>
      )}

      {name === 'branches' && (
        <g>
          <rect x="10" y="20" width="28" height="19" rx="2.5" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <path d="M8 14C8 11.7909 9.79086 10 12 10H36C38.2091 10 40 11.7909 40 14L41.5 20H6.5L8 14Z" fill={amber} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="19" y="27" width="10" height="12" rx="1.5" fill={teal} stroke={stroke} strokeWidth="1.7" />
          <path d="M14 20V22.5C14 24.1569 12.6569 25.5 11 25.5M24 20V22.5C24 24.1569 22.6569 25.5 21 25.5M34 20V22.5C34 24.1569 32.6569 25.5 31 25.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {name === 'audit-ice' && (
        <g>
          <rect x="9" y="9" width="24" height="30" rx="3" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <rect x="13" y="14" width="16" height="5" rx="1.5" fill={teal} stroke={stroke} strokeWidth="1.5" />
          <path d="M13 24H25M13 29.5H21" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M33 21L40 24V30.5C40 35 36.8 38.4 33 40C29.2 38.4 26 35 26 30.5V24L33 21Z" fill={amber} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M30.2 30.2L32.3 32.3L36 28.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {name === 'audit-juice' && (
        <g>
          <rect x="9" y="9" width="24" height="30" rx="3" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <rect x="13" y="14" width="16" height="5" rx="1.5" fill={blush} stroke={stroke} strokeWidth="1.5" />
          <path d="M13 24H23M13 29.5H20" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="33" cy="31" r="7.5" fill={teal} stroke={stroke} strokeWidth="1.8" />
          <path d="M29.8 31.2L32 33.4L36.5 28.8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {name === 'executive' && (
        <g>
          <rect x="8" y="10" width="32" height="28" rx="3.5" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <rect x="13" y="25" width="5.5" height="9" rx="1.2" fill={blush} stroke={stroke} strokeWidth="1.6" />
          <rect x="21.2" y="20" width="5.5" height="14" rx="1.2" fill={teal} stroke={stroke} strokeWidth="1.6" />
          <rect x="29.5" y="15" width="5.5" height="19" rx="1.2" fill={amber} stroke={stroke} strokeWidth="1.6" />
          <path d="M13 18L20 14.5L26 16.5L33 12" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {name === 'voice' && (
        <g>
          <circle cx="24" cy="25" r="14" fill={blush} fillOpacity="0.55" />
          <rect x="19" y="9" width="10" height="18" rx="5" fill={amber} stroke={stroke} strokeWidth="1.8" />
          <path d="M13 22C13 28.0751 17.9249 33 24 33C30.0751 33 35 28.0751 35 22" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M24 33V39M18 39H30" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {name === 'settings' && (
        <g>
          <rect x="9" y="10" width="30" height="28" rx="4" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          <path d="M15 18H33M15 24H33M15 30H33" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="20" cy="18" r="2.8" fill={amber} stroke={stroke} strokeWidth="1.7" />
          <circle cx="29" cy="24" r="2.8" fill={teal} stroke={stroke} strokeWidth="1.7" />
          <circle cx="22" cy="30" r="2.8" fill={blush} stroke={stroke} strokeWidth="1.7" />
        </g>
      )}
    </svg>
  );
}

/**
 * Exact Two-Tone "No Result Found" Document + Warm Orange Magnifier Illustration
 * matching the Right Phone in the inspiration image.
 */
export function NoResultIllustration({ size = 112 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.88} viewBox="0 0 130 112" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="65" cy="96" rx="42" ry="7" fill="#F4794B" fillOpacity="0.1" />
      <circle cx="65" cy="52" r="38" fill="#FFF3EB" />
      {/* Back sheet */}
      <rect x="49" y="21" width="40" height="52" rx="4" fill="#E8EEF5" stroke="#263238" strokeWidth="1.8" />
      {/* Front document */}
      <rect x="42" y="27" width="42" height="54" rx="4" fill="#FFFFFF" stroke="#263238" strokeWidth="1.9" />
      <path d="M50 38H76M50 45H76M50 52H68M50 59H64" stroke="#263238" strokeWidth="1.8" strokeLinecap="round" />
      {/* Warm Orange Magnifier */}
      <circle cx="57" cy="68" r="10" fill="#F59B38" stroke="#263238" strokeWidth="1.9" />
      <circle cx="57" cy="68" r="5.5" fill="#FFF3E6" />
      <path d="M64.5 75.5L72 83" stroke="#263238" strokeWidth="2.6" strokeLinecap="round" />
      {/* Subtle geometric accents */}
      <circle cx="26" cy="44" r="2.5" stroke="#F4794B" strokeWidth="1.5" />
      <circle cx="103" cy="63" r="2.5" stroke="#2E8B63" strokeWidth="1.5" />
      <path d="M98 31H103M100.5 28.5V33.5" stroke="#F59B38" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M29 70H34M31.5 67.5V72.5" stroke="#78C2B4" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
