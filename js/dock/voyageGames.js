// Canvas puzzles for the story overlay. Creating a game has no DOM, save or reward effects.
// Both controls and pointer hits feed the same four directional edges.
const turns = { l: [-1, 0], u: [0, -1], d: [0, 1], r: [1, 0] };
const keys = Object.keys(turns);
const direction = { l: 'left', u: 'up', d: 'down', r: 'right' };
const charts = [
  { moves: 13, rows: ['..#..2H', '.1..#..', '.#..##.', 'S..#...'] },
  { moves: 21, rows: ['.2..#..H', '.##...#.', '...#..3.', '#...##..', 'S.1...#.'] },
  { moves: 24, rows: ['...2.#..H', '.##..#.#.', '..1#...#4', '.#..##.#.', 'S..#..3..'] },
];

export function makePilotChart(d, random = Math.random) {
  const chart = charts[d - 1], rows = chart.rows.slice();
  // Reflections preserve each chart's solution and its move budget on replay.
  if (random() < 0.5) rows.reverse();
  const cells = rows.join(''), width = rows[0].length, height = rows.length;
  const total = d + 1, first = cells.indexOf('S');
  const route = [{ x: first % width, y: Math.floor(first / width), found: 0 }];
  const ship = () => route[route.length - 1], left = () => chart.moves + 1 - route.length;
  const dx = 608 / width, dy = 328 / height;
  let message = '', until = 0;
  function note(text) { message = text; until = 1.3; }
  return {
    retry() { route.length = 1; until = 0; },
    tap(x, y) {
      const col = Math.floor((x - 16) / dx), row = Math.floor((y - 16) / dy);
      return keys.find(k => ship().x + turns[k][0] === col && ship().y + turns[k][1] === row);
    },
    status() {
      if (until > 0) return message;
      const next = ship().found === total ? 'Reach the light' : 'Next buoy ' + (ship().found + 1);
      return next + '  ·  ' + left() + ' moves left';
    },
    step(dt, input) {
      until -= dt;
      if (input.a) {
        if (route.length > 1) route.pop();
        until = 0;
        return null;
      }
      const key = keys.find(k => input[k]);
      if (!key) return null;
      const x = ship().x + turns[key][0], y = ship().y + turns[key][1], tile = rows[y]?.[x];
      if (!tile || tile === '#') {
        note(tile ? 'Reef ahead! Find a way around.' : 'Stay on the chart.');
        return null;
      }
      let found = ship().found;
      until = 0;
      if (+tile === found + 1) found++;
      else if (+tile > found || (tile === 'H' && found < total)) note('Visit buoy ' + (found + 1) + ' first.');
      route.push({ x, y, found });
      if (tile === 'H' && found === total) return 'win';
      if (left()) return null;
      note('Out of moves');
      return 'fail';
    },
    draw(g, w, h) { drawChart(g, w, h, rows, route, dx, dy); },
  };
}

const lamps = [107, 249, 391, 533];
export function makeSignals(d, random = Math.random) {
  const sequence = [];
  for (let i = 0; i < [3, 4, 6][d - 1]; i++) {
    const options = keys.filter(k => k !== sequence[i - 1]);
    sequence.push(options[Math.floor(random() * options.length)]);
  }
  const beat = 1.08 - d * 0.1;
  let time, sent, flash, miss;
  function replay() { time = -0.65; sent = flash = 0; miss = null; }
  replay();
  function watching() { return time < sequence.length * beat; }
  function lit() {
    if (watching()) return time >= 0 && time % beat < beat * 0.72 ? sequence[Math.floor(time / beat)] : null;
    return flash > 0 ? sequence[sent - 1] : miss;
  }
  return {
    retry: replay,
    tap(x, y) { return y >= 80 && y <= 246 ? keys[lamps.findIndex(cx => Math.abs(cx - x) <= 66)] : null; },
    status() {
      if (miss) return 'Expected ' + direction[miss];
      if (watching()) return 'Watch the lights' + (lit() ? '  ·  ' + direction[lit()].toUpperCase() : '  ·  …');
      return 'Your turn  ·  ' + sent + ' of ' + sequence.length + ' sent';
    },
    step(dt, input) {
      if (input.a) { replay(); return null; }
      const wait = watching();
      time += dt;
      flash = Math.max(0, flash - dt);
      if (wait) return null;
      const key = keys.find(k => input[k]);
      if (!key) return null;
      if (key !== sequence[sent]) { miss = sequence[sent]; flash = 0; return 'fail'; }
      flash = 0.28;
      return ++sent === sequence.length ? 'win' : null;
    },
    draw(g, w, h) {
      const seen = watching() ? Math.max(0, Math.floor(time / beat) + 1) : sent;
      drawSignals(g, w, h, lit(), seen, sequence.length, watching(), miss);
    },
  };
}

