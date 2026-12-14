/**
 * Map tiles. Defaults to the standard OpenStreetMap tiles (no API key; fine for light
 * internal use under the OSM tile usage policy). For heavier/commercial use set
 * NEXT_PUBLIC_MAP_TILES_LIGHT (and optionally _DARK) to a provider such as MapTiler or
 * Stadia. Without a dark URL the light tiles are darkened with a CSS filter.
 * Tile hosts must be allowed in the CSP — next.config.ts derives it from these variables.
 */
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const TILES = {
  light: process.env.NEXT_PUBLIC_MAP_TILES_LIGHT || OSM,
  dark: process.env.NEXT_PUBLIC_MAP_TILES_DARK || '',
  attribution:
    process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
};
