import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

/** Tile hosts allowed in the CSP, derived from the configured tile URLs. */
const tileHosts = [
  process.env.NEXT_PUBLIC_MAP_TILES_LIGHT || 'https://tile.openstreetmap.org/',
  process.env.NEXT_PUBLIC_MAP_TILES_DARK,
].filter((u): u is string => !!u)
  .map((u) => new URL(u.replace(/\{[^}]+\}/g, 'x')).origin.replace('://x.', '://*.'))
  .filter((v, i, a) => a.indexOf(v) === i)
  .join(' ');

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${tileHosts}`,
  "font-src 'self'",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const commonHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

const nextConfig: NextConfig = {
  // Docker image uses the self-contained server; locally `npm start` runs the regular one
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  poweredByHeader: false,
  async headers() {
    return [
      // app pages & API (everything except uploaded files)
      { source: '/((?!api/files/).*)', headers: [{ key: 'Content-Security-Policy', value: csp }, ...commonHeaders] },
      { source: '/api/((?!files/).*)', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
      // uploaded files: rendered in a sandbox, no scripts, cannot touch the app origin
      {
        source: '/api/files/:name',
        headers: [{ key: 'Content-Security-Policy', value: "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" }, ...commonHeaders],
      },
    ];
  },
};

export default nextConfig;
