/** Scope string the page passes to `navigator.serviceWorker.register`. */
export function serviceWorkerScope(base: string = import.meta.env.BASE_URL): string {
  if (base === '' || base === '/') return '/';
  return base.endsWith('/') ? base : `${base}/`;
}

/**
 * Registers `sw.js` on load, with scope equal to the site base (`/kb-wiki/`).
 * The Vite dev server is skipped so `npm run dev` does not install a worker.
 * `npm run preview` and the published site do not serve `/@vite/`, so they register.
 */
export function serviceWorkerRegisterScript(base: string = import.meta.env.BASE_URL): string {
  const scope = serviceWorkerScope(base);
  return `window.addEventListener('load', () => {
  if (!('serviceWorker' in navigator)) return;
  if (document.querySelector('script[src*="/@vite/"]')) return;
  const scope = ${JSON.stringify(scope)};
  navigator.serviceWorker.register(scope + 'sw.js', { scope: scope }).catch((error) => {
    console.error('kb-wiki service worker failed to register', error);
  });
});`;
}
