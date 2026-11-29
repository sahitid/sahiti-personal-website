import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

import { boatStrokes } from '../lib/boat-strokes';

// Play only when a page load starts at home; stay mounted so navigation never replays it.
export default function BoatIntro() {
  const { events, pathname } = useRouter();
  // Include the cover in the server-rendered homepage to prevent a pre-hydration flash.
  const [active, setActive] = useState(() => pathname === '/');
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setActive(false);
      return;
    }
    const stopIntro = () => setActive(false);
    events.on('routeChangeStart', stopIntro);
    setPlaying(true);
    return () => events.off('routeChangeStart', stopIntro);
  }, [events]);
  useEffect(() => {
    if (!active || !playing) return;
    // Fail open if browser settings suppress animation events.
    const fallback = setTimeout(() => setActive(false), 4000);
    return () => clearTimeout(fallback);
  }, [active, playing]);
  if (!active) return null;
  return <>
    <noscript><style>{'.boat-intro { display: none !important; }'}</style></noscript>
    <div className="boat-intro" data-playing={playing} aria-hidden="true"
      onAnimationEnd={event => { if (event.animationName === 'intro-reveal') setActive(false); }}>
      <div className="boat-intro-paper" />
      <svg className="boat-intro-wave" viewBox="0 -20 1440 1040" preserveAspectRatio="none">
        {/* Repeat the leading curve on the trailing edge instead of a flat baseline. */}
        <path d="M0 150 C240 -60 480 350 720 150 S1200 -60 1440 150 L1440 850 C1200 640 960 650 720 850 C480 1050 240 640 0 850 Z" fill="currentColor" />
      </svg>
      <div className="boat-intro-drawing">
        <svg viewBox="0 0 62 40" fill="none" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          {boatStrokes.map((stroke, index) => <path
            key={index}
            pathLength="1"
            d={stroke.d}
            style={{ animationDuration: `${stroke.duration}s`, animationDelay: `${stroke.delay}s` }}
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />)}
        </svg>
      </div>
    </div>
  </>;
}
