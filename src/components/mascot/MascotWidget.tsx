import React from 'react';
import type { MascotMood } from '../../types';

interface MascotWidgetProps {
  mood: MascotMood;
  message: string;
  compact?: boolean;
}

export function MascotWidget({ mood, message, compact = false }: MascotWidgetProps) {
  const bubbleColor =
    mood === 'success'
      ? 'bg-comic-green'
      : mood === 'low_stock'
      ? 'bg-comic-yellow'
      : mood === 'debt_alert'
      ? 'bg-comic-red text-white'
      : 'bg-white';

  return (
    <div className={`flex items-center gap-3 ${compact ? 'flex-row' : 'flex-row'}`}>
      {/* Original Comic Mascot: "Si Ilyas" Kucing Warung Sembako */}
      <div
        className={`shrink-0 relative ${
          compact ? 'w-12 h-12' : 'w-16 h-16'
        } bg-comic-yellow border-[3px] border-black shadow-brutal-sm overflow-hidden flex items-center justify-center`}
        title="Si Ilyas — Maskot ilyasviel_pos"
      >
        <svg
          viewBox="0 0 80 80"
          className="w-full h-full"
          aria-label="Maskot Warung Sembako Si Ilyas"
        >
          {/* Halftone BG circles */}
          <circle cx="14" cy="14" r="3" fill="#000" opacity="0.12" />
          <circle cx="66" cy="18" r="2.5" fill="#000" opacity="0.12" />
          <circle cx="68" cy="62" r="3" fill="#000" opacity="0.12" />

          {/* Body + Red Apron */}
          <path
            d="M16 78 C16 56 64 56 64 78 Z"
            fill="#FF6B6B"
            stroke="#000"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect
            x="28"
            y="63"
            width="24"
            height="16"
            fill="#4DABF7"
            stroke="#000"
            strokeWidth="3"
          />
          <circle cx="40" cy="70" r="2.5" fill="#FFD43B" stroke="#000" strokeWidth="1.5" />

          {/* Cat Ears */}
          <path
            d="M18 32 L14 10 L32 22 Z"
            fill="#FFF8E7"
            stroke="#000"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M20 26 L18 16 L27 22 Z"
            fill="#FFA94D"
            stroke="#000"
            strokeWidth="1.5"
          />
          <path
            d="M62 32 L66 10 L48 22 Z"
            fill="#FFF8E7"
            stroke="#000"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 26 L62 16 L53 22 Z"
            fill="#FFA94D"
            stroke="#000"
            strokeWidth="1.5"
          />

          {/* Head */}
          <ellipse
            cx="40"
            cy="40"
            rx="24"
            ry="20"
            fill="#FFF8E7"
            stroke="#000"
            strokeWidth="3.5"
          />

          {/* Mini Warung Cap / Peci */}
          <path
            d="M26 22 Q40 12 54 22 L52 27 Q40 22 28 27 Z"
            fill="#111111"
            stroke="#000"
            strokeWidth="2.5"
          />
          <path d="M31 21 Q40 17 49 21" stroke="#FFD43B" strokeWidth="2.5" fill="none" />

          {/* Eyes based on mood */}
          {mood === 'success' ? (
            <>
              <path
                d="M27 39 Q31 33 35 39"
                fill="none"
                stroke="#000"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M45 39 Q49 33 53 39"
                fill="none"
                stroke="#000"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </>
          ) : mood === 'low_stock' || mood === 'debt_alert' ? (
            <>
              <circle cx="31" cy="39" r="4" fill="#000" />
              <circle cx="49" cy="39" r="4" fill="#000" />
              <circle cx="32.5" cy="37.5" r="1.4" fill="#FFF" />
              <circle cx="50.5" cy="37.5" r="1.4" fill="#FFF" />
              {/* Worried eyebrows */}
              <path d="M25 32 L34 35" stroke="#000" strokeWidth="3" strokeLinecap="round" />
              <path d="M55 32 L46 35" stroke="#000" strokeWidth="3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="31" cy="39" r="3.6" fill="#000" />
              <circle cx="49" cy="39" r="3.6" fill="#000" />
              <circle cx="32.2" cy="37.6" r="1.3" fill="#FFF" />
              <circle cx="50.2" cy="37.6" r="1.3" fill="#FFF" />
            </>
          )}

          {/* Rosy cheeks */}
          <ellipse cx="24" cy="45" rx="4" ry="2.2" fill="#FF6B6B" opacity="0.65" />
          <ellipse cx="56" cy="45" rx="4" ry="2.2" fill="#FF6B6B" opacity="0.65" />

          {/* Nose & Mouth */}
          <path d="M37 44 L43 44 L40 47.5 Z" fill="#FF6B6B" stroke="#000" strokeWidth="1.5" />
          {mood === 'success' ? (
            <path
              d="M33 49 Q40 57 47 49 Z"
              fill="#FF6B6B"
              stroke="#000"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          ) : mood === 'low_stock' || mood === 'debt_alert' ? (
            <path
              d="M34 52 Q40 48 46 52"
              fill="none"
              stroke="#000"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M34 49 Q37 53 40 49 Q43 53 46 49"
              fill="none"
              stroke="#000"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}

          {/* Whiskers */}
          <path d="M16 42 L23 43" stroke="#000" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 46 L23 46" stroke="#000" strokeWidth="2" strokeLinecap="round" />
          <path d="M64 42 L57 43" stroke="#000" strokeWidth="2" strokeLinecap="round" />
          <path d="M64 46 L57 46" stroke="#000" strokeWidth="2" strokeLinecap="round" />
        </svg>

        {mood === 'low_stock' && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-comic-red text-white text-[10px] font-extrabold border-2 border-black flex items-center justify-center">
            !
          </span>
        )}
      </div>

      {/* Comic Speech Bubble */}
      <div
        className={`relative ${bubbleColor} border-[3px] border-black shadow-brutal-sm px-3 py-2 flex-1 min-w-0`}
      >
        <span
          className={`absolute -left-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-t-[7px] border-t-transparent border-b-[7px] border-b-transparent border-r-[8px] border-r-black`}
        />
        <p className="text-xs sm:text-sm font-display font-bold leading-snug line-clamp-2">
          {message}
        </p>
      </div>
    </div>
  );
}
