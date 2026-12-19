const paths = {
  play: '<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  reset: '<path d="M4 9a8 8 0 1 1 1 8M4 9V4m0 5h5"/>',
  back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  forward: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  leftRight: '<path d="M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4"/>',
  return: '<path d="M9 7H5v5m0-5 5 5M5 12h9a5 5 0 0 1 5 5v2"/>',
  check: '<path d="m5 12 4 4L19 6" stroke-width="2.4"/>',
  cross: '<path d="m6 6 12 12M18 6 6 18" stroke-width="2.2"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  blank: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  dot: '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
  circle: '<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>',
  ellipsis: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  spark: '<path d="M12 3v18M3 12h18M6 6l12 12M18 6 6 18"/>',
  up: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  corner: '<path d="M5 4v10a3 3 0 0 0 3 3h11m-5-5 5 5-5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  down: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  bulb: '<path d="M9 18h6M10 22h4M8.5 15.5A6 6 0 1 1 15.5 15.5C14.5 16.2 14 17 14 18h-4c0-1-.5-1.8-1.5-2.5Z"/>',
  robot: '<rect x="5" y="7" width="14" height="12" rx="3"/><path d="M12 3v4M8 11h.01M16 11h.01M9 15h6M2 12v4M22 12v4"/>',
  pencil: '<path d="m4 16-1 5 5-1L20 8l-4-4L4 16ZM14 6l4 4M4 16l4 4"/>',
  flag: '<path d="M5 21V4m0 1h12l-2 4 2 4H5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"/>',
};

export function icon(name, className = '') {
  return `<svg class="ui-icon ${className}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.dot}</svg>`;
}

export function symbolIcon(symbol) {
  const name = {
    '←': 'back', '→': 'forward', '↔': 'leftRight', '↩': 'return',
    '✓': 'check', '×': 'cross', '■': 'stop', '□': 'blank',
    '●': 'circle', '…': 'ellipsis', '·': 'dot',
  }[symbol];
  return name ? icon(name) : '';
}
