import { useEffect, useId, useRef, useState } from 'react';

const EMAIL = 'sahitid@wharton.upenn.edu';

export default function EmailCopyButton() {
  const [status, setStatus] = useState('idle');
  const feedbackId = useId();
  const timer = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  async function copyEmail() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(EMAIL);
      if (!mounted.current) return;
      setStatus('copied');
      timer.current = setTimeout(() => setStatus('idle'), 2200);
    } catch {
      if (mounted.current) setStatus('error');
    }
  }

  return (
    <span className="email-copy">
      <button
        type="button"
        onClick={copyEmail}
        aria-label="Copy email address"
        aria-describedby={status === 'error' ? feedbackId : undefined}
        title={`Copy ${EMAIL}`}
      >
        <span className="social-icon" style={{ '--icon-url': 'url(/mail.svg)' }} aria-hidden="true" />
      </button>
      <span id={feedbackId} className="email-copy-status" role="status" aria-live="polite" aria-atomic="true">
        {status === 'copied' && 'Copied'}
        {status === 'error' && <><span className="sr-only">Couldn’t copy automatically. Email address: </span>{EMAIL}</>}
      </span>
    </span>
  );
}
