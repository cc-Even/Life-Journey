(() => {
  const paths = {
    heart:'<path d="M20.6 5.8a5.5 5.5 0 0 0-7.8 0l-.8.9-.8-.9a5.5 5.5 0 0 0-7.8 7.8L12 22l8.6-8.4a5.5 5.5 0 0 0 0-7.8Z"/>',
    comment:'<path d="M8 19H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-5l-5 3zM7.5 9h9m-9 5h5"/>',
    map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
    images:'<rect x="5" y="3" width="16" height="15" rx="2"/><path d="M2 7v12a2 2 0 0 0 2 2h13M5 15l4-4 3 3 4-5 5 6"/><circle cx="10" cy="7.5" r="1"/>',
    book:'<path d="M3 4c3-.8 6-.5 9 1.5C15 3.5 18 3.2 21 4v15c-3-.8-6-.5-9 1.5-3-2-6-2.3-9-1.5zM12 5.5v15"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
    globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.4" ry="9"/><path d="M3 12h18"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2"/>',
    plus:'<path d="M5 12h14m-7-7v14"/>',minus:'<path d="M5 12h14"/>',
    focus:'<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    pointer:'<path d="m4 3 7 17 2.2-7L20 10z"/>',
    expand:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
    play:'<path d="m7 4 13 8-13 8z" fill="currentColor" stroke-width="1"/>',pause:'<path d="M8 5v14m8-14v14" stroke-width="3.5"/>',
    left:'<path d="m14.5 6-6 6 6 6"/>',right:'<path d="m9.5 6 6 6-6 6"/>',chevronDown:'<path d="m6 9 6 6 6-6"/>',
    plane:'<path d="m21 3-5 17-3-7-7-3 15-7ZM13 13l4-5"/>',
    bus:'<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 12h16M7 19v2m10-2v2M8 16h1m6 0h1"/>',
    walk:'<circle cx="14" cy="4" r="1.6"/><path d="m7 21 4-6 1-6 3 4h4M9 9l-3 5m1-4 5-2m-1 7 5 6"/>',
    rail:'<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 10h14M8 14h1m6 0h1m-6 4-3 3m8-3 3 3"/>',
    ferry:'<path d="M5 13V8h14v5M9 8V4h6v4M3 15l9-4 9 4-3 5m-12 0-3-5m0 6c2 1 4 1 6-1 2 2 4 2 6 0 2 2 4 2 6 1"/>',
    x:'<path d="m6 6 12 12M18 6 6 18"/>'
  };
  window.icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name] || '')+'</svg>';
  document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = window.icon(el.dataset.icon));
})();
