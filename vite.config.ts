import { defineConfig } from 'vite';

// `base: './'` makes built asset paths relative, so the site works whether it's
// served from a domain root (Vercel / Netlify / a custom domain) or from a
// project subpath (GitHub Pages at username.github.io/<repo>/) — no need to hard-
// code the repository name. The app stores state in the URL hash, which is
// unaffected by the base path.
export default defineConfig({
  base: './',
});
