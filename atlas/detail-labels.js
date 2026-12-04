(() => {
  'use strict';

  const ns = 'http://www.w3.org/2000/svg';
  function add(parent, tag, attributes) {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    parent.appendChild(element);
    return element;
  }

  function overlaps(a, b) {
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  }

  // Work in figure-sized units so the label spacing stays consistent on phones.
  window.drawAtlasDetailLabels = function (group, {
    stops, activeName, travelerScreen, cameraScale, figureScale, chartWidth, chartHeight, toScreen
  }) {
    if (cameraScale < 10 || !stops?.length) return;
    const s = figureScale;
    const width = chartWidth / s;
    const height = chartHeight / s;
    const points = [];
    const placed = new Set();
    for (const stop of stops) {
      if (!stop.name || placed.has(stop.name) || /途中示意|航程示意/.test(stop.name)) continue;
      const position = toScreen([stop.lon, stop.lat]);
      const x = position[0] / s, y = position[1] / s;
      if (x < 4 || x > width - 4 || y < 4 || y > height - 4) continue;
      placed.add(stop.name);
      points.push({name: stop.name, x, y, active: stop.name === activeName});
    }
    if (!points.length) return;

    const reserved = [
      {left: width - 50, right: width, top: 0, bottom: 113},
      {left: width - Math.min(160, Math.max(109, width * .17 + 17)), right: width,
        top: height - Math.min(110, Math.max(82, width * .078 + 44)), bottom: height},
      {left: 0, right: 132, top: height - 72, bottom: height},
      ...points.map(p => ({left: p.x - 5, right: p.x + 5, top: p.y - 5, bottom: p.y + 5}))
    ];
    const focus = travelerScreen
      ? {x: travelerScreen[0] / s, y: travelerScreen[1] / s}
      : points.find(p => p.active);
    if (focus) reserved.push({left: focus.x - 18, right: focus.x + 18, top: focus.y - 43, bottom: focus.y + 12});
    const center = focus || {x: width / 2, y: height / 2};
    const distance = p => Math.hypot(p.x - center.x, p.y - center.y);
    points.sort((a, b) => Number(b.active) - Number(a.active) || distance(a) - distance(b));

    const layer = add(group, 'g', {transform: 'scale(' + s + ')', 'pointer-events': 'none'});
    const leaders = add(layer, 'g', {fill: 'none', stroke: '#947c58', 'stroke-width': .85, opacity: .8});
    const dots = add(layer, 'g', {'stroke-width': 1.2});
    const captions = add(layer, 'g', {class: 'j-map-type', 'font-size': 12, 'font-weight': 600,
      'paint-order': 'stroke fill', stroke: '#faf4df', 'stroke-width': 3.3});
    for (const p of points) {
      const title = add(dots, 'circle', {cx: p.x, cy: p.y, r: p.active ? 3.7 : 2.8,
        fill: p.active ? '#aa5537' : '#f9efd6', stroke: p.active ? '#fff4dd' : '#8d694a'});
      add(title, 'title', {}).textContent = p.name;
      // Approximate conservatively without measuring SVG nodes during a camera move.
      const textWidth = Array.from(p.name).reduce((w, c) => w + (c.codePointAt(0) < 256 ? 8 : 12.4), 0);
      const plans = [];
      for (const gap of [11, 24, 44]) {
        for (const side of [-1, 1]) {
          const left = side > 0 ? p.x + gap : p.x - gap - textWidth;
          for (const dy of [0, -15, 15, -32, 32, -51, 51]) plans.push([left, p.y + dy]);
          plans.push([p.x - textWidth / 2, p.y + side * (gap + 6)]);
        }
      }
      let best = null;
      for (const [x, y] of plans) {
        const box = {left: x - 3, right: x + textWidth + 3, top: y - 10, bottom: y + 10};
        if (box.left < 5 || box.right > width - 5 || box.top < 6 || box.bottom > height - 6) continue;
        if (reserved.some(other => overlaps(box, other))) continue;
        const endX = Math.max(box.left, Math.min(p.x, box.right));
        const endY = Math.max(box.top, Math.min(p.y, box.bottom));
        const length = Math.hypot(endX - p.x, endY - p.y);
        // Prefer short leaders and text that extends away from the other stops.
        const towardCenter = (x + textWidth / 2 - p.x) * (center.x - p.x) > 0;
        const score = length + (towardCenter ? 3 : 0) + Math.abs(y - p.y) * .10;
        if (!best || score < best.score) best = {x, y, box, endX, endY, length, score};
      }
      if (!best) continue;
      reserved.push(best.box);
      if (best.length > 7) {
        add(leaders, 'line', {x1: p.x, y1: p.y, x2: best.endX, y2: best.endY});
      }
      add(captions, 'text', {x: best.x, y: best.y + 4.3,
        fill: p.active ? '#86482e' : '#505646'}).textContent = p.name;
    }
  };
})();
