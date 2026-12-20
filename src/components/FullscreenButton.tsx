import { useEffect, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';

/** The browser is the source of truth: Escape and native exits also update the control. */
export default function FullscreenButton({ className = '' }: { className?: string }) {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sync = () => {
      setActive(Boolean(document.fullscreenElement));
      setError('');
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggle = async () => {
    setError('');
    setPending(true);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) {
          throw new Error('Fullscreen unavailable');
        }
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setError('No disponible en este navegador');
    } finally {
      setActive(Boolean(document.fullscreenElement));
      setPending(false);
    }
  };

  const label = active ? 'Salir de pantalla completa' : 'Pantalla completa';
  return <button type="button" className={className + ' fullscreen-button'} onClick={toggle}
    disabled={pending} aria-pressed={active} aria-label={label} title={label}>
    {active ? <Minimize size={18} aria-hidden="true"/> : <Maximize size={18} aria-hidden="true"/>}
    <span>{label}{error && <small className="fullscreen-error" role="status">{error}</small>}</span>
  </button>;
}
