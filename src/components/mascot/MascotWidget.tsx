import React from 'react';
import type { MascotMood } from '../../types';

interface MascotWidgetProps {
  mood: MascotMood;
  message: string;
  compact?: boolean;
  showBubble?: boolean;
  title?: string;
}

export function MascotWidget({
  mood,
  message,
  compact = false,
  showBubble = false,
  title,
}: MascotWidgetProps) {
  const bubbleColor =
    mood === 'success'
      ? 'bg-comic-green'
      : mood === 'low_stock'
      ? 'bg-comic-yellow'
      : mood === 'debt_alert'
      ? 'bg-comic-red text-white'
      : 'bg-white';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`shrink-0 relative ${
          compact ? 'w-9 h-9' : 'w-14 h-14'
        } bg-comic-yellow border-2 border-black rounded-lg shadow-[2px_2px_0px_#000] overflow-hidden flex items-center justify-center`}
        title="Si Ilyas — Logo ilyasviel_pos"
      >
        <svg
          viewBox="0 0 80 80"
          className="w-full h-full"
          aria-label="Logo Warung Sembako Si Ilyas"
        >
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

          <ellipse
            cx="40"
            cy="40"
            rx="24"
            ry="20"
            fill="#FFF8E7"
            stroke="#000"
            strokeWidth="3.5"
          />

          <path
            d="M26 22 Q40 12 54 22 L52 27 Q40 22 28 27 Z"
            fill="#111111"
            stroke="#000"
            strokeWidth="2.5"
          />
          <path d="M31 21 Q40 17 49 21" stroke="#FFD43B" strokeWidth="2.5" fill="none" />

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

          <ellipse cx="24" cy="45" rx="4" ry="2.2" fill="#FF6B6B" opacity="0.65" />
          <ellipse cx="56" cy="45" rx="4" ry="2.2" fill="#FF6B6B" opacity="0.65" />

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

          <path d="M16 42 L23 43" stroke="#000" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 46 L23 46" stroke="#000" strokeWidth="2" strokeLinecap="round" />
          <path d="M64 42 L57 43" stroke="#000" strokeWidth="2" strokeLinecap="round" />
          <path d="M64 46 L57 46" stroke="#000" strokeWidth="2" strokeLinecap="round" />
        </svg>

        {mood === 'low_stock' && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-comic-red text-white text-[9px] font-extrabold border border-black rounded-full flex items-center justify-center">
            !
          </span>
        )}
      </div>

      {title && (
        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-base sm:text-lg leading-tight truncate">
            {title}
          </h1>
        </div>
      )}

      {showBubble && (
        <div
          className={`relative ${bubbleColor} border-2 border-black rounded-lg shadow-[2px_2px_0px_#000] px-3 py-1.5 flex-1 min-w-0`}
        >
          <p className="text-xs sm:text-sm font-display font-bold leading-snug line-clamp-2">
            {message}
          </p>
        </div>
      )}
    </div>
  );
}
