import { useId } from 'react';
import { inkWidth, noteLayout } from '../lib/puzzle-stories';
import { puzzleArtwork } from '../lib/puzzle-artwork';
import styles from './PuzzleStory.module.css';

export default function PuzzlePieceBack({ piece, story, hideText = false }) {
  const id = useId().replace(/:/g, '');
  const { box, path } = piece;
  const mirror = `translate(${box.x * 2 + box.width} 0) scale(-1 1)`;
  const playlistCenter = box.x * 2 + box.width - piece.body.x - piece.body.width / 2;
  const playlistText = 'I AM THIS PLAYLIST:';
  const note = story.playlist ? { size: 10.5, lines: [{ text: playlistText,
    x: playlistCenter - inkWidth(playlistText, 10.5) / 2, y: piece.body.y + 46,
    width: inkWidth(playlistText, 10.5) }] } : noteLayout(story, piece);
  const textureSize = Math.max(box.width, box.height) + 40;
  const textureX = box.x - (piece.index * 7 % 23);
  const textureY = box.y - (piece.index * 11 % 29);

  return <>
    <defs>
      <filter id={`${id}-edge`} x="-5%" y="-5%" width="110%" height="110%">
        <feGaussianBlur stdDeviation=".12" />
      </filter>
      <filter id={`${id}-ink`} x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed={piece.index + 3} result="roughness" />
        <feDisplacementMap in="SourceGraphic" in2="roughness" scale=".28" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation=".15" />
      </filter>
      <filter id={`${id}-ink-coverage`} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer>
          <feFuncR type="linear" slope="-5.5" intercept="4.58" />
          <feFuncG type="linear" slope="-5.5" intercept="4.58" />
          <feFuncB type="linear" slope="-5.5" intercept="4.58" />
        </feComponentTransfer>
      </filter>
      {/* Fine gaps in the ink follow the very same fibers visible underneath. */}
      <mask id={`${id}-worn-ink`} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.width} height={box.height} style={{ maskType: 'luminance' }}>
        <image href={puzzleArtwork.back} x={textureX} y={textureY} width={textureSize} height={textureSize}
          preserveAspectRatio="none" transform={mirror} filter={`url(#${id}-ink-coverage)`} />
      </mask>
      {story.playlist && <>
        <filter id={`${id}-code-ink`} x="-2%" y="-8%" width="104%" height="116%" colorInterpolationFilters="sRGB">
          {/* Warm the black ink while keeping the white quiet space neutral. */}
          <feComponentTransfer>
            <feFuncR type="linear" slope=".88" intercept=".12" />
            <feFuncG type="linear" slope=".89" intercept=".11" />
            <feFuncB type="linear" slope=".91" intercept=".09" />
          </feComponentTransfer>
          <feGaussianBlur stdDeviation=".09" />
        </filter>
        <mask id={`${id}-code-fibers`} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.width} height={box.height} style={{ maskType: 'luminance' }}>
          <rect x={box.x} y={box.y} width={box.width} height={box.height} fill="white" />
          {/* Limit wear to 24% coverage variation; no holes or warped bars. */}
          <image href={puzzleArtwork.back} x={textureX} y={textureY} width={textureSize} height={textureSize}
            preserveAspectRatio="none" transform={mirror} filter={`url(#${id}-ink-coverage)`} opacity=".24" />
        </mask>
      </>}
      <clipPath id={`${id}-paper-clip`}><path d={path} /></clipPath>
      <clipPath id={`${id}-clip`}><path d={path} transform={mirror} /></clipPath>
    </defs>
    <g transform={mirror}>
      <path d={path} fill="#7a6e5b" opacity=".7" transform="translate(0 .4)" filter={`url(#${id}-edge)`} />
      <g clipPath={`url(#${id}-paper-clip)`}>
        <path d={path} fill="#b4aa96" />
        <image href={puzzleArtwork.back} x={textureX} y={textureY}
          width={textureSize} height={textureSize} preserveAspectRatio="none" />
      </g>
    </g>
    {!hideText && <g clipPath={`url(#${id}-clip)`} mask={`url(#${id}-worn-ink)`} className={styles.print} filter={`url(#${id}-ink)`}>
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
    {/* Preserve the official code geometry; only its ink finish is softened. */}
    {!hideText && story.playlist && <image href="/images/puzzle/spotify-playlist-code.svg"
      x={playlistCenter - 52} y={piece.body.y + 50} width="104" height="26"
      filter={`url(#${id}-code-ink)`} mask={`url(#${id}-code-fibers)`}
      style={{ mixBlendMode: 'multiply' }} />}
  </>;
}
