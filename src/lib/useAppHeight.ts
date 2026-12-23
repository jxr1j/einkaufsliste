import { useEffect } from 'react';

/** iOS schiebt die Tastatur über die Seite, statt sie zu verkleinern. So bleibt das Eingabefeld sichtbar. */
export function useAppHeight() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      if (viewport.scale > 1.01) return; // Seite ist mit zwei Fingern vergrössert
      document.documentElement.style.setProperty('--app-height', `${viewport.height}px`);
      window.scrollTo(0, 0);
    };
    update();
    viewport.addEventListener('resize', update);
    return () => viewport.removeEventListener('resize', update);
  }, []);
}
