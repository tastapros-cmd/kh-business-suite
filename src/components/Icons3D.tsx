import React, { useId } from 'react';

export type ClayIllustrationName = 'parcel' | 'coins' | 'icecream' | 'juice' | 'khqr' | 'booth' | 'calculator';

/**
 * Soft matte monochrome-pastel 3D clay illustrations inspired directly by the reference UI template:
 * - 'parcel': Isometric 3D pastel-lavender gift/order cube with satin cream ribbon (Overview card left)
 * - 'coins': 3D pastel sage-green coin stack + leaning '$' coin (Overview card right)
 * - 'icecream': Soft matte lavender-cream 3D rolled ice cream cup (Category tile 1)
 * - 'juice': Soft matte coral-peach 3D cold-press pomegranate bottle/jar (Category tile 2)
 * - 'khqr': Soft matte sage-mint 3D payment tile (Category tile 3)
 * - 'booth': Soft matte lavender-cream 3D kiosk storefront
 * - 'calculator': Soft matte lavender-mint 3D cost block
 */
export function Clay3D({ name, size = 92, className }: { name: ClayIllustrationName; size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const g = (k: string) => `${k}-${uid}`;

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        {/* Soft Lavender Clay */}
        <linearGradient id={g('lavTop')} x1="25" y1="20" x2="95" y2="65" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D2C4FE" />
          <stop offset="100%" stopColor="#B39DFB" />
        </linearGradient>
        <linearGradient id={g('lavLeft')} x1="20" y1="45" x2="62" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#AC95FA" />
          <stop offset="100%" stopColor="#8E72F0" />
        </linearGradient>
        <linearGradient id={g('lavRight')} x1="60" y1="45" x2="104" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9478F4" />
          <stop offset="100%" stopColor="#7557DF" />
        </linearGradient>

        {/* Soft Sage / Mint Clay */}
        <linearGradient id={g('mintTop')} x1="30" y1="20" x2="100" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CBEAD7" />
          <stop offset="100%" stopColor="#9AD1B1" />
        </linearGradient>
        <linearGradient id={g('mintSide')} x1="40" y1="30" x2="110" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8AC7A3" />
          <stop offset="55%" stopColor="#63AC82" />
          <stop offset="100%" stopColor="#488F67" />
        </linearGradient>
        <linearGradient id={g('mintFace')} x1="22" y1="52" x2="72" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B8E2C8" />
          <stop offset="100%" stopColor="#77BC95" />
        </linearGradient>

        {/* Soft Coral / Peach Clay */}
        <linearGradient id={g('coralBody')} x1="32" y1="30" x2="88" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBB39B" />
          <stop offset="60%" stopColor="#F08B6D" />
          <stop offset="100%" stopColor="#D96B4B" />
        </linearGradient>
        <linearGradient id={g('coralCap')} x1="36" y1="20" x2="84" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF6F2" />
          <stop offset="100%" stopColor="#F3DCD3" />
        </linearGradient>
      </defs>

      {name === 'parcel' && (
        <g>
          <ellipse cx="62" cy="106" rx="38" ry="7" fill="#785BE2" fillOpacity="0.14" />
          {/* Left & Right isometric cube faces */}
          <path d="M22 49L62 67V108L22 89V49Z" fill={`url(#${g('lavLeft')})`} />
          <path d="M102 49L62 67V108L102 89V49Z" fill={`url(#${g('lavRight')})`} />
          {/* Top lid */}
          <path d="M62 29L104 47.5L62 66.5L20 47.5L62 29Z" fill={`url(#${g('lavTop')})`} />
          {/* Lid rim overhang */}
          <path d="M20 47.5L62 66.5V73L20 54V47.5Z" fill="#A58DF9" />
          <path d="M104 47.5L62 66.5V73L104 54V47.5Z" fill="#886CEB" />
          {/* Cream 3D Satin Ribbon */}
          <path d="M41 38.2L83 56.8V82L75 85.6V60.5L33 41.8L41 38.2Z" fill="#F6F3FF" />
          <path d="M83 38.2L41 56.8V82L49 85.6V60.5L91 41.8L83 38.2Z" fill="#EAE4FE" />
          {/* Soft bow knot on top */}
          <ellipse cx="57" cy="46" rx="7" ry="4" transform="rotate(-18 57 46)" fill="#FFFFFF" />
          <ellipse cx="67" cy="46" rx="7" ry="4" transform="rotate(18 67 46)" fill="#F3EFFE" />
          <circle cx="62" cy="47.2" r="3.5" fill="#FFFFFF" />
        </g>
      )}

      {name === 'coins' && (
        <g>
          <ellipse cx="66" cy="107" rx="42" ry="7" fill="#2E7D52" fillOpacity="0.14" />
          {/* Stack of 4 cylindrical 3D sage coins on right */}
          {[88, 72, 56, 40].map((y, idx) => (
            <g key={y}>
              <path d={`M54 ${y}V${y + 13}C54 ${y + 18.5} 67 ${y + 23} 83 ${y + 23}C99 ${y + 23} 112 ${y + 18.5} 112 ${y + 13}V${y}H54Z`} fill={`url(#${g('mintSide')})`} />
              <ellipse cx="83" cy={y} rx="29" ry="9.5" fill={`url(#${g('mintTop')})`} />
              {idx < 3 && <ellipse cx="83" cy={y} rx="23" ry="6.8" stroke="#E4F5EB" strokeOpacity="0.6" strokeWidth="1.2" />}
            </g>
          ))}
          {/* Leaning front '$' 3D coin */}
          <circle cx="43" cy="83" r="24" fill="#5CA57B" />
          <circle cx="40" cy="81" r="23.5" fill={`url(#${g('mintFace')})`} />
          <circle cx="40" cy="81" r="17.5" stroke="#E5F6EC" strokeWidth="2" />
          <text x="40" y="89" textAnchor="middle" fill="#3B845B" fontSize="24" fontWeight="800" fontFamily="system-ui, sans-serif">
            $
          </text>
        </g>
      )}

      {name === 'icecream' && (
        <g>
          <ellipse cx="60" cy="100" rx="28" ry="5.5" fill="#6D4CE6" fillOpacity="0.13" />
          {/* 3 soft clay ice cream rolls */}
          <rect x="33" y="32" width="17" height="32" rx="8.5" fill="#E6DEFE" />
          <ellipse cx="41.5" cy="34" rx="8.5" ry="4" fill="#F7F4FF" />
          <rect x="51.5" y="26" width="17" height="36" rx="8.5" fill="#DDD2FD" />
          <ellipse cx="60" cy="28" rx="8.5" ry="4" fill="#F7F4FF" />
          <rect x="70" y="33" width="17" height="31" rx="8.5" fill="#D2C4FC" />
          <ellipse cx="78.5" cy="35" rx="8.5" ry="4" fill="#F7F4FF" />
          {/* Matte Lavender Clay Cup */}
          <path d="M26 56H94L87 91C86.2 95.2 82.5 98.2 78.2 98.2H41.8C37.5 98.2 33.8 95.2 33 91L26 56Z" fill={`url(#${g('lavLeft')})`} />
          <rect x="23" y="52" width="74" height="8" rx="4" fill={`url(#${g('lavTop')})`} />
          <ellipse cx="52" cy="74" rx="14" ry="8" fill="#FFFFFF" fillOpacity="0.18" />
        </g>
      )}

      {name === 'juice' && (
        <g>
          <ellipse cx="60" cy="100" rx="26" ry="5.5" fill="#C85232" fillOpacity="0.14" />
          {/* Soft Matte Coral-Terracotta Cold-Press Jar/Bottle (like reference Beauty tile) */}
          <rect x="39" y="22" width="42" height="13" rx="6" fill={`url(#${g('coralCap')})`} />
          <rect x="31" y="36" width="58" height="60" rx="18" fill={`url(#${g('coralBody')})`} />
          <rect x="39" y="53" width="42" height="24" rx="8" fill="#FFF5F1" fillOpacity="0.88" />
          <circle cx="60" cy="65" r="6.5" fill="#E97858" />
          <rect x="36" y="42" width="6" height="44" rx="3" fill="#FFFFFF" fillOpacity="0.28" />
        </g>
      )}

      {name === 'khqr' && (
        <g>
          <ellipse cx="60" cy="100" rx="26" ry="5.5" fill="#2E7D52" fillOpacity="0.13" />
          <rect x="30" y="22" width="60" height="74" rx="16" fill={`url(#${g('mintSide')})`} />
          <rect x="37" y="30" width="46" height="58" rx="11" fill="#F2FAF5" />
          <rect x="44" y="38" width="12" height="12" rx="3" fill="#488F67" />
          <rect x="64" y="38" width="12" height="12" rx="3" fill="#488F67" />
          <rect x="44" y="58" width="12" height="12" rx="3" fill="#488F67" />
          <rect x="64" y="58" width="12" height="12" rx="3" fill="#8AC7A3" />
          <rect x="44" y="75" width="32" height="6" rx="3" fill="#63AC82" />
        </g>
      )}

      {name === 'booth' && (
        <g>
          <ellipse cx="60" cy="102" rx="34" ry="6" fill="#6D4CE6" fillOpacity="0.12" />
          <rect x="26" y="44" width="68" height="54" rx="12" fill="#F4F1FE" />
          <rect x="26" y="72" width="68" height="26" rx="10" fill={`url(#${g('lavLeft')})`} />
          <path d="M20 44L29 24H91L100 44H20Z" fill={`url(#${g('lavRight')})`} />
          <path d="M38 24H52L49 44H34L38 24Z" fill="#F7F5FF" />
          <path d="M68 24H82L86 44H71L68 24Z" fill="#F7F5FF" />
        </g>
      )}

      {name === 'calculator' && (
        <g>
          <ellipse cx="60" cy="102" rx="30" ry="5.5" fill="#2E7D52" fillOpacity="0.13" />
          <rect x="28" y="18" width="64" height="80" rx="16" fill={`url(#${g('lavLeft')})`} />
          <rect x="37" y="28" width="46" height="18" rx="6" fill="#F7F5FF" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={37 + c * 16.5}
                y={53 + r * 13}
                width="13"
                height="9.5"
                rx="4"
                fill={r === 2 && c === 2 ? '#CBEAD7' : '#EFEAFE'}
              />
            )),
          )}
        </g>
      )}
    </svg>
  );
}

/** Backwards-compatible minimal wrapper so no page spams colorful icons */
export function Icon3D({ name, size = 32, className }: { name: string; size?: number; className?: string }) {
  const map: Record<string, ClayIllustrationName> = {
    icecream: 'icecream',
    juice: 'juice',
    khqr: 'khqr',
    cash: 'coins',
    profit: 'coins',
    booth: 'booth',
    company: 'booth',
    unitcost: 'calculator',
  };
  return <Clay3D name={map[name] ?? 'parcel'} size={size} className={className} />;
}
