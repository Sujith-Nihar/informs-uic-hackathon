// Local empty PostCSS config so postcss-load-config does NOT walk up to a
// stray d:\postcss.config.js. Tailwind v4 is loaded via @tailwindcss/vite,
// which bypasses PostCSS entirely — we just need to short-circuit the search.
module.exports = { plugins: [] }