// The artwork is composed in a 640 × 360 frame, independent of device scale.
function shape(g, points, color, stroke, size = 2) {
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  if (color) { g.closePath(); g.fillStyle = color; g.fill(); }
  if (stroke) { g.lineWidth = size; g.strokeStyle = stroke; g.stroke(); }
}
function disc(g, x, y, r, color, stroke, size = 2) {
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  if (stroke) { g.lineWidth = size; g.strokeStyle = stroke; g.stroke(); }
}
function wash(g, from, to, y, height) {
  const fill = g.createLinearGradient(0, y, 0, y + height);
  fill.addColorStop(0, from); fill.addColorStop(1, to);
  g.fillStyle = fill; g.fillRect(0, y, 640, height);
}
function boat(g, hull, sail) {
  shape(g, [-27,8, 28,8, 16,20, -17,20], hull, '#112d35', 3);
  shape(g, [-17,13, 16,13], null, '#e9ac55', 3);
  shape(g, [0,6, 0,-28], null, '#142b33', 4);
  shape(g, [-3,-22, -3,4, -21,4], sail, '#143141');
  shape(g, [2,-18, 20,4, 2,4], '#ffb847', '#143141');
  shape(g, [0,-32, 16,-28, 0,-24], '#ee5843', '#163741');
}
function beacon(g) {
  disc(g, 0, -12, 18, '#ffe5824d');
  shape(g, [-25,21, -14,13, 15,13, 25,21], '#25374b', '#0b2a3d');
  shape(g, [-10,15, -6,-10, 6,-10, 10,15], '#fff3c5', '#252a30');
  shape(g, [-7,-2, 8,4, 9,11, -9,4], '#bf4032');
  shape(g, [-9,-11, -9,-21, 9,-21, 9,-11], '#ffda58', '#33231d');
  shape(g, [-12,-21, 0,-29, 12,-21], '#d74735', '#262732');
  shape(g, [-12,-16, -22,-16, -26,-16, -30,-16], null, '#ffeaa0', 3);
  shape(g, [12,-16, 30,-16], null, '#ffeaa0', 3);
}
function drawChart(g, w, h, rows, route, dx, dy) {
  g.save(); g.scale(w / 640, h / 360); g.lineJoin = g.lineCap = 'round';
  wash(g, '#1a465a', '#116f79', 0, 360);
  const ship = route[route.length - 1];
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0].length; x++) {
    const a = 16 + x * dx, b = 16 + y * dy;
    const tile = rows[y][x], reachable = Math.abs(ship.x - x) + Math.abs(ship.y - y) === 1 && tile !== '#';
    g.fillStyle = reachable ? '#89f6d536' : (x + y) % 2 ? '#e8fff908' : '#0d223312';
    g.fillRect(a, b, dx, dy); g.strokeStyle = '#a8dfdb47'; g.lineWidth = 1; g.strokeRect(a, b, dx, dy);
    g.save(); g.translate(a + dx / 2, b + dy / 2);
    if (tile === '#') {
      disc(g, 0, 1, 26, '#58c2af7a', '#98dfc6');
      shape(g, [-25,12, -16,-4, -10,1, 2,-19, 21,13], '#617479', '#142f3c', 3);
      shape(g, [2,-19, 2,4, -4,13, 21,13], '#314557');
      shape(g, [-7,-5, 2,-19, 9,-7, 0,-10], '#cfddd3');
      shape(g, [9,15, 16,-3, 27,15], '#738680', '#203844');
    } else if (tile === 'H') beacon(g);
    else if (+tile) {
      const marked = +tile <= ship.found;
      disc(g, 0, 0, 23, '#213748', marked ? '#74e8bd' : +tile === ship.found + 1 ? '#fff5bc' : '#ad8556', 3);
      disc(g, 0, 0, 18, marked ? '#74e8bd' : '#faca65');
      g.fillStyle = '#153344'; g.font = 'bold 29px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(marked ? '✓' : tile, 0, 1);
    } else {
      g.translate(((x * 7 + y * 9) % 23) - 11, ((x * 13 + y * 7) % 25) - 12);
      shape(g, [-13,2, -7,-1, 0,2, 6,-1, 13,2], null, '#a7f5e454', 2);
    }
    g.restore();
  }
  // Dots stop short of each buoy so its number stays legible.
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    for (const t of [0.38, 0.5, 0.62]) {
      disc(g, 16 + (a.x + 0.5 + (b.x - a.x) * t) * dx, 16 + (a.y + 0.5 + (b.y - a.y) * t) * dy, 3, '#ffe6ab');
    }
  }
  g.strokeStyle = '#cba972'; g.lineWidth = 2; g.strokeRect(8, 8, 624, 344);
  for (const x of [8, 632]) for (const y of [8, 352]) disc(g, x, y, 4, '#f4d398');
  g.translate(16 + (ship.x + 0.5) * dx, 16 + (ship.y + 0.5) * dy);
  disc(g, 0, 0, 30, '#19394d', '#ffefaf', 3);
  boat(g, '#94382c', '#fff5ce');
  g.restore();
}

