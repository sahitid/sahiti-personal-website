import { useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import styles from './StudentDetails.module.css';

export default function StudentDetails() {
  const [open, setOpen] = useState(false);
  const [heights, setHeights] = useState(null);
  const id = useId();
  const triggers = useRef([]);
  const sentences = useRef([]);
  const restoreFocus = useRef(false);
  const reducedMotion = useReducedMotion();
  const transition = { duration: reducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] };

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      setHeights(sentences.current.map(sentence => sentence.getBoundingClientRect().height));
    });
    sentences.current.forEach(sentence => observer.observe(sentence));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!restoreFocus.current) return;
    triggers.current[open ? 1 : 0]?.focus({ preventScroll: true });
    restoreFocus.current = false;
  }, [open]);

  function toggle() {
    restoreFocus.current = true;
    setOpen(value => !value);
  }

  function closeOnEscape(event) {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    toggle();
  }

  return <motion.div className={styles.flow} onKeyDown={closeOnEscape}
    initial={false} animate={{ height: heights?.[open ? 1 : 0] ?? 'auto' }} transition={transition}>
    {/* Each sentence wraps normally. Dissolving between them avoids moving words across lines. */}
    {[false, true].map((expanded, index) => {
      const active = expanded === open;
      return <motion.div key={index} ref={element => { sentences.current[index] = element; }}
        className={expanded ? styles.expanded : undefined} data-student-sentence data-active={active}
        aria-hidden={!active} inert={active ? undefined : ''}
        style={{ pointerEvents: active ? 'auto' : 'none' }} initial={false}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: reducedMotion ? 0 : active ? 0.22 : 0.12, delay: reducedMotion || !active ? 0 : 0.08 }}>
        {'I’m a '}
        <button ref={element => { triggers.current[index] = element; }} type="button"
          className={`student-trigger ${styles.trigger}`} data-note-visible={expanded}
          aria-expanded={open} aria-controls={`${id}-details`} tabIndex={active ? undefined : -1}
          title={expanded ? 'Hide education details' : 'Show education details'} onClick={toggle}>
          <span className="note-trigger-label">student</span>
        </button>
        {expanded && <span id={`${id}-details`} className={styles.details} data-student-details>
          {' [CS + Finance @ '}
          <a href="https://fisher.wharton.upenn.edu/" target="_blank" rel="noopener noreferrer"
            tabIndex={active ? undefined : -1}>UPenn M&amp;T</a>{']'}
        </span>}
        {' & developer focused on human-centered technology.'}
      </motion.div>;
    })}
  </motion.div>;
}
