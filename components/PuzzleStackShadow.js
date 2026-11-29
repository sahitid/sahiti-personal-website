import { memo, useId } from 'react';
import styles from './ReferencePuzzle.module.css';

function PuzzleStackShadow({ box, shadow }) {
  const id = useId().replace(/:/g, '');
  const sloped = shadow.max - shadow.min > .1;
  return <svg className={styles.stackShadow} viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-falloff`} gradientUnits="userSpaceOnUse"
        x1={shadow.low[0]} y1={shadow.low[1]} x2={shadow.high[0]} y2={shadow.high[1]}>
        <stop offset="0" stopColor="white" />
        <stop offset="1" stopColor="black" />
      </linearGradient>
      {[0, 1].map(layer => <filter key={layer} id={`${id}-blur-${layer}`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation={layer ? 1.1 + shadow.max * .24 : .45 + shadow.min * .12} />
      </filter>)}
      <mask id={`${id}-near`} maskUnits="userSpaceOnUse" x={box.x - 50} y={box.y - 50} width={box.width + 100} height={box.height + 100}>
        <rect x={box.x - 50} y={box.y - 50} width={box.width + 100} height={box.height + 100} fill={`url(#${id}-falloff)`} />
      </mask>
    </defs>
    <path d={shadow.path} fill="#332b1f" opacity=".16" filter={`url(#${id}-blur-1)`} />
    <path d={shadow.path} fill="#332b1f" opacity=".21" filter={`url(#${id}-blur-0)`} mask={sloped ? `url(#${id}-near)` : undefined} />
  </svg>;
}

export default memo(PuzzleStackShadow, (before, after) => before.box === after.box &&
  before.shadow.path === after.shadow.path && before.shadow.min === after.shadow.min &&
  before.shadow.max === after.shadow.max && before.shadow.low.every((n, i) => n === after.shadow.low[i]) &&
  before.shadow.high.every((n, i) => n === after.shadow.high[i]));
