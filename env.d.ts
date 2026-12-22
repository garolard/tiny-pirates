// Vite's build flags (import.meta.env): main.js sails the in-page sea on the dev server and in test builds (THREEDOG_TEST: npm test, shot, perf)
// only, so a production build leaves game/local-sea.js out.
interface ImportMeta { readonly env: { readonly DEV: boolean, readonly THREEDOG_TEST: boolean, readonly BASE_URL: string } }
