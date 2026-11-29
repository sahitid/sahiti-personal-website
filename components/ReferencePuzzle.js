import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { PUZZLE_WIDTH, PUZZLE_HEIGHT, referencePieces } from '../lib/reference-puzzle';
import { inkFragments, puzzleArtwork, puzzleDoodles, puzzleLettering, puzzleWords } from '../lib/puzzle-artwork';
import styles from './ReferencePuzzle.module.css';
import PuzzlePieceBack from './PuzzlePieceBack';
import PuzzleStory from './PuzzleStory';
import { initialPairings, initialNoteEdits, storyById, puzzleStories } from '../lib/puzzle-stories';
import PuzzlePairingEditor from './PuzzlePairingEditor';
import { spreadPuzzle, puzzleStack, supportedStack } from '../lib/puzzle-layout';
import PuzzleStackShadow from './PuzzleStackShadow';
import { createPuzzleBodies, stepPuzzleMotion, PICKUP_HEIGHT } from '../lib/puzzle-physics';

const spread = spreadPuzzle(referencePieces);

export default function ReferencePuzzle() {
  const id = useId().replace(/:/g, '');
  const [flipped, setFlipped] = useState(() => new Set());
  const [activePiece, setActivePiece] = useState(null);
  const [hasOpenedPiece, setHasOpenedPiece] = useState(false);
  const [scattered, setScattered] = useState(false);
  const [offsets, setOffsets] = useState({});
  const [stackOrder, setStackOrder] = useState(() => referencePieces.map(piece => piece.index));
  const [draggingPiece, setDraggingPiece] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const simulation = useRef(null);
  const animationFrame = useRef(null);
  const drag = useRef(null);
  const lastTap = useRef(null);
  const pointerType = useRef('mouse');
  const buttons = useRef([]);
  const router = useRouter();
  const photoFrame = puzzleArtwork.photo.frame;
  const canPair = process.env.NODE_ENV === 'development' && router.query.pair === '1';
  const [pairings, setPairings] = useState(initialPairings);
  const noteEdits = initialNoteEdits;
  const [pairingPiece, setPairingPiece] = useState(null);
  const storyByPiece = Object.fromEntries(Object.entries(pairings).map(([piece, storyId]) => [piece, {
    ...storyById[storyId], piece: Number(piece),
    statement: noteEdits[storyId]?.text || storyById[storyId].statement,
    layout: noteEdits[storyId]?.layouts?.[piece],
  }]));
  const orderedStories = Object.values(storyByPiece).sort((a, b) => a.number - b.number);
  const [readingPiece, setReadingPiece] = useState(null);
  const boardWidth = scattered ? spread.width : PUZZLE_WIDTH;
  const boardHeight = scattered ? spread.height : PUZZLE_HEIGHT;
  const stack = useMemo(() => scattered
    ? puzzleStack(referencePieces, spread, offsets, flipped, stackOrder, draggingPiece, { lift: draggingPiece === null ? 0 : PICKUP_HEIGHT }) : {},
  [scattered, offsets, flipped, stackOrder, draggingPiece]);

  useEffect(() => () => cancelAnimationFrame(animationFrame.current), []);

  function stopMotion() {
    cancelAnimationFrame(animationFrame.current);
    animationFrame.current = null;
    simulation.current = null;
    setSimulating(false);
    setDraggingPiece(null);
  }

  function animateMotion(time) {
    const motion = simulation.current;
    if (!motion) return;
    const dt = Math.min(1 / 30, Math.max(1 / 240, (time - motion.time) / 1000 || 1 / 60));
    motion.time = time;
    const result = stepPuzzleMotion({ ...motion, pieces: referencePieces, layout: spread, dt });
    if (motion.grab && motion.above.size) {
      const touching = supportedStack(result.stack, motion.grab.index);
      if (![...motion.above].some(index => touching.has(index))) {
        // Once pulled free, the held piece can pass over its former neighbors.
        motion.order = [...motion.order.filter(index => index !== motion.grab.index), motion.grab.index];
        motion.above.clear();
        setStackOrder(motion.order);
      }
    }
    if (motion.release) {
      const body = motion.bodies[motion.grab.index];
      const speed = Math.hypot(body.vx, body.vy);
      const factor = Math.min(1, 180 / (speed || 1));
      body.vx *= factor; body.vy *= factor;
      motion.grab = null;
      motion.release = false;
      setDraggingPiece(null);
    }
    setOffsets(result.offsets);
    if (result.moving) animationFrame.current = requestAnimationFrame(animateMotion);
    else { animationFrame.current = null; simulation.current = null; setSimulating(false); }
  }

  function beginMotion(index) {
    const above = supportedStack(stack, index);
    const order = [...stackOrder.filter(piece => !above.has(piece)), ...stackOrder.filter(piece => above.has(piece))];
    above.delete(index);
    const bodies = simulation.current?.bodies || createPuzzleBodies(referencePieces, offsets);
    const body = bodies[index];
    cancelAnimationFrame(animationFrame.current);
    simulation.current = { bodies, order, flipped, above, time: performance.now(),
      grab: { index, x: body.x, y: body.y }, release: false };
    setStackOrder(order);
    setDraggingPiece(index);
    setSimulating(true);
    animationFrame.current = requestAnimationFrame(animateMotion);
    return simulation.current;
  }

  function readStory(index) {
    setReadingPiece(index);
  }

  function closeStory() {
    const index = readingPiece;
    setReadingPiece(null);
    requestAnimationFrame(() => buttons.current[index]?.focus());
  }

  function flip(index) {
    if (!canPair && !storyByPiece[index]) return;
    setActivePiece(index);
    if (canPair) { setPairingPiece(index); return; }
    setHasOpenedPiece(true);
    readStory(index);
  }

  function toggleAll() {
    setFlipped(scattered ? new Set() : new Set(orderedStories.map(story => story.piece)));
    setScattered(!scattered);
    setOffsets({});
    setStackOrder(referencePieces.map(piece => piece.index));
    stopMotion();
    drag.current = null;
    setActivePiece(null);
    lastTap.current = null;
  }

  function turnPiece(index) {
    if (!storyByPiece[index]) return;
    setFlipped(previous => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      if (simulation.current) simulation.current.flipped = next;
      return next;
    });
  }

  function startDrag(event, index) {
    if (event.button !== 0 || drag.current) return;
    pointerType.current = event.pointerType;
    const scale = referencePieces[index].box.width / parseFloat(getComputedStyle(event.currentTarget).width);
    const bounds = event.currentTarget.getBoundingClientRect();
    const initial = offsets[index] || { x: 0, y: 0 };
    drag.current = { index, pointerId: event.pointerId, x: event.pageX, y: event.pageY,
      initial, snapshot: offsets, order: stackOrder, moved: false, scale,
      minX: initial.x - (bounds.left + window.scrollX - 8) * scale,
      minY: initial.y - (bounds.top + window.scrollY - 8) * scale };
    beginMotion(index);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    const current = drag.current, motion = simulation.current;
    if (!current || !motion?.grab || current.pointerId !== event.pointerId) return;
    const dx = event.pageX - current.x, dy = event.pageY - current.y;
    if (!current.moved && Math.hypot(dx, dy) < 4) return;
    current.moved = true;
    lastTap.current = null;
    motion.grab.x = Math.max(current.minX, current.initial.x + dx * current.scale);
    motion.grab.y = Math.max(current.minY, current.initial.y + dy * current.scale);
  }

  function finishDrag(event, cancelled = false) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    if (cancelled) {
      stopMotion();
      setOffsets(current.snapshot);
      setStackOrder(current.order);
      return;
    }
    // Consume the last pointer position before releasing the kinematic body.
    if (simulation.current) simulation.current.release = true;
    if (!current.moved && pointerType.current !== 'mouse') {
      const now = performance.now();
      if (lastTap.current?.index === current.index && now - lastTap.current.time < 350) {
        turnPiece(current.index);
        lastTap.current = null;
      } else lastTap.current = { index: current.index, time: now };
    }
  }

  function navigate(event, index) {
    if (scattered && event.shiftKey && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const motion = beginMotion(index);
      motion.grab.x += event.key === 'ArrowRight' ? 10 : event.key === 'ArrowLeft' ? -10 : 0;
      motion.grab.y += event.key === 'ArrowDown' ? 10 : event.key === 'ArrowUp' ? -10 : 0;
      motion.release = true;
      return;
    }
    const offsets = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 5, ArrowUp: -5 };
    const available = referencePieces.filter(piece => canPair || storyByPiece[piece.index]).map(piece => piece.index);
    let next;
    if (event.key in offsets) {
      for (let step = 1; step <= referencePieces.length; step++) {
        const candidate = (index + offsets[event.key] * step + referencePieces.length * 5) % referencePieces.length;
        if (available.includes(candidate)) { next = candidate; break; }
      }
    }
    else if (event.key === 'Home') next = available[0];
    else if (event.key === 'End') next = available.at(-1);
    else return;
    event.preventDefault();
    buttons.current[next]?.focus();
  }

  return <><div className={`${styles.frame} ${scattered ? styles.scattered : ''} ${simulating ? styles.simulating : ''}`} style={{ '--board-width': boardWidth, '--board-height': boardHeight }}>
    <div className={styles.toolbar} style={{ visibility: hasOpenedPiece ? 'visible' : 'hidden' }} aria-hidden={!hasOpenedPiece}>
      <button type="button" className={styles.flipAll} onClick={toggleAll} aria-controls={`${id}-board`}
        disabled={!hasOpenedPiece}
        aria-label={scattered ? 'Reset puzzle' : 'Flip all pieces with writing'}>
        <span aria-hidden="true">↻</span> {scattered ? 'Reset' : 'Flip all'}
      </button>
    </div>
    <div id={`${id}-board`} className={styles.puzzle} role="group" aria-label="Pieces of Me, Sahiti’s illustrated puzzle" aria-describedby={`${id}-instructions ${id}-artwork`}>
    <p id={`${id}-instructions`} className={styles.visuallyHidden}>{scattered
      ? 'The pieces with writing are turned over. Drag to move a piece. Double-click or double-tap a piece with writing to turn it over again. With a piece focused, press Enter or Space to flip it, or Shift and an arrow key to move it. Reset reassembles the puzzle.'
      : `${puzzleStories.length} pieces have personal notes and can be clicked to open an enlarged view. The other pieces are decorative. Use Flip all to turn over every piece with writing. Use the side arrows to read another note. Click outside the piece or press Escape to return to the puzzle. You can also use Tab or the arrow keys to choose a piece with a note and Enter or Space to open it.`}</p>
    <p id={`${id}-artwork`} className={styles.visuallyHidden}>A white cardboard puzzle printed with black ink drawings of {puzzleDoodles.join(', ')}. The words on the puzzle are: {puzzleWords.join('; ')}. A photograph shows Sahiti standing on a path between green hills.</p>
    {referencePieces.map(piece => {
      const { index, box, path } = piece;
      const story = storyByPiece[index];
      const interactive = canPair || Boolean(story);
      const Piece = interactive ? 'button' : 'div';
      const turned = Boolean(story) && (flipped.has(index) || readingPiece === index);
      const position = scattered ? spread.pieces[index] : box;
      const offset = scattered ? offsets[index] || { x: 0, y: 0 } : { x: 0, y: 0 };
      const resting = stack[index];
      const clip = `${id}-piece-${index}`;
      const print = `${id}-print-${index}`;
      const hasPhoto = puzzleArtwork.photo.src && index === puzzleArtwork.photo.piece;
      const photoMask = `${id}-photo-${index}`;
      return <Piece
        type={interactive ? 'button' : undefined} key={index}
        ref={node => { buttons.current[index] = interactive ? node : null; }}
        className={`${styles.piece} ${interactive ? styles.interactive : styles.staticPiece} ${turned ? styles.flipped : ''} ${draggingPiece === index ? styles.dragging : ''}`}
        style={{
          left: `calc(var(--assembled-width) * ${position.x} / ${PUZZLE_WIDTH})`, top: `calc(var(--assembled-width) * ${position.y} / ${PUZZLE_WIDTH})`,
          width: `calc(var(--assembled-width) * ${box.width} / ${PUZZLE_WIDTH})`, height: `calc(var(--assembled-width) * ${box.height} / ${PUZZLE_WIDTH})`,
          transform: `translate(${offset.x / box.width * 100}%, ${offset.y / box.height * 100}%) rotate(${scattered ? position.rotation + (offset.angle || 0) : 0}deg)`,
          zIndex: scattered ? stack[index].order + 1 : interactive && activePiece === index ? 100 : turned ? 50 : 1,
          '--stack-height': `calc(var(--assembled-width) * ${resting?.height || 0} / ${PUZZLE_WIDTH})`,
          '--rest-origin': `${resting?.originX || 50}% ${resting?.originY || 50}%`,
          '--tilt-x': `${resting?.tiltX || 0}deg`, '--tilt-y': `${resting?.tiltY || 0}deg`,
        }}
        aria-label={canPair ? `Pair piece ${index + 1}` : story ? `${scattered ? 'Flip' : 'Read'} ${story.title}, piece ${index + 1}` : undefined}
        aria-hidden={!interactive || undefined}
        aria-pressed={interactive ? turned : undefined}
        aria-description={scattered && turned ? story.statement : undefined}
        aria-haspopup={interactive && !scattered ? 'dialog' : undefined}
        onClick={interactive ? event => { if (!scattered) flip(index); else if (event.detail === 0) turnPiece(index); } : undefined}
        onDoubleClick={scattered && story ? () => { if (pointerType.current === 'mouse') turnPiece(index); } : undefined}
        onPointerDown={scattered ? event => startDrag(event, index) : undefined}
        onPointerMove={scattered ? moveDrag : undefined}
        onPointerUp={scattered ? finishDrag : undefined}
        onPointerCancel={scattered ? event => finishDrag(event, true) : undefined}
        onLostPointerCapture={scattered ? event => finishDrag(event, true) : undefined}
        onDragStart={scattered ? event => event.preventDefault() : undefined}
        onPointerEnter={interactive ? () => setActivePiece(index) : undefined} onPointerLeave={interactive ? () => setActivePiece(null) : undefined}
        onFocus={interactive ? () => setActivePiece(index) : undefined} onBlur={interactive ? () => setActivePiece(null) : undefined}
        onKeyDown={interactive ? event => navigate(event, index) : undefined}
      >
        {scattered && <PuzzleStackShadow box={box} shadow={resting.shadow} />}
        <span className={styles.lift}><span className={styles.turn}>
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
        </span></span>
      </Piece>;
    })}
  </div></div>
    {canPair && <PuzzlePairingEditor pieceIndex={pairingPiece} pairings={pairings} frontId={`${id}-piece-${pairingPiece}-artwork`}
      onSave={next => { setPairings(next); setPairingPiece(null); }} onClose={() => setPairingPiece(null)} />}
    {readingPiece !== null && <PuzzleStory story={storyByPiece[readingPiece]} stories={orderedStories} onClose={closeStory} onSelect={readStory} />}
  </>;
}
