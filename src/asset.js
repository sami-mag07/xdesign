// Files in public/ by path, relative to where the app is served from (vite `base`), so the built
// app works at a web server's root and in any sub-folder alike.
export const asset = (path) => `${import.meta.env.BASE_URL ?? '/'}${String(path).replace(/^\//, '')}`
