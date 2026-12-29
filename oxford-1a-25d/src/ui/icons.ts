/**
 * 统一圆角双色 SVG 图标库（零跨平台 Emoji 差异）
 */
export type IconName =
  | 'film'
  | 'puzzle'
  | 'music'
  | 'book'
  | 'sprout'
  | 'star'
  | 'volume'
  | 'volumeOff'
  | 'turtle'
  | 'play'
  | 'stop'
  | 'replay'
  | 'next'
  | 'prev'
  | 'close'
  | 'chevronDown'
  | 'sparkle'
  | 'clap'
  | 'trophy'
  | 'mic';

const PATHS: Record<IconName, string> = {
  film: `<rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fill-opacity="0.2"/><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5l5 2.5-5 2.5V9.5z" fill="currentColor"/>`,
  puzzle: `<path d="M9 4.5a2 2 0 1 1 4 0h3.5A1.5 1.5 0 0 1 18 6v3.5a2 2 0 1 1 0 4V17a1.5 1.5 0 0 1-1.5 1.5H13a2 2 0 1 0-4 0H5.5A1.5 1.5 0 0 1 4 17v-3.5a2 2 0 1 0 0-4V6A1.5 1.5 0 0 1 5.5 4.5H9z" fill="currentColor" fill-opacity="0.18"/><path d="M9 4.5a2 2 0 1 1 4 0h3.5A1.5 1.5 0 0 1 18 6v3.5a2 2 0 1 1 0 4V17a1.5 1.5 0 0 1-1.5 1.5H13a2 2 0 1 0-4 0H5.5A1.5 1.5 0 0 1 4 17v-3.5a2 2 0 1 0 0-4V6A1.5 1.5 0 0 1 5.5 4.5H9z"/>`,
  music: `<path d="M9 17.5V6.5l11-2v11"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" fill-opacity="0.25"/><circle cx="17.5" cy="15.5" r="2.5" fill="currentColor" fill-opacity="0.25"/>`,
  book: `<path d="M3.5 5.5A2.5 2.5 0 0 1 6 3h6v16H6a2.5 2.5 0 0 0-2.5 2V5.5zm17 0A2.5 2.5 0 0 0 18 3h-6v16h6a2.5 2.5 0 0 1 2.5 2V5.5z" fill="currentColor" fill-opacity="0.18"/><path d="M3.5 5.5A2.5 2.5 0 0 1 6 3h6v16H6a2.5 2.5 0 0 0-2.5 2V5.5zm17 0A2.5 2.5 0 0 0 18 3h-6v16h6a2.5 2.5 0 0 1 2.5 2V5.5z"/>`,
  sprout: `<path d="M12 20V11M12 11C12 6.5 8 4 4 4c0 4 2.5 7 8 7zm0 2c0-4 3.5-7 8-7 0 4-2.5 7-8 7z" fill="currentColor" fill-opacity="0.24"/><path d="M12 20V11M12 11C12 6.5 8 4 4 4c0 4 2.5 7 8 7zm0 2c0-4 3.5-7 8-7 0 4-2.5 7-8 7zM8 20h8"/>`,
  star: `<path d="M12 3.2l2.6 5.3 5.9.9-4.3 4.2 1 5.9L12 16.7 6.8 19.5l1-5.9-4.3-4.2 5.9-.9L12 3.2z" fill="currentColor" fill-opacity="0.32"/><path d="M12 3.2l2.6 5.3 5.9.9-4.3 4.2 1 5.9L12 16.7 6.8 19.5l1-5.9-4.3-4.2 5.9-.9L12 3.2z"/>`,
  volume: `<path d="M11 5.5L6.5 9H3.5A1.5 1.5 0 0 0 2 10.5v3A1.5 1.5 0 0 0 3.5 15h3L11 18.5V5.5z" fill="currentColor" fill-opacity="0.22"/><path d="M11 5.5L6.5 9H3.5A1.5 1.5 0 0 0 2 10.5v3A1.5 1.5 0 0 0 3.5 15h3L11 18.5V5.5z"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.3 6a8.2 8.2 0 0 1 0 12"/>`,
  volumeOff: `<path d="M11 5.5L6.5 9H3.5A1.5 1.5 0 0 0 2 10.5v3A1.5 1.5 0 0 0 3.5 15h3L11 18.5V5.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>`,
  turtle: `<path d="M4.5 14a7.5 7.5 0 0 1 15 0H4.5z" fill="currentColor" fill-opacity="0.22"/><path d="M4.5 14a7.5 7.5 0 0 1 15 0H4.5zM19.5 13.5h2a1.5 1.5 0 0 1 0 3h-2M7 14v3M16 14v3"/>`,
  play: `<path d="M7 5.2v13.6a1.2 1.2 0 0 0 1.8 1l11-6.8a1.2 1.2 0 0 0 0-2l-11-6.8A1.2 1.2 0 0 0 7 5.2z" fill="currentColor" fill-opacity="0.28"/><path d="M7 5.2v13.6a1.2 1.2 0 0 0 1.8 1l11-6.8a1.2 1.2 0 0 0 0-2l-11-6.8A1.2 1.2 0 0 0 7 5.2z"/>`,
  stop: `<rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor" fill-opacity="0.28"/><rect x="6" y="6" width="12" height="12" rx="3"/>`,
  replay: `<path d="M4.5 10A7.5 7.5 0 1 1 6.7 16.8"/><path d="M4.5 4.5v5.5H10"/>`,
  next: `<path d="M5 12h13M13 6l6 6-6 6"/>`,
  prev: `<path d="M19 12H6M11 6l-6 6 6 6"/>`,
  close: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  chevronDown: `<path d="M6.5 9.5L12 15l5.5-5.5"/>`,
  sparkle: `<path d="M12 2.5l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9L12 2.5z" fill="currentColor" fill-opacity="0.28"/><path d="M12 2.5l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9L12 2.5z"/>`,
  clap: `<path d="M7.5 11.5l3.5-5.5a1.6 1.6 0 0 1 2.7 1.7l-1.5 2.4 2.8-3.8a1.6 1.6 0 0 1 2.6 1.9l-2.3 3.4 2.1-2.5a1.5 1.5 0 0 1 2.3 2l-4.2 5.4a5.5 5.5 0 0 1-8.2.5L5.5 15a2.5 2.5 0 0 1 2-3.5z" fill="currentColor" fill-opacity="0.22"/><path d="M7.5 11.5l3.5-5.5a1.6 1.6 0 0 1 2.7 1.7l-1.5 2.4 2.8-3.8a1.6 1.6 0 0 1 2.6 1.9l-2.3 3.4 2.1-2.5a1.5 1.5 0 0 1 2.3 2l-4.2 5.4a5.5 5.5 0 0 1-8.2.5L5.5 15a2.5 2.5 0 0 1 2-3.5z"/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" fill-opacity="0.24"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4.5a2.5 2.5 0 0 0 0 5H7m10-5h2.5a2.5 2.5 0 0 1 0 5H17M12 14v5M8.5 19h7"/>`,
  mic: `<rect x="9" y="3" width="6" height="10" rx="3" fill="currentColor" fill-opacity="0.22"/><rect x="9" y="3" width="6" height="10" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7"/>`,
};

export function icon(name: IconName, size = 18): string {
  return `<svg class="ui-ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}
