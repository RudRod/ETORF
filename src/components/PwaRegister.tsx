'use client';

import { useEffect } from 'react';

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          // Service worker prêt
          console.log('ETORF: service worker enregistré');
        })
        .catch((err) => {
          console.warn('ETORF: échec service worker', err);
        });
    });
  }, []);

  return null;
}
