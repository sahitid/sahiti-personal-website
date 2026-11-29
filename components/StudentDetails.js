import { useId, useRef, useState } from 'react';

export default function StudentDetails() {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef(null);

  function closeOnEscape(event) {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    setOpen(false);
    trigger.current?.focus();
  }

  return <span onKeyDown={closeOnEscape}>
    <button ref={trigger} type="button" className="student-trigger"
      aria-expanded={open} aria-controls={id}
      title={open ? 'Hide education details' : 'Show education details'}
      onClick={() => setOpen(value => !value)}>
      <span className="note-trigger-label">student</span>
    </button>
    <span id={id} className="inline-note" hidden={!open}>
      {' [Computer Science & Economics at '}
      <a href="https://www.upenn.edu/" target="_blank" rel="noopener noreferrer">UPenn</a>
      {'’s '}<a href="https://fisher.wharton.upenn.edu/" target="_blank" rel="noopener noreferrer">M&amp;T program</a>{']'}
    </span>
  </span>;
}
