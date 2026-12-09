import { useEffect, useRef, useState } from 'react';

/**
 * Copies text to the clipboard and says how it went for a moment: "Copied", or why it failed (the browser can
 * refuse, for example on an http page or without permission), instead of failing silently.
 */
export function useCopyFeedback() {
  const [state, setState] = useState<{ message: string; failed: boolean }>({ message: '', failed: false });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(text: string | (() => Promise<string>)) {
    try {
      await navigator.clipboard.writeText(typeof text === 'string' ? text : await text());
      setState({ message: 'Copied', failed: false });
    } catch {
      setState({ message: 'The browser did not allow copying. Select the text and copy it instead.', failed: true });
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState({ message: '', failed: false }), 2500);
  }

  return { copy, message: state.message, failed: state.failed };
}
