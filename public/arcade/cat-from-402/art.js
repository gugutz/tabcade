// Pixel coordinates are shared by the facade and its native button hit areas.
export const W = 228,
  H = 190,
  WW = 65,
  WH = 25;
export const windowBox = i => ({ x: 39 + (i % 2) * 84, y: 40 + Math.floor(i / 2) * 35 });
const ink = '#282337',
  cream = '#fff0c1',
  wood = '#6d4049',
  teal = '#58999a',
  coral = '#d35d55';
const colors = [
  ['#ffcb83', '#eda465'],
  ['#e5bba1', '#d29a84'],
  ['#fbda9c', '#e7bb82'],
  ['#a4d0ba', '#8ab3a4'],
  ['#e4afad', '#d49598']
];
const digits = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717'];
function pixels(g, pattern, x, y, palette, scale = 1) {
  pattern.forEach((row, j) =>
    [...row].forEach((k, i) => {
      if (!palette[k]) return;
      g.fillStyle = palette[k];
      g.fillRect(x + i * scale, y + j * scale, scale, scale);
    })
  );
}
export function cat(g, x, y, scale = 1) {
  pixels(
    g,
    [
      '..k...k.......',
      '..kk.kk.......',
      '..kkkkk.......',
      '..kykyk.....kk',
      '...kwkk.....wk',
      '...rrrkk....kk',
      '...kwkkkk..kk.',
      '..kkwwkkkkkk..',
      '..kkwwkkkkk...',
      '..wwkkkwwkk...'
    ],
    x,
    y,
    { k: ink, y: '#f8cf64', w: cream, r: coral },
    scale
  );
}
function digitLabel(g, n, x, y) {
  g.fillStyle = '#e8bea4';
  [...String(n)].forEach((d, i) =>
    [...digits[+d]].forEach((row, j) => {
      for (let k = 0; k < 3; k++) if (+row & (4 >> k)) g.fillRect(x + i * 4 + k, y + j, 1, 1);
    })
  );
}

function prop(g, kind, changed) {
  const r = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const leaf = '#36785f',
    light = '#70a574',
    paper = '#f9e5b5',
    blue = '#47788d';
  switch (kind) {
    case 'plant':
      if (changed) {
        r(3, 16, 10, 6, coral);
        r(11, 15, 3, 8, wood);
        r(13, 18, 9, 2, leaf);
        r(17, 14, 5, 5, leaf);
        r(19, 19, 7, 3, light);
      } else {
        r(9, 15, 9, 7, coral);
        r(7, 14, 13, 3, wood);
        r(12, 5, 2, 10, leaf);
        r(5, 6, 7, 5, leaf);
        r(14, 4, 7, 5, light);
        r(7, 4, 3, 3, light);
      }
      break;
    case 'books':
      if (changed) {
        r(1, 19, 13, 3, blue);
        r(16, 18, 11, 4, coral);
        r(10, 13, 3, 7, wood);
        r(13, 15, 3, 7, paper);
      } else {
        r(3, 18, 18, 4, blue);
        r(5, 14, 16, 4, coral);
        r(4, 10, 14, 4, leaf);
        r(7, 11, 10, 1, paper);
        r(7, 16, 12, 1, paper);
      }
      break;
    case 'lamp':
      if (changed) {
        r(2, 12, 3, 10, ink);
        r(5, 16, 11, 2, wood);
        r(15, 13, 6, 7, blue);
        r(21, 10, 3, 12, blue);
      } else {
        r(6, 20, 15, 2, ink);
        r(12, 10, 2, 10, wood);
        r(10, 4, 7, 3, blue);
        r(7, 7, 13, 4, blue);
        r(5, 11, 17, 3, blue);
        r(7, 14, 13, 2, paper);
      }
      break;
    case 'yarn':
      if (changed) {
        r(1, 18, 4, 4, coral);
        r(5, 20, 6, 2, wood);
        r(10, 17, 2, 4, wood);
        r(12, 17, 6, 2, wood);
        r(17, 19, 3, 2, wood);
        r(20, 20, 6, 2, wood);
      } else {
        r(5, 12, 14, 8, coral);
        r(8, 10, 8, 12, coral);
        r(7, 14, 7, 2, paper);
        r(11, 17, 6, 1, paper);
        r(18, 20, 6, 2, wood);
      }
      break;
    case 'picture': {
      const x = changed ? 14 : 3,
        y = changed ? 10 : 2;
      r(x, y, 15, 12, wood);
      r(x + 2, y + 2, 11, 8, paper);
      r(x + 4, y + 6, 6, 3, leaf);
      r(x + 9, y + 3, 2, 2, coral);
      break;
    }
    case 'cup':
      if (changed) {
        r(1, 20, 23, 2, '#9a6856');
        r(12, 16, 10, 5, paper);
        r(13, 14, 5, 3, wood);
        r(20, 15, 2, 7, blue);
      } else {
        r(6, 13, 12, 8, blue);
        r(6, 12, 12, 2, ink);
        r(18, 14, 4, 2, blue);
        r(20, 16, 2, 3, blue);
        r(17, 18, 4, 2, blue);
        r(4, 21, 17, 1, paper);
      }
      break;
    case 'radio': {
      const x = changed ? 15 : 2,
        y = changed ? 13 : 6;
      r(0, 15, 15, 2, wood);
      r(x, y, 15, 9, teal);
      r(x + 2, y + 2, 6, 4, ink);
      r(x + 10, y + 2, 3, 2, paper);
      if (changed) r(14, 8, 1, 7, ink);
      else {
        r(11, 2, 1, 5, ink);
        r(12, 1, 2, 1, ink);
      }
      break;
    }
    case 'laundry': {
      r(0, 5, 28, 1, wood);
      const x = changed ? 15 : 5,
        y = changed ? 17 : 6;
      r(x, y, 13, 3, blue);
      r(x + 3, y + 2, 7, changed ? 3 : 8, blue);
      r(x + 5, y, 3, 1, paper);
      break;
    }
  }
}

