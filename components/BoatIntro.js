import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';

import { boatStrokes } from '../lib/boat-strokes';
import { COVER_HANDOFF, INTRO_DURATION, fluidPath } from '../lib/intro-fluid.mjs';

// Play only when a page load starts at home; stay mounted so navigation never replays it.
export default function BoatIntro({ preview = false }) {
  const { events, pathname } = useRouter();
  // Include the cover in the server-rendered homepage to prevent a pre-hydration flash.
  const [active, setActive] = useState(() => preview || pathname === '/');
  const [playing, setPlaying] = useState(false);
  const cover = useRef(null);
  const layers = useRef([]);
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
    const started = performance.now();
    let frame;
    function draw(now) {
      if (!cover.current || layers.current.some(layer => !layer)) return;
      const elapsed = now - started;
      const aspect = window.innerWidth / window.innerHeight;
      layers.current.forEach((path, index) => {
        path.setAttribute('d', fluidPath(elapsed, aspect, 2 - index));
      });
      // Switch covers only while the opaque yellow layer fills the entire viewport.
      if (elapsed >= COVER_HANDOFF) cover.current.dataset.phase = 'reveal';
      if (elapsed >= INTRO_DURATION) setActive(false);
      else frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    // Fail open if the browser stops delivering animation frames.
    const fallback = setTimeout(() => setActive(false), 4000);
    return () => { cancelAnimationFrame(frame); clearTimeout(fallback); };
  }, [active, playing]);
  if (!active) return null;
  return <>
    <noscript><style>{'.boat-intro { display: none !important; }'}</style></noscript>
    <div ref={cover} className="boat-intro" data-playing={playing} data-phase="cover" aria-hidden="true">
      <div className="boat-intro-paper" />
      <svg className="boat-intro-wave" viewBox="0 0 1440 1000" preserveAspectRatio="none">
        {[0.18, 0.3, 1].map((opacity, index) => <path key={index}
          ref={element => { layers.current[index] = element; }}
          d="M0 1100 H1440 V1200 H0Z" fill="currentColor" opacity={opacity}
        />)}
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