function drawSignals(g, w, h, active, count, total, watching, miss) {
  g.save(); g.scale(w / 640, h / 360); g.lineJoin = g.lineCap = 'round';
  wash(g, '#07152f', '#646098', 0, 253);
  for (let i = 1; i <= 54; i++) disc(g, (97 * i) % 639, (71 * i) % 206, 1 + i % 2 * 0.7, '#fff8da95');
  disc(g, 462, 85, 49, '#ffedbb16'); disc(g, 462, 85, 38, '#ffe8ab');
  disc(g, 447, 77, 34, '#343967');
  shape(g, [0,221, 32,215, 65,231, 134,242, 161,256, 0,256], '#102644');
  shape(g, [640,203, 589,222, 561,233, 501,238, 465,255, 640,255], '#112540');
  g.save(); g.translate(320,246); g.scale(0.72,0.72); boat(g,'#152340','#263357'); g.restore();
  wash(g, '#2c6284', '#102140', 253, 107);
  for (let i = 1; i <= 82; i++) {
    const x = (127 * i) % 647, y = 255 + (17 * i) % 105;
    shape(g, [x - i % 16,y, x + 9,y], null, Math.abs(x - 467) < 20 + (y - 253) / 3 ? '#ffebad99' : '#90cdd34d');
  }
  shape(g, [0,21, 212,34, 443,31, 640,15], null, '#180f1d', 14);
  shape(g, [0,17, 212,30, 443,27, 640,11], null, '#b98248', 3);
  for (let i = 0; i < lamps.length; i++) {
    const k = keys[i], lit = k === active, ink = '#160f20';
    g.save(); g.translate(lamps[i], 160);
    shape(g, [0,-141, 0,-76], null, ink, 6);
    shape(g, [0,-141, 0,-76], null, '#c39b61', 2);
    if (lit) {
      const halo = g.createRadialGradient(0,0,24,0,0,108);
      halo.addColorStop(0, '#ffd976ed'); halo.addColorStop(1, '#ff9c3600');
      g.fillStyle = halo; g.fillRect(-108,-108,216,216);
      g.fillStyle = '#ffcf7bbc';
      for (let j = 0; j < 6; j++) g.fillRect(-21 + j * 3, 99 + j * 6, 42 - j * 6, 3);
    }
    disc(g, 0,-72, 11, '#0000','#dcac64',5);
    shape(g, [-50,-46, -21,-68, 21,-68, 50,-46], '#b78146', ink,4);
    shape(g, [-42,-44, 42,-44, 36,44, -36,44], lit ? '#ffef98' : '#182d49', ink, 6);
    shape(g, [-40,-42, -34,42, 34,42, 40,-42], null, '#cd9353', 4);
    shape(g, [-39,44, 39,44, 44,58, -44,58], '#b5793b', ink, 4);
    shape(g, [-45,-46, 45,-46], null, '#ffda83', 5);
    g.rotate(Math.atan2(turns[k][1], turns[k][0]));
    shape(g, [-20,0, 18,0, 1,-17, 18,0, 1,17], null, lit ? '#501b11' : '#b1cada', lit ? 12 : 7);
    g.restore();
  }
  for (let j = 0; j < total; j++) {
    const fill = j < count ? (watching ? '#ffd46d' : '#66e1ca') : miss && j === count ? '#ee7764' : '#162939';
    disc(g, 320 + (j - (total - 1) / 2) * 38, 323, 11, fill, '#ffedc4', 3);
  }
  g.restore();
}