export function drawBuilding(canvas, round, phase, selected) {
  const g = canvas.getContext('2d');
  const r = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const sky = g.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, '#383652');
  sky.addColorStop(1, '#b57880');
  r(0, 0, W, H, sky);
  for (let i = 0; i < 35; i++) r((i * 67 + 4) % W, (i * 31 + 4) % 70, 1, i % 6 === 0 ? 2 : 1, '#ddc7ae');
  r(192, 8, 9, 12, '#ffe6af');
  r(190, 11, 13, 6, '#ffe6af');
  r(197, 7, 7, 8, '#413c58');
  for (let i = 0; i < 14; i++) {
    const x = i * 18 - 5,
      y = 64 + ((i * 31) % 40);
    r(x, y, 17, H - y, '#4b445c');
    r(x + 3, y - 3, 10, 4, '#4b445c');
    for (let j = 0; j < 8; j++)
      r(x + 3 + (j % 2) * 7, y + 6 + Math.floor(j / 2) * 8, 3, 3, j % 3 ? '#655771' : '#ae8082');
  }
  // Tiled roof, water tank, antenna and warm brown masonry.
  r(24, 33, 179, 151, '#996353');
  r(27, 35, 173, 148, '#af7360');
  for (let row = 0; row < 25; row++)
    for (let j = 0; j < 11; j++) {
      const x = 29 + j * 16 + (row % 2) * 7;
      if (x < 192) r(x, 37 + row * 6, 5 + (j % 4), 1, '#a26a59');
    }
  r(38, 20, 21, 10, '#474050');
  r(36, 19, 25, 3, '#554956');
  r(39, 17, 18, 2, '#66525e');
  r(37, 29, 2, 3, ink);
  r(57, 29, 2, 3, ink);
  r(48, 22, 1, 6, '#886b70');
  r(158, 7, 1, 25, '#373448');
  r(151, 12, 14, 1, '#373448');
  r(148, 9, 13, 1, '#373448');
  r(179, 22, 7, 11, '#86584f');
  r(177, 21, 11, 3, '#b27965');
  r(20, 29, 187, 4, '#e2a77d');
  r(22, 33, 184, 3, '#674651');
  r(23, 36, 3, 147, '#c5886b');
  r(201, 36, 4, 147, '#654858');
  r(206, 35, 2, 145, '#725d67');
  r(205, 88, 4, 2, '#453f51');
  if (phase === 'intro' || phase === 'done') cat(g, 91, 19);
  round.rooms.forEach((room, i) => {
    const { x, y } = windowBox(i);
    r(x - 3, y - 2, WW + 6, WH + 5, '#83554e');
    r(x - 1, y - 1, WW + 2, WH + 2, '#553e47');
    const closed = !room.lit || phase === 'blink';
    if (closed) {
      r(x, y, WW, WH, '#48465a');
      for (let n = 1; n < WH; n += 4) {
        r(x + 1, y + n, WW - 2, 1, '#625669');
        r(x + 1, y + n + 1, WW - 2, 1, '#514c61');
      }
    } else {
      const [wall, shade] = colors[room.color];
      r(x, y, WW, WH, wall);
      r(x, y + 17, WW, 6, shade);
      for (let n = 4; n < WW; n += 9) r(x + n, y + 2, 1, 13, shade);
      g.save();
      g.translate(x + (room.flip ? WW : 0), y);
      if (room.flip) g.scale(-1, 1);
      r(0, 0, 7, WH, '#9d5055');
      r(2, 0, 2, 18, '#c67768');
      r(7, 0, 3, 8, '#b97063');
      // An unchanged piece of furniture anchors each comparison.
      if (room.decor === 0) {
        r(10, 16, 12, 6, wood);
        r(10, 13, 4, 6, wood);
        r(11, 21, 2, 3, ink);
        r(19, 21, 2, 3, ink);
      } else if (room.decor === 1) {
        r(12, 6, 10, 8, wood);
        r(14, 8, 6, 4, '#74919a');
      } else if (room.decor === 2) {
        r(13, 17, 8, 5, teal);
        r(15, 12, 4, 5, teal);
        r(16, 9, 2, 3, leafColor);
      } else {
        r(12, 18, 11, 4, wood);
        r(14, 14, 7, 4, '#e6c89e');
      }
      g.translate(30, 0);
      const changed = room.number === round.target && ['pick', 'reveal'].includes(phase);
      prop(g, room.object, changed);
      g.restore();
      r(x, y + 22, WW, 3, '#a47864');
      if (phase === 'reveal' && room.number === round.target) cat(g, x + (room.flip ? 44 : 11), y + 12);
    }
    r(x - 4, y + WH + 1, WW + 8, 2, '#e7ae85');
    r(x + WW - 13, y + WH + 3, 14, 6, '#704b48');
    digitLabel(g, room.number, x + WW - 12, y + WH + 3);
    if (phase === 'reveal' && (room.number === round.target || room.number === selected)) {
      g.strokeStyle = room.number === round.target ? '#ffeb9e' : '#f0a7aa';
      g.lineWidth = 2;
      g.strokeRect(x - 2, y - 2, WW + 4, WH + 4);
    }
  });
  r(17, 181, 194, 4, '#79575a');
  r(0, 185, W, 5, '#423d50');
}
const leafColor = '#44836e';
