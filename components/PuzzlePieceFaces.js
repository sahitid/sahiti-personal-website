import { memo } from 'react';
import { PUZZLE_WIDTH, PUZZLE_HEIGHT } from '../lib/reference-puzzle';
import { inkFragments, puzzleArtwork, puzzleLettering } from '../lib/puzzle-artwork';
import PuzzlePieceBack from './PuzzlePieceBack';
import styles from './ReferencePuzzle.module.css';

// Position and stack height belong to the wrapper. Keep the photographic
// artwork and its SVG filters out of the per-frame drag render.
function PuzzlePieceFaces({ piece, story, id }) {
  const { index, box, path } = piece;
  const clip = `${id}-piece-${index}`;
  const print = `${id}-print-${index}`;
  const photoMask = `${id}-photo-${index}`;
  const hasPhoto = puzzleArtwork.photo.src && index === puzzleArtwork.photo.piece;
  const photoFrame = puzzleArtwork.photo.frame;
  return (
    <span className={styles.turn}>
      <span className={styles.front} aria-hidden="true">
        <svg viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}>
          <defs>
            <clipPath id={clip}><path d={path} /></clipPath>
            <filter id={print} x="-2%" y="-2%" width="104%" height="104%"><feGaussianBlur stdDeviation=".12" /></filter>
            {hasPhoto && <mask id={photoMask} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.width} height={box.height}>
              <path d={path} fill="white" stroke="black" strokeWidth="2.2" strokeLinejoin="round" />
            </mask>}
          </defs>
          <path d={path} fill="#968f81" transform="translate(0 1.2)" className={styles.cardboardEdge} />
          <g clipPath={`url(#${clip})`} id={`${clip}-artwork`}>
            <image href={puzzleArtwork.src} x="0" y="0" width={PUZZLE_WIDTH} height={PUZZLE_HEIGHT} preserveAspectRatio="none" />
            <g className={styles.printedInk} filter={`url(#${print})`}>
              {inkFragments.map(fragment => <svg
                key={fragment.name} x={fragment.x} y={fragment.y}
                width={fragment.width} height={fragment.height}
                viewBox={fragment.source.join(' ')} preserveAspectRatio="xMidYMid meet"
                className={styles.inkFragment}
              ><image href={fragment.asset || puzzleArtwork.ink} x="0" y="0" width={fragment.imageWidth || 1124} height={fragment.imageHeight || 1399} /></svg>)}
              <path d="M 153 723 L 206 718" stroke="#d8b143" strokeWidth="3.5" opacity=".65" />
              {puzzleLettering.map(label => <text
                key={label.text.join(' ')} x={label.x} y={label.y}
                className={styles.printedWords} fontSize={label.size}
                textAnchor={label.anchor || 'start'}
              >
                {label.text.map((line, lineIndex) => <tspan key={line} x={label.x} dy={lineIndex ? label.leading || label.size : 0}>{line}</tspan>)}
              </text>)}
            </g>
            {hasPhoto && <g mask={`url(#${photoMask})`}>
              <image
                href={puzzleArtwork.photo.src}
                x={photoFrame.x}
                y={photoFrame.y}
                width={photoFrame.width} height={photoFrame.height}
                preserveAspectRatio="xMaxYMid slice"
              />
              <image href={puzzleArtwork.src} x="0" y="0" width={PUZZLE_WIDTH} height={PUZZLE_HEIGHT} preserveAspectRatio="none" className={styles.photoPaper} />
            </g>}
          </g>
          <path d={path} className={styles.hitArea} />
          <path d={path} className={styles.focusOutline} />
        </svg>
      </span>
      {story && <span className={styles.back} aria-hidden="true">
        <svg viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}>
            <PuzzlePieceBack piece={piece} story={story} />
            <g transform={`translate(${box.x * 2 + box.width} 0) scale(-1 1)`}>
              <path d={path} className={styles.hitArea} />
              <path d={path} className={styles.focusOutline} />
            </g>
        </svg>
      </span>}
    </span>
  );
}

export default memo(PuzzlePieceFaces);
