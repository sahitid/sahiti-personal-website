import { useId } from 'react';
import { inkWidth, noteLayout } from '../lib/puzzle-stories';
import { PUZZLE_WIDTH, PUZZLE_HEIGHT } from '../lib/reference-puzzle';
import { puzzleArtwork } from '../lib/puzzle-artwork';
import styles from './PuzzleStory.module.css';

export default function PuzzlePieceBack({ piece, story, hideText = false }) {
  const id = useId().replace(/:/g, '');
  const { box, path } = piece;
  const mirror = `translate(${box.x * 2 + box.width} 0) scale(-1 1)`;
  const note = noteLayout(story, piece);
  const textureSize = Math.max(box.width, box.height) + 40;

  return <>
    <defs>
      <filter id={`${id}-paper-lighting`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer>
          <feFuncR type="linear" slope="1.18" intercept="-.06" />
          <feFuncG type="linear" slope="1.18" intercept="-.06" />
          <feFuncB type="linear" slope="1.18" intercept="-.06" />
        </feComponentTransfer>
      </filter>
      <filter id={`${id}-edge`} x="-5%" y="-5%" width="110%" height="110%">
        <feGaussianBlur stdDeviation=".22" />
      </filter>
      <filter id={`${id}-ink`} x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="3" seed={piece.index + 3} result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .2 0 0 0 .8" />
        <feComposite in="SourceGraphic" operator="in" />
        <feGaussianBlur stdDeviation=".13" />
      </filter>
      <clipPath id={`${id}-paper-clip`}><path d={path} /></clipPath>
      <clipPath id={`${id}-clip`}><path d={path} transform={mirror} /></clipPath>
      {piece.index === 7 && <>
        <filter id={`${id}-patch-feather`}><feGaussianBlur stdDeviation="1.5" /></filter>
        <mask id={`${id}-caption-patch`} maskUnits="userSpaceOnUse" x="237" y="137" width="116" height="31">
          <rect x="240" y="140" width="110" height="25" fill="white" filter={`url(#${id}-patch-feather)`} />
        </mask>
      </>}
    </defs>
    <g transform={mirror}>
      <path d={path} fill="#7a6e5b" opacity=".8" transform="translate(.15 .7)" filter={`url(#${id}-edge)`} />
      <g clipPath={`url(#${id}-paper-clip)`}>
        <path d={path} fill="#b4aa96" />
        <image href={puzzleArtwork.back} x={box.x - (piece.index * 7 % 23)} y={box.y - (piece.index * 11 % 29)}
          width={textureSize} height={textureSize} preserveAspectRatio="none" />
        {/* Keep the photographed cut edges and lighting, over uncoated cardboard. */}
        <g filter={`url(#${id}-paper-lighting)`} style={{ mixBlendMode: 'multiply' }}>
          <image href={puzzleArtwork.src} x="0" y="0" width={PUZZLE_WIDTH} height={PUZZLE_HEIGHT} preserveAspectRatio="none" />
          {/* Remove the caption baked into the playlist tile's front photograph. */}
          {piece.index === 7 && <g mask={`url(#${id}-caption-patch)`}>
            <svg x="237" y="137" width="116" height="31" viewBox="15 12 90 62" preserveAspectRatio="none">
              <image href={puzzleArtwork.src} x="0" y="0" width={PUZZLE_WIDTH} height={PUZZLE_HEIGHT} preserveAspectRatio="none" />
            </svg>
          </g>}
        </g>
      </g>
    </g>
    {!hideText && <g clipPath={`url(#${id}-clip)`} className={styles.print} filter={`url(#${id}-ink)`}>
      {note.lines.map((line, index) => {
        const highlight = story.id === 'yellow' && /\bYELLOW\b/.exec(line.text);
        const regularWord = story.id === 'chaos' && /\bI['’]M\b/.exec(line.text);
        return <g key={`${index}-${line.text}`}>
          {highlight && <rect
            x={line.x + inkWidth(line.text.slice(0, highlight.index), note.size) - note.size * .08}
            y={line.y - note.size * .82}
            width={inkWidth(highlight[0], note.size) + note.size * .16}
            height={note.size * .98}
            fill="#ffe66b" opacity=".86"
          />}
          <text x={line.x} y={line.y} fontSize={note.size} textLength={line.width} lengthAdjust="spacingAndGlyphs">
            {regularWord ? <>
              {line.text.slice(0, regularWord.index)}
              <tspan fontWeight="400">{regularWord[0]}</tspan>
              {line.text.slice(regularWord.index + regularWord[0].length)}
            </> : line.text}
          </text>
        </g>;
      })}
    </g>}
  </>;
}
