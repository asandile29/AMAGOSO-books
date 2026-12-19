import { useEffect } from 'react';

export default function Toast({ message, onDone, duration = 2600 }) {
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(onDone, duration);
    return () => clearTimeout(t);
  }, [message, onDone, duration]);
  if (!message) return null;
  return <div className="toast" role="status">{message}</div>;
}
