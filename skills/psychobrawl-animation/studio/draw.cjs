const fs = require("fs"),
  { createCanvas, GlobalFonts } = require("@napi-rs/canvas");
const data = JSON.parse(fs.readFileSync("timeline.json", "utf8")),
  { rows, frames, dur } = data;
const scale = data.width / 540;
const out = createCanvas(data.width, (data.width * 16) / 9);
let g = out.getContext("2d");
// Fontconfig on Linux, with an optional directory of project TTFs on any OS.
const paths = require("node:path");
const custom = process.env.PSYCHOBRAWL_FONTS;
for (const [alias, file, pattern] of [
  ["Bold", "OpenSans-Bold.ttf", "Open Sans:style=Bold"],
  ["Cond", "OpenSans-CondBold.ttf", "Open Sans Condensed:style=Bold"],
  ["Story", "DejaVuSerif.ttf", "DejaVu Serif"],
]) {
  let font = custom && paths.join(custom, file);
  if (!font || !fs.existsSync(font)) {
    font = require("node:child_process")
      .spawnSync("fc-match", ["-f", "%{file}", pattern], { encoding: "utf8" })
      .stdout?.trim();
  }
  if (!font || !GlobalFonts.registerFromPath(font, alias))
    throw Error(
      "Install fontconfig and Open Sans/DejaVu or set PSYCHOBRAWL_FONTS for " +
        file,
    );
}
const { sin, cos, PI, hypot, atan2, sqrt, min, max, abs, floor } = Math,
  tau = 2 * PI;
const mix = (a, b, t) => a + (b - a) * t,
  cl = (x) => max(0, min(1, x)),
  smooth = (u) => cl(u) ** 2 * (3 - 2 * cl(u)),
  e = (t, a, b) => smooth((t - a) / (b - a)),
  pulse = (t, a, b, c) => e(t, a, b) * (1 - e(t, b, c)),
  v = (a, b, u) => a.map((x, i) => mix(x, b[i], u)),
  off = ([a, b], x, y) => [a + x, b + y],
  dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]),
  rand = (i) => {
    let u = sin(i * 63.27 + 52.361) * 3243.91;
    return u - floor(u);
  };
function begin() {
  g.beginPath();
}
function paint(c) {
  g.fillStyle = c;
  g.fill();
}
function stroke(c, w) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke();
}
function box(x, y, w, h, c, r = 0) {
  if (r) {
    begin();
    g.roundRect(x, y, w, h, r);
    paint(c);
  } else {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
}
function oval(x, y, w, h, c) {
  begin();
  g.ellipse(x, y, w, h, 0, 0, tau);
  paint(c);
}
function path(ps) {
  begin();
  g.moveTo(...ps[0]);
  for (let i = 1; i < ps.length; i++) g.lineTo(...ps[i]);
}
function line(ps, c, w = 1) {
  path(ps);
  stroke(c, w);
}
function poly(ps, c) {
  path(ps);
  g.closePath();
  paint(c);
}
function stops(a, C) {
  C.forEach((c, i) => a.addColorStop(i / (C.length - 1), c));
  return a;
}
const grad = (a, b, c, d, ...co) =>
  stops(g.createLinearGradient(a, b, c, d), co);
function glow(x, y, r, c) {
  const h = g.createRadialGradient(x, y, 0, x, y, r);
  h.addColorStop(0, c);
  h.addColorStop(1, c.slice(0, 7) + "00");
  box(x - r, y - r, r * 2, r * 2, h);
}
function txt(
  str,
  x,
  y,
  size,
  col = "#fff3df",
  font = "Cond",
  align = "center",
) {
  g.font = size + "px " + font;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = col;
  g.fillText(str, x, y);
}
function stamp(str, x, y, size, col) {
  g.save();
  g.translate(x, y);
  g.transform(1, 0, -0.09, 1, 0, 0);
  txt(str, 0, 0, size, col);
  g.restore();
}
function tube(a, b, r, c, edge = "#110c12", w = 2.3) {
  if (w) line([a, b], edge, 2 * r + 2 * w);
  line([a, b], c, 2 * r);
}
function band(a, b, u, col, rad, width = 4) {
  const k = width / dist(a, b) / 2;
  g.lineCap = "butt";
  line([v(a, b, u - k), v(a, b, u + k)], col, rad * 2);
  g.lineCap = "round";
}
let t = 0,
  q = 0,
  id = "",
  u = 0,
  stats = null,
  cam;
function camera(x, y, z, rot = 0, shake = 0, cy = 475) {
  cam = { x, y, z, rot };
  g.save();
  g.translate(270 + shake * sin(t * 228), cy + shake * cos(t * 192));
  g.rotate(rot);
  g.scale(z, z);
  g.translate(-x, -y);
}
const cut = () => g.restore();
function solve(a, b, A, B, pole) {
  const d = dist(a, b),
    theta = atan2(b[1] - a[1], b[0] - a[0]),
    D = max(abs(A - B) + 0.01, min(d, A + B - 0.02)),
    along = (A * A - B * B + D * D) / (2 * D),
    h = sqrt(max(0, A * A - along * along)) * pole,
    k = off(
      a,
      cos(theta) * along - sin(theta) * h,
      sin(theta) * along + cos(theta) * h,
    ),
    end = off(a, D * cos(theta), D * sin(theta));
  if (stats) {
    stats.bone = max(stats.bone, abs(dist(a, k) - A), abs(dist(k, end) - B));
    stats.clamp = max(stats.clamp, abs(d - D));
  }
  return [a, k, end];
}
function skin(a, b, r, p, far = false) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = hypot(dx, dy) || 1,
    k = dy < 0 ? -1 : 1,
    x = ((dy * r) / d) * k,
    y = ((-dx * r) / d) * k,
    m = v(a, b, 0.5);
  const col = grad(
    m[0] - x,
    m[1] - y,
    m[0] + x,
    m[1] + y,
    p[1],
    far ? p[1] : p[0],
    far ? p[1] : p[0],
    p[2],
  );
  tube(a, b, r, col);
}
const rowOf = (x) => rows.find((r) => r.id === x);
const knocks = Object.fromEntries(rows.map((row) => [row.id, row.taps]));
let active = [],
  scene,
  metrics = { maxGrip: 0, maxFoot: 0 },
  paper = "#f4ebe1";
const P = {
  ben: ["#bebed0", "#675569", "#ff836c"],
  june: ["#efcdb5", "#80545d", "#ffdc99"],
  man: ["#191925", "#080913", "#ec3950"],
};
const ring = (x, y, r, c, w = 1) => {
  begin();
  g.arc(x, y, r, 0, tau);
  stroke(c, w);
};
function spark(x, y, k, f = 1) {
  if (k < 0 || k > 0.48) return;
  g.save();
  g.globalAlpha *= 1 - e(k, 0.04, 0.46);
  for (let j = 0; j < 2; j++) {
    begin();
    g.arc(
      x,
      y,
      8 + k * 87 + j * 8,
      f === 1 ? -1 : PI - 1,
      f === 1 ? 1 : PI + 1,
    );
    stroke(j ? "#ffb965" : "#fff5cf", 2.2 - j * 0.94);
  }
  g.restore();
}
function lampflash(x, y, r, c) {
  glow(x, y, r, c);
  glow(x, y, r * 0.44, c);
}
function blot(x, y, w, h, seed = 7, co = null) {
  g.save();
  g.translate(x, y);
  begin();
  for (let j = 0; j < 96; j++) {
    const a = (tau * j) / 96,
      k =
        1 +
        0.069 * sin(5 * a + seed) +
        0.048 * cos(7 * a) +
        0.041 * sin(15 * a + seed) +
        0.018 * rand(j + seed);
    g[j ? "lineTo" : "moveTo"](w * k * cos(a), h * k * sin(a));
  }
  g.closePath();
  paint(co || grad(0, -h, 0, h, "#570415", "#a50920", "#d11829", "#650321"));
  stroke("#440417", 0.9);
  if (!co) {
    g.clip();
    for (let j = 0; j < 24; j++) {
      let dx = w * (rand(seed + j) * 2 - 1),
        dy = h * (rand(j + 632) * 2 - 1);
      oval(
        dx,
        dy,
        w * (0.02 + 0.12 * rand(j - 8)),
        h * 0.025,
        j % 3 ? "#ff4f498a" : "#41051f99",
      );
    }
    oval(-w * 0.41, -h * 0.3, 0.29 * w, 0.029 * h, "#ffb692a6");
  }
  g.restore();
}
function blood(x, y, r = 1, s = 1) {
  g.save();
  g.translate(x, y);
  g.scale(s * r, r);
  for (let j = 0; j < 56; j++) {
    let dx = rand(j + 62) * 309 - 157,
      dy = rand(j - 43) * 72 - 39,
      w = rand(j + 5) ** 3 * 5 + 0.8;
    oval(dx, dy, w, 0.54 * w, j % 3 ? "#a70417" : "#ff3740");
    if (w > 1.5) oval(dx - w * 0.34, dy - w * 0.23, w * 0.31, 0.46, "#ffb4a0");
  }
  blot(-26, -12, 109, 24, 9);
  blot(75, -3, 45, 12, 3);
  blot(48, 12, 54, 11, 4);
  for (let i = 0; i < 6; i++)
    line(
      [
        [30, 5 + i],
        [96 + 6 * i, 8 + i],
        [123 + 6 * i, 24 + i],
        [158 + 4 * i, 25 + 2 * i],
      ],
      i % 2 ? "#a80516" : "#730016",
      1.4,
    );
  line(
    [
      [53, 14],
      [118, 18],
      [128, 25],
    ],
    "#f9646088",
    1.5,
  );
  g.restore();
}
function drip(x, y, size, age = 1) {
  const l = size * age;
  line(
    [
      [x, y],
      [x + 1, y + l * 0.4],
      [x - 1, y + l * 0.6],
      [x, y + l],
    ],
    "#84051b",
    2.6,
  );
  line(
    [
      [x - 0.5, y],
      [x + 0.4, y + l * 0.37],
      [x - 0.9, y + l * 0.57],
    ],
    "#eb1629",
    1.28,
  );
  oval(x, y + l, 2.3, 3.4, "#b70620");
  oval(x - 0.8, y + l - 0.4, 0.65, 1.5, "#ffb295");
}
function print(x, y, sc = 1) {
  g.save();
  g.translate(x, y);
  g.scale(sc, sc);
  g.rotate(-0.31);
  blot(0, 0, 19, 22, 11, "#ac051fe3");
  blot(12, 12, 12, 9, 12, "#7d0418");
  for (let j = 0; j < 4; j++) {
    let a = -16 + j * 10,
      b = -49 - 11 * sin(j * 1.12);
    line(
      [
        [a, -10],
        [a + (j - 1.5) * 3, -28],
        [a + (j - 1.5) * 6, b],
      ],
      "#ad021ef4",
      6.1,
    );
    let X = a + (j - 1.5) * 6;
    oval(X, b, 3.48, 6, "#ba0a21");
    line(
      [
        [X - 1, b - 2],
        [X, b + 2],
      ],
      "#fe615a",
      0.8,
    );
    for (let i = 0; i < 5; i++)
      oval(
        a + rand(i - 36) * 8,
        -13 + rand(102 * j + i) * 38,
        0.5,
        0.95,
        "#ffd19080",
      );
  }
  line(
    [
      [-13, -1],
      [-26, -4],
      [-34, -18],
    ],
    "#a60520",
    8,
  );
  g.restore();
  for (let j = 0; j < 6; j++)
    drip(
      x + sc * (j * 6 - 15),
      y + sc * (9 + 14 * rand(j + 16)),
      sc * (j === 4 ? 64 : rand(j + 29) * 32 + 5),
      1,
    );
}
function wool(x, y, angle, bloody, len = 112, sz = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(sz, sz);
  for (let i = 0; i < 7; i++)
    line(
      [
        [-12 + i * 4, len - 4],
        [-13 + i * 4, len + 6 + rand(i) * 6],
      ],
      bloody ? "#9d0618" : "#d78822",
      2.5,
    );
  box(-14.5, -9, 29, len + 10, "#351422", 4);
  box(
    -13,
    -9,
    26,
    len + 8,
    grad(-13, 0, 13, 0, "#ae4718", "#ffb322", "#ffe081", "#e58821"),
    3,
  );
  for (let j = 1; j < len; j += 5) {
    line(
      [
        [-11, j],
        [-6, j + 2],
        [-2, j],
        [3, j + 2],
        [7, j],
        [12, j + 1],
      ],
      "#8b360e75",
      0.9,
    );
  }
  for (let m of [15, 20]) box(-13, m, 26, 2.4, "#ffeeaa");
  if (bloody) {
    g.save();
    begin();
    g.rect(-13, 0, 26, len);
    g.clip();
    blot(6, len - 14, 20, 33, 6);
    blot(-13, len * 0.59, 9, 19, 7);
    for (let j = 0; j < 30; j++)
      oval(
        rand(j + 4) * 24 - 12,
        len * 0.25 + rand(j) * len * 0.71,
        rand(j) * 1.8 + 0.26,
        rand(j + 9) * 3 + 0.4,
        j % 2 ? "#a90a19" : "#5e0819",
      );
    for (let i = 0; i < 5; i++)
      drip(-12 + 5 * i, len * 0.61 + rand(i) * 22, 21 + rand(i + 64) * 17);
    for (let k = 0; k < 6; k++)
      line(
        [
          [-11, len - 3 - k * 4],
          [10, len - 2 - k * 4],
        ],
        "#ea474642",
        0.86,
      );
    g.restore();
  }
  g.restore();
}
function face(pal, head, role, s) {
  const [x, y] = head;
  if (role === "june") {
    g.save();
    g.translate(x, y);
    g.scale(s, 1);
    g.rotate(0.035 * sin(t * 2));
    begin();
    g.moveTo(-20, -12);
    g.bezierCurveTo(-44, -20, -46, 28, -56, 61);
    g.quadraticCurveTo(-7, 63, -8, 10);
    paint("#391924");
    stroke("#120c19", 2);
    line(
      [
        [-29, 2],
        [-37, 24],
        [-46, 54],
      ],
      "#7c3031",
      2,
    );
    g.restore();
  }
  oval(x, y, 31, 31, "#100b16");
  oval(
    x,
    y,
    28.8,
    28.8,
    grad(x - 29, y - 12, x + 26, y + 16, pal[1], pal[0], pal[0], pal[2]),
  );
  begin();
  g.arc(x, y, 28, 2.87, 4.68);
  stroke(role === "man" ? "#446071" : "#a1e5f5", 1.6);
  if (role === "june") {
    g.save();
    g.translate(x, y);
    g.scale(s, 1);
    begin();
    g.moveTo(-26, 22);
    g.bezierCurveTo(-50, -23, -3, -44, 20, -22);
    g.lineTo(28, -8);
    g.quadraticCurveTo(0, -12, -15, -1);
    g.lineTo(-24, 24);
    paint("#381929");
    stroke("#190d1c", 2);
    g.restore();
  }
}
function limb(a, r, p, far) {
  skin(a[0], a[1], r, p, far);
  skin(a[1], a[2], r, p, far);
  oval(...a[1], r - 0.4, r - 0.4, p[far ? 1 : 0]);
}
function actor(x, s, role, params = {}) {
  const {
    lean = 0.08,
    feet = [
      [-21, -8],
      [21, -8],
    ],
    lower = 0,
    head = 0,
    size = 1,
    hand = null,
    far = null,
    y = 0,
    scarf = false,
    breath = 1,
    inspect = false,
  } = params;
  const p = params.pal || P[role];
  g.save();
  g.translate(x, y);
  g.scale(s * size, size);
  const b = sin(t * 3.9 + 0.7) * breath;
  let hy = -170 + lower;
  for (let [fx, fy] of feet)
    hy = max(hy, fy - sqrt(max(0, 165.7 ** 2 - fx ** 2)));
  const hip = [0, hy],
    a = lean + 0.009 * b,
    sh = off(hip, 109 * sin(a), -109 * cos(a) + 1.15 * b),
    hd = off(
      sh,
      (params.turn ?? 1) * (7 + 17 * sin(a + head)),
      -42 + 9 * sin(a + head),
    );
  const legs = feet.map((f) => solve(hip, f, 83, 83, -1));
  const arms = [
    far || off(sh, 35 + 4 * b, 121),
    hand || off(sh, 2 + 3 * b, 130),
  ].map((d, i) => solve(off(sh, i ? -4 : 3, 1), d, 68, 65, 1));
  if (stats) {
    for (let i = 0; i < 2; i++)
      metrics.maxFoot = max(metrics.maxFoot, dist(legs[i][2], feet[i]));
    if (inspect) metrics.maxGrip = max(metrics.maxGrip, dist(hand, arms[1][2]));
  }
  const arm = (i) => {
    const m = arms[i];
    limb(m, 7, p, !i);
    oval(...m[2], 9, 9, "#0c0712");
    oval(...m[2], 7.45, 7.45, p[i ? 0 : 1]);
    if (role === "ben" && i) {
      band(...m.slice(1), 0.71, "#161421", 8, 9);
      band(...m.slice(1), 0.71, "#62d7d5", 7.6, 3);
    }
  };
  arm(0);
  for (let i = 0; i < 2; i++) {
    const m = legs[i],
      ank = m[2];
    limb(m, 7, p, !i);
    tube(off(ank, -3, 0), off(ank, 17, 0), 6.5, p[i ? 0 : 1], "#100c1a", 1.6);
  }
  skin(sh, hd, 6, p);
  skin(hip, sh, 14, p);
  face(p, hd, role, 1);
  if (scarf) {
    wool(
      sh[0] - 9,
      sh[1] - 7,
      0.21 + 0.038 * b + (params.sway || 0),
      role === "man",
      108,
    );
    tube(off(sh, -16, -5), off(sh, 15, -4), 9, "#feaa24", "#531420");
    line([off(sh, -16, -8), off(sh, 12, -8)], "#ffd472", 2);
  }
  if (params.stain) {
    g.save();
    g.translate(...sh);
    g.rotate(a);
    let h = params.stain;
    glow(0, 26, 88 * h, "#ff02229c");
    blot(0, 25, 12 * h, 18 * h, 18);
    drip(1, 35, 51, h * h);
    drip(-6, 30, 34, h);
    for (let j = 0; j < 18; j++)
      oval(
        rand(j) * 24 - 12,
        22 + rand(j + 73) * 47,
        1.14 * h,
        2 * h,
        "#a00821",
      );
    g.restore();
  }
  arm(1);
  if (params.stain) {
    g.save();
    g.translate(...sh);
    g.rotate(a);
    let h = params.stain;
    let c = 2;
    blot(c, 24, 9 * h, 11 * h, 20);
    drip(c, 24, 33, h * h);
    drip(0, 28, 16, h);
    for (let i = 0; i < 4; i++)
      line(
        [
          [c, 25],
          [c + 3 + (i - 1) * 4 * h, 22 - h * 7],
          [c + (i - 1) * 4 * h, 22 - h * (13 + 4 * rand(i))],
        ],
        "#ab071b",
        2.8 * h,
      );
    g.restore();
  }
  if (role === "man" && scarf) {
    const a = arms[1][2];
    for (let j = 0; j < 8; j++) {
      oval(
        a[0] - 4 + rand(j + 33) * 10,
        a[1] - 12 + rand(j + 80) * 19,
        1 + rand(j) * 1.22,
        1 + rand(j + 4) * 1.7,
        "#d70e24",
      );
    }
    drip(a[0], a[1] + 2, 9, 0.8);
  }
  g.restore();
  return {
    far: off([x, y], arms[0][2][0] * s * size, arms[0][2][1] * size),
    neck: off([x, y], sh[0] * s * size, sh[1] * size),
    hd: off([x, y], hd[0] * s * size, hd[1] * size),
    wrist: off([x, y], arms[1][2][0] * s * size, arms[1][2][1] * size),
  };
}
function walk(r, from, to, a, b, n, s, back = false) {
  const phase = cl((r - a) / (b - a)) * n,
    k = min(n - 1, floor(phase)),
    f = phase - k,
    l = (to - from) / n,
    x = from + l * (k + 0.5 * f + 0.5 * smooth(f)),
    F = [-21, 21].map((x0) => x0 * s + from);
  const land = (i) =>
    i >= n - 2
      ? to + (i === n - 1 ? -1 : 1) * Math.sign(l) * 21
      : from + (i + 1.48) * l;
  for (let i = 0; i < k; i++) F[(i + (l * s > 0 ? 1 : 0)) % 2] = land(i);
  const idx = (k + (l * s > 0 ? 1 : 0)) % 2;
  F[idx] = mix(F[idx], land(k), smooth(f));
  const feet = F.map((a, i) => [
    (a - x) * s,
    -8 - (i === idx ? 22 * sin(PI * f) ** 2 : 0),
  ]);
  let swing = sin(PI * phase) * min(1, phase, n - phase);
  return {
    x,
    feet,
    lower: 6 * sin(PI * f) ** 2,
    lean: back ? -0.11 : 0.14,
    hand: [13 + 43 * swing, back ? -219 : -157],
    far: [22 - 36 * swing, -166],
  };
}

function rain(x, y, w, h) {
  g.save();
  begin();
  g.rect(x, y, w, h);
  g.clip();
  box(
    x,
    y,
    w,
    h,
    grad(0, y, 0, y + h, "#11233b", "#2f6378", "#538ea1", "#112639"),
  );
  for (let i = 0; i < 11; i++) {
    let xx = x + (w * i) / 10,
      yy = y + h * (0.43 + 0.31 * rand(i + 8));
    box(xx, yy, w * 0.14, h, "#19273b");
    for (let j = 0; j < 3; j++)
      if (rand(i * 5 + j) > 0.37)
        box(xx + 6, yy + 6 + 11 * j, 3, 5, i % 3 ? "#c8e0ca9a" : "#ebb670");
  }
  for (let i = 0; i < 87; i++) {
    const xx = x + rand(i + 43) * w,
      yy = y + ((rand(i) * h + t * (220 + rand(i + 4) * 290)) % h);
    line(
      [
        [xx, yy],
        [xx - 5, yy + 18],
      ],
      "#baf4ff61",
      0.95,
    );
  }
  for (let i = 0; i < 12; i++)
    oval(
      x + rand(i + 88) * w,
      y + ((rand(i + 81) * h + 17 * t) % h),
      1.1,
      3.4,
      "#cfedff72",
    );
  g.restore();
}
function windowPane(x, y, w, h) {
  box(x - 9, y - 9, w + 18, h + 20, "#0d101e", 3);
  rain(x, y, w, h);
  box(x + w * 0.5 - 3, y, 7, h, "#191c30");
  box(x, y + 0.49 * h, w, 8, "#19192a");
  box(x - 18, y + h + 4, w + 36, 10, "#56637b", 1);
  box(x - 19, y + h + 14, w + 38, 7, "#101522");
  glow(x + w / 2, y + h * 0.54, w * 0.95, "#66c1fa29");
}
function ground(top = -41, night = true) {
  box(
    -1200,
    top,
    2400,
    1200,
    grad(
      0,
      top,
      0,
      240,
      night ? "#211727" : "#523331",
      night ? "#533039" : "#724339",
      "#1e1523",
      "#0b0c17",
    ),
  );
  for (let i = -16; i <= 16; i++)
    line(
      [
        [i * 56, top],
        [i * 232, 550],
      ],
      "#120d1ab0",
      1.7,
    );
  for (let j = 0; j < 7; j++) {
    let y = top + 6 + 12 * j * j;
    line(
      [
        [-1000, y],
        [1000, y],
      ],
      "#0b0d194f",
      1,
    );
    line(
      [
        [-1000, y + 1.5],
        [1000, y + 1.5],
      ],
      "#ffaa8420",
      1.15,
    );
  }
  for (let i = 0; i < 55; i++) {
    let a = rand(771 + i) * 1000 - 500,
      y = top + 119 * rand(i);
    line(
      [
        [a, y],
        [a + rand(i + 27) * 27, y],
      ],
      "#fdd2a523",
      0.7,
    );
  }
}
function panel(x, y, w, h) {
  box(x, y, w, h, "#100b17", 2);
  box(x + 2, y + 2, w - 4, h - 4, "#66313e", 2);
  box(x + 3, y + 4, w - 6, h - 6, "#271628", 1);
  box(x + 6, y + 7, w - 12, h - 14, "#361b2a", 2);
}
function hall() {
  box(
    -1100,
    -1100,
    2200,
    2400,
    grad(-260, -370, 192, -367, "#101522", "#1b3243", "#36192b", "#711327"),
  );
  for (let j = -10; j < 11; j++) {
    const x = j * 41;
    line(
      [
        [x, -680],
        [x, -124],
      ],
      "#0e0f1c65",
      2,
    );
    for (let i = 0; i < 9; i++) {
      let y = -636 + 58 * i;
      line(
        [
          [x + 21, y - 17],
          [x + 29, y],
          [x + 21, y + 17],
          [x + 13, y],
          [x + 21, y - 17],
        ],
        "#e8957d1b",
        1.35,
      );
      oval(x + 21, y, 2, 4, "#fa9c7826");
    }
  }
  for (let i = -6; i < 6; i++) panel(i * 81, -150, 78, 105);
  box(-600, -156, 1200, 7, "#150d18");
  box(-600, -158, 1200, 3, "#99545c");
  box(-630, -60, 1300, 24, "#160d19");
  windowPane(-191, -456, 174, 264);
  box(48, -371, 86, 120, "#150d19");
  box(52, -367, 78, 112, "#95604a");
  box(55, -364, 72, 106, "#251727");
  oval(90, -317, 26, 35, "#473143");
  oval(89, -327, 14, 14, "#ca9e88");
  box(82, -312, 14, 25, "#bc8d84");
  box(75, -316, 29, 7, "#e2a44a", 3);
  line(
    [
      [110, -615],
      [110, -488],
    ],
    "#150d1b",
    4,
  );
  box(98, -505, 24, 34, "#311629");
  poly(
    [
      [84, -485],
      [136, -485],
      [164, -438],
      [57, -438],
    ],
    "#271221",
  );
  oval(110, -438, 54, 6, "#ff7953");
  lampflash(110, -435, 161, "#ff2c1885");
  ground();
  poly(
    [
      [-186, -40],
      [-20, -40],
      [369, 210],
      [99, 211],
    ],
    "#6ecef721",
  );
  line(
    [
      [-111, -40],
      [225, 210],
    ],
    "#16162c5e",
    6,
  );
  box(-650, -930, 444, 936, "#130f1f");
  box(-222, -620, 16, 626, "#385166");
  box(-210, -650, 4, 654, "#7791a0");
  box(184, -610, 310, 621, "#1a0c16");
  box(181, -585, 18, 584, "#96343a");
  box(178, -476, 7, 486, "#370f1e");
  box(175, -420, 4, 420, "#fb372d");
  box(164, -227, 15, 67, "#2c1520", 4);
  tube([172, -202], [149, -202], 5, "#a76043");
  oval(150, -202, 11, 11, "#311829");
  oval(150, -202, 9, 9, "#e7a965");
  lampflash(194, -256, 234, "#fa082874");
  glow(170, 3, 152, "#e42c2982");
}
function front(outside = false, occupied = true) {
  box(
    -1000,
    -900,
    2000,
    2200,
    grad(0, -660, 0, 220, "#100d19", "#521422", "#101421"),
  );
  for (let i = -8; i <= 8; i++) {
    const x = i * 68;
    line(
      [
        [x, -740],
        [x, -20],
      ],
      "#a337351f",
      4,
    );
    panel(x, -192, 66, 168);
  }
  ground(-23);
  box(-209, -584, 418, 585, "#1b0d1b");
  box(-203, -580, 406, 577, "#8b3438");
  box(-196, -573, 392, 574, "#180e1b");
  box(
    -188,
    -565,
    376,
    565,
    grad(-194, 0, 194, 0, "#2c1020", "#631725", "#3e1020"),
  );
  panel(-165, -178, 330, 149);
  panel(-162, -544, 324, 320);
  box(-144, -516, 288, 275, "#070c16");
  rain(-136, -508, 272, 259);
  if (occupied) {
    const lean = 10 * sin(t * 2.6);
    const x = -6 + lean,
      hy = -413 + 3 * sin(t * 4.4);
    g.save();
    begin();
    g.rect(-135, -508, 270, 259);
    g.clip();
    tube([x, hy + 56], [x + 7, -179], 24, "#15121f", "#0b101a");
    tube([x, hy], [x, hy + 68], 11, "#15121e");
    oval(
      x,
      hy,
      50,
      50,
      grad(x - 48, hy, x + 48, hy, "#08121e", "#0c121c", "#202234"),
    );
    begin();
    g.arc(x, hy, 50, 3.18, 5.21);
    stroke("#6192ab", 1.6);
    line(
      [
        [x + 6, hy + 63],
        [x + 77, -264],
        [x + 96, -184],
      ],
      "#12121e",
      24,
    );
    wool(x + 11, hy + 68, -0.16 + 0.045 * sin(t * 3), true, 69, 1.28);
    tube([x - 29, hy + 61], [x + 33, hy + 56], 12, "#efab23", "#9f311b");
    line(
      [
        [x - 31, hy + 56],
        [x + 31, hy + 51],
      ],
      "#ffe5a4",
      3,
    );
    const tap = max(0, ...active.map(attack));
    line(
      [
        [x - 14, hy + 64],
        [x - 112, -267],
        [x - 87, -362 + 57 * (1 - tap)],
      ],
      "#111526",
      22,
    );
    oval(x - 87, -362 + 57 * (1 - tap), 16 + 6 * tap, 18 + 5 * tap, "#131626");
    g.restore();
  } else {
    wool(6, -15, 1.48, true, 130, 0.88);
    blood(-80, 0, 0.42);
  }
  for (let i = 0; i < 60; i++) {
    let x = rand(i - 39) * 256 - 128,
      y = -499 + ((rand(i) * 211 + t * (4 + rand(i + 7) * 33)) % 224);
    line(
      [
        [x, y],
        [x - 2, y + 7 + rand(i) * 11],
      ],
      "#dadfed55",
      0.75,
    );
    oval(x - 2, y + 9, 1.1, 2, "#f1ebe067");
  }
  box(-136, -509, 272, 259, "#3280a123");
  poly(
    [
      [-123, -506],
      [-48, -506],
      [-115, -252],
      [-135, -252],
      [-135, -346],
    ],
    "#b9ddff0d",
  );
  for (let i of [-62, 62]) {
    box(i - 3, -514, 6, 274, "#1a0c1b");
    box(i + 2, -514, 1, 274, "#854048");
  }
  for (let y of [-470, -287]) box(-142, y, 284, 6, "#20111d");
  box(-165, -211, 330, 12, "#251220");
  box(134, -218, 28, 78, "#331422", 4);
  oval(148, -192, 16, 16, "#160d17");
  oval(
    148,
    -194,
    13,
    13,
    grad(137, -205, 151, -181, "#e4b27b", "#ab6351", "#4f2a2a"),
  );
  panel(-74, -157, 148, 45);
  box(-62, -143, 124, 16, "#130b14", 2);
  box(-64, -146, 128, 8, "#a97251", 2);
  glow(-148, -260, 178, "#e0112250");
  glow(160, -463, 211, "#e3263021");
  if (id === "knock" || id === "fast") {
    for (let a of active) {
      spark(-84, -358, q - a, -1);
      spark(-84, -358, q - a, 1);
    }
  }
}
function twinRoom(warm = false) {
  box(
    -1300,
    -1070,
    2600,
    2100,
    grad(
      -470,
      0,
      470,
      0,
      ...(warm
        ? ["#2a2838", "#ad523a", "#63364b", "#29354b"]
        : ["#100f20", "#5f1526", "#3e2134", "#13293d"]),
    ),
  );
  for (let i = -16; i < 17; i++) {
    const x = i * 48;
    line(
      [
        [x, -616],
        [x, -35],
      ],
      "#0709134d",
      1,
    );
    box(x + 2, -602, 1.5, 555, "#db8c8b10");
  }
  ground(-30, !warm);
  for (let s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    box(2, -65, 610, 30, "#1a1624");
    box(2, -64, 610, 4, "#a56759");
    windowPane(212, -462, 174, 237);
    for (let j = 0; j < 2; j++) {
      let x = 201 + 169 * j;
      poly(
        [
          [x - 3, -470],
          [x + 26, -470],
          [x + 17, -341],
          [x + 32, -206],
          [x - 4, -206],
        ],
        warm ? "#843443" : "#550f21",
      );
      line(
        [
          [x + 5, -458],
          [x + 6, -224],
        ],
        warm ? "#aa5b48" : "#852437",
        4,
      );
    }
    box(47, -389, 102, 15, "#171520");
    for (let i = 0; i < 6; i++)
      box(
        56 + i * 13,
        -389 - 26 - 5 * (i % 3),
        10,
        26 + 5 * (i % 3),
        ["#824b48", "#ddb270", "#445d74", "#ac3531"][i % 4],
      );
    if (warm) {
      for (let i = 0; i < 16; i++) {
        const x = rand(i + 5) * 166 + 23,
          y = -164 - rand(i) * 187;
        line(
          [
            [x - 3, y],
            [x + 3, y],
          ],
          "#ffc66f",
          1,
        );
        line(
          [
            [x, y - 4],
            [x, y + 4],
          ],
          "#ffc66f",
          1,
        );
      }
      line(
        [
          [15, -525],
          [112, -477],
          [229, -483],
          [395, -530],
        ],
        "#1b1424",
        2,
      );
      for (let j = 0; j < 10; j++) {
        let x = 20 + 36 * j,
          y = -521 + min(j, 3) * 15 - max(0, j - 6) * 12;
        oval(x, y, 4, 6, "#ffe9ac");
        glow(x, y, 23, "#ffab4171");
      }
    }
    if (
      s > 0 ||
      warm ||
      (data.episode === 1 &&
        ![
          "cold",
          "room",
          "empty",
          "wall",
          "response",
          "name",
          "warning",
          "reveal",
        ].includes(id))
    ) {
      box(205, -97, 348, 80, "#1c1422", 7);
      box(208, -118, 370, 50, "#87747b", 12);
      box(207, -109, 225, 87, s < 0 ? "#872f38" : "#254463", 8);
      for (let j = 0; j < 5; j++) box(235 + j * 31, -108, 5, 87, "#ecba9829");
      box(164, -120, 11, 91, "#1d1721");
      box(132, -127, 71, 10, "#211627");
      box(165, -188, 6, 60, "#24212d");
      poly(
        [
          [149, -203],
          [184, -203],
          [195, -167],
          [137, -167],
        ],
        warm ? "#f6ad63" : "#7a3042",
      );
      if (warm) glow(166, -164, 112, "#ffb6398c");
    }
    g.restore();
  }
  box(-10, -910, 20, 930, "#0a0913");
  box(-14, -784, 4, 795, "#ab5451");
  box(10, -780, 4, 791, "#875567");
  if (!warm) glow(-176, -180, 247, "#f41b2d42");
}
function juneFloor() {
  blood(-170, 10, 1.19);
  print(-56, -113, 0.97);
  const p = P.june;
  aDead(
    [
      [-168, -19],
      [-241, -58],
      [-309, -15],
    ],
    p,
    true,
  );
  aDead(
    [
      [-168, -19],
      [-251, -10],
      [-332, -11],
    ],
    p,
  );
  tube([-332, -11], [-337, -27], 7, p[0]);
  skin([-168, -19], [-75, -32], 14, p);
  skin([-75, -32], [-47, -31], 6, p);
  face(p, [-45, -35], "june", -1);
  wool(-86, -25, 1.12, true, 113, 0.83);
  aDead(
    [
      [-107, -22],
      [-141, -6],
      [-191, 7],
    ],
    p,
  );
  oval(-191, 7, 8, 8, "#a91a2a");
  blot(-99, -24, 15, 8, 7, "#850817");
  for (let j = 0; j < 11; j++)
    oval(
      -135 - 40 * rand(j + 52),
      -6 + rand(j) * 11,
      rand(j + 80) * 2 + 0.4,
      1.32,
      "#b1061b",
    );
}
function aDead(a, p, far = false) {
  limb(a, 7, p, far);
}

function attack(a) {
  return e(q, a - 0.151, a - 0.005) * (1 - e(q, a + 0.052, a + 0.169));
}
function layout(c) {
  const [a, b, tx, ch] = c;
  let words = tx.split(" "),
    lines = [tx],
    size = 26;
  g.font = size + "px Bold";
  if (g.measureText(tx).width > 399) {
    let best = 1e5;
    for (let i = 1; i < words.length; i++) {
      const part = [words.slice(0, i).join(" "), words.slice(i).join(" ")],
        m = max(...part.map((l) => g.measureText(l).width));
      if (m < best) {
        best = m;
        lines = part;
      }
    }
  }
  const width = max(...lines.map((l) => g.measureText(l).width));
  if (width > 452)
    throw Error("Split the caption with | before rendering: " + tx);
  return { size, width, lines };
}
const capCache = new Map();
function caption(c) {
  if (!c) return;
  if (!capCache.has(c)) {
    const ctx = g,
      layer = createCanvas(1000, 214);
    g = layer.getContext("2d");
    g.scale(2, 2);
    const { lines, width, size } = layout(c);
    g.lineJoin = "round";
    g.lineCap = "round";
    const h = lines.length * 32 + 16;
    box(250 - width / 2 - 14, 53 - h / 2, width + 28, h, "#07081437", 12);
    lines.forEach((s, i) => {
      let y = 52 + (i - (lines.length - 1) * 0.5) * 32;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = size + "px Bold";
      g.shadowColor = "#02020b";
      g.shadowBlur = 13;
      g.shadowOffsetY = 5;
      g.lineWidth = 3.2;
      g.strokeStyle = "#09081591";
      g.strokeText(s, 250, y);
      g.shadowBlur = 6;
      g.shadowOffsetY = 3;
      g.fillStyle = c[3] === "j" || c[3] === "g" ? "#ffe5a6" : "#fff6ec";
      g.fillText(s, 250, y);
      const m =
        data.episode === 0
          ? scene.highlight && s.includes(scene.highlight)
            ? Object.assign([scene.highlight], {
                index: s.indexOf(scene.highlight),
              })
            : null
          : s.match(
              /(blood\.|yellow wool|listening|answered|anymore|murder|murdered|behind me\.|June\.|killed her\.|three times,|calling\.|closer\.|handprint|third knock|scarf|He didn’t\.|my door\?|Eleven minutes\.|twice\.|my chest\.|There you are\.)/i,
            );
      if (m) {
        g.shadowColor = "transparent";
        g.fillStyle =
          /killed|didn’t|murder|my chest|Eleven|There you|handprint|closer/i.test(
            m[0],
          )
            ? "#ff746e"
            : "#ffca68";
        g.textAlign = "left";
        g.fillText(
          m[0],
          250 -
            g.measureText(s).width / 2 +
            g.measureText(s.slice(0, m.index)).width,
          y,
        );
      }
    });
    g = ctx;
    capCache.set(c, layer);
  }
  g.save();
  g.globalAlpha = 1 - e(t, c[1] - 0.058, c[1]);
  g.drawImage(
    capCache.get(c),
    13,
    724 + 5 * (1 - e(t, c[0], c[0] + 0.12)),
    500,
    107,
  );
  g.restore();
}

// The Third Knock, part 1. These cuts use the locked episode timeline.
function part1() {
  function knockPose(i, size = 1) {
    const left = i === 0,
      role = left ? "june" : "ben",
      s = left ? 1 : -1;
    const r =
      id === "adult"
        ? q + 3.8
        : id === "ask"
          ? q + 1.6
          : id === "reply"
            ? q + 1.1
            : q;
    const hits =
      id === "adult"
        ? left
          ? active.slice(0, 2)
          : active.slice(2)
        : (left ? ["ask", "mistake"] : ["reply", "mine", "response"]).includes(
              id,
            )
          ? active
          : [];
    let k = max(0, ...hits.map(attack)),
      ear = left ? 0 : e(r, 0.2, 1.04) * 0.13;
    const home = 14 + size * (88 + 8),
      w = 88;
    const y = -241 - 8 * sin(r * 4) * (0.98 - k);
    const reach = hits.length
      ? e(q, -0.28, 0.1) * (1 - e(q, hits.at(-1) + 0.22, hits.at(-1) + 0.86))
      : 0;
    const hand = v([36, -170], [w - (1 - k) * 31, y], reach);
    if (id === "kids") {
      hand[1] -= 31 * e(q, 2.1, 3.38);
      hand[0] += 20 * e(q, 2.1, 3.38);
    }
    let opts = {
      lean: 0.05 + ear + 0.074 * k,
      head: 0.06 + 0.12 * sin(r * 2),
      hand,
      far: [42, -166],
      size,
      scarf: left,
      inspect: !!k,
    };
    actor(-s * home, s, role, opts);
    for (let h of hits) spark(-s * 14, y * size, q - h, -s);
  }
  function twin() {
    let warm = ["kids", "ask", "reply"].includes(id),
      sz = warm ? 0.69 : 1;
    let side =
      id === "ask" || id === "mistake"
        ? -1
        : id === "reply" || id === "mine"
          ? 1
          : 0;
    let zoom = side
      ? warm
        ? 2.32
        : 1.77
      : warm
        ? 1.05 + 0.37 * e(q, 0, 3.68)
        : 1.18 + 0.17 * u;
    if (id === "adult") zoom = 1.4 - 0.21 * e(q, 0, 0.45) + 0.124 * u;
    camera(
      side * (warm ? 74 : 98),
      side ? -218 * sz : -161 * sz - 16,
      zoom + 0.1 * u,
      0,
      max(0, ...active.map((a) => 2 * attack(a))),
    );
    twinRoom(warm);
    knockPose(0, sz);
    knockPose(1, sz);
    cut();
  }
  function hallBen(r, stage) {
    let x = 66,
      d = 0,
      feet,
      lean = 0.12,
      hand = [5, -154],
      far = [33, -165],
      inspect = false;
    if (stage === "hand" || stage === "count" || stage === "back") {
      let w = walk(r, -122, 66, 0.05, 1.927, 4, 1);
      let z = e(r, 1.63, 2.68),
        pull = e(r, 3.77, 4.56);
      x = w.x;
      feet = w.feet;
      d = w.lower;
      lean = mix(0.09, 0.167, z) - 0.29 * pull;
      hand = v(v(w.hand, [66, -202], z), [22, -227], pull);
      far = v(w.far, [23, -166], z);
      inspect = z === 1 && !pull;
      if (stage === "back") {
        let mv = walk(q, 66, -110, 0.13, 2.9, 5, 1, true);
        x = mv.x;
        feet = mv.feet;
        d = mv.lower;
        lean = -0.115 + 0.07 * e(q, 2.47, 3.14);
        hand = v([22, -227], [17, -183], e(q, 0, 2.8));
        far = v([23, -166], mv.far, e(q, 0, 0.5));
      }
    }
    return actor(x, 1, "ben", {
      lean,
      lower: d,
      hand,
      far,
      feet,
      inspect,
      head: 0.12 * sin(3 * t),
    });
  }
  function silhouette() {
    camera(-302, -278, 1.51 + 0.4 * u, -0.038);
    twinRoom(false);
    let p = actor(-358 + 19 * e(q, 0.7, 2.24), 1, "man", {
      lean: 0.2 + 0.18 * e(q, 0.35, 1.85),
      hand: [74, -269],
      far: [38, -155],
    });
    box(
      -682,
      -600,
      362,
      640,
      grad(-620, 0, -320, 0, "#0a0d15", "#0f0e1a", "#2c1322"),
    );
    box(-337, -626, 17, 626, "#57192b");
    box(-321, -620, 3, 622, "#ca2037");
    box(-320, -599, 501, 655, "#10051333");
    glow(-283, -352, 100, "#ff252521");
    cut();
  }
  function finalRoom() {
    const back = id === "wall" || id === "empty",
      k = id === "response" ? max(0, ...active.map(attack)) : 0;
    const age = t - rowOf("wall").start,
      h = e(age, 0.45, 3.92),
      x = 110,
      zoom = id === "wall" ? 1.24 : 1.5;
    let aim = id === "empty" ? -210 * e(q, 0.12, 1.7) : back ? 25 : 78;
    let z = back
      ? zoom + 0.1 * u
      : id === "response"
        ? 1.83 + 0.41 * u
        : id === "name"
          ? 2.71 + 0.18 * u
          : 3.04 + 0.32 * u;
    if (id === "reveal") {
      z = 3.35 - 2.26 * e(q, 0.14, 0.98);
      aim = 76 + 114 * e(q, 0.14, 0.98);
    }
    const fear = e(
      t,
      rowOf("warning").start + 1.5,
      rowOf("reveal").start + 0.61,
    );
    camera(
      aim,
      back
        ? id === "empty"
          ? -190 + 64 * e(q, 0.12, 1.7)
          : -190
        : -255 +
            49 *
              e(t, rowOf("reveal").start + 0.25, rowOf("reveal").start + 0.9),
      z,
      0.017 * sin(0.9 * t) + 0.075 * fear,
      2.2 * k,
    );
    twinRoom(false);
    if (id === "reveal" && q > 0.38) {
      const mx = 325;
      box(267, -486, 243, 464, "#110916");
      box(
        278,
        -477,
        211,
        450,
        grad(0, -472, 0, -31, "#460b20", "#db1c32", "#42091b"),
      );
      glow(353, -244, 188, "#ff290e83");
      actor(mx, -1, "man", {
        size: 1.21,
        lean: 0.16 + 0.18 * e(q, 0.54, 1.97),
        hand: [19, -147],
        scarf: true,
        feet: [
          [-25, -8],
          [36, -8],
        ],
      });
    }
    if (back) {
      blood(-163, 2, 0.79);
      print(-56, -113, 0.97);
      if (id === "wall") {
        for (let a of active) spark(17, -247, q - a, 1);
      }
    }
    let rise = e(
      t,
      rowOf("response").start + 0.64,
      rowOf("response").start + 2.42,
    );
    let hand = v([30, -165], [88 - (1 - k) * 29, -244], rise);
    if (id === "response") for (let a of active) spark(14, -244, q - a, 1);
    const l = back ? -0.13 + 0.35 * h : 0.36 + 0.05 * sin(t * 3) - 0.48 * fear;
    let P = actor(x, -1, "ben", {
      lean: l,
      head: 0.49 - 0.91 * fear,
      hand,
      far: [36, -169],
      inspect: k > 0.5,
      breath: 1.8,
    });
    cut();
  }
  function percuss() {
    for (let i = 0; i < active.length; i++) {
      const k = q - active[i];
      if (k < 0 || k > 1.34) continue;
      const x = 212 + i * 58;
      g.save();
      g.globalAlpha = 1 - e(k, 0.83, 1.34);
      g.translate(x, 676);
      g.rotate(0.12);
      box(-4, -18, 8, 36, i === 2 ? "#ff3946" : "#ffe9c8", 2);
      g.restore();
    }
  }
  function scarfInsert() {
    camera(4, -306, 2.76 + 0.72 * u, -0.15 + 0.09 * u);
    front(false, true);
    cut();
  }
  function sceneAt() {
    switch (id) {
      case "cold": {
        camera(
          -151 - 15 * u,
          -60 + 15 * u,
          1.73 + 0.65 * u,
          -0.072 + 0.055 * u,
        );
        twinRoom(false);
        juneFloor();
        cut();
        break;
      }
      case "door":
      case "knock":
      case "fast": {
        const x = id === "door",
          z = x
            ? 1.03 + 0.43 * u
            : id === "fast"
              ? 1.97 + 0.12 * u
              : 1.23 + 0.34 * u;
        const impulse = max(
          0,
          ...active.map((a) => pulse(q, a - 0.013, a + 0.027, a + 0.176)),
        );
        camera(
          0,
          -308 - (id === "fast" ? 56 : 0),
          z + 0.024 * impulse,
          0.023 * sin(t * 0.9),
          impulse * 4.8,
        );
        front();
        cut();
        if (!x) percuss();
        break;
      }
      case "wool": {
        const zoom = e(q, 0.2, 2.5);
        camera(
          11 + 14 * zoom,
          -332 + 54 * zoom,
          2.6 + 1.86 * zoom,
          -0.14 + 0.19 * zoom,
        );
        front(false, true);
        const point = [
          5 + 10 * sin(t * 2.6) + 89 * sin(0.16 - 0.045 * sin(t * 3)),
          -413 + 3 * sin(t * 4.4) + 68 + 89 * cos(0.16 - 0.045 * sin(t * 3)),
        ];
        const yy = point[1] + 4 + 122 * max(0, q - 1.98) ** 2;
        if (yy < -252) {
          oval(point[0], yy, 1.8, 2 + 1.9 * e(q, 0.3, 1.98), "#be0418");
          oval(point[0] - 0.4, yy - 0.46, 0.59, 1.06, "#ff9980");
        }
        cut();
        break;
      }
      case "room": {
        camera(
          -96 + 40 * e(q, 0, 3.25),
          -55 - 58 * e(q, 0, 3.25),
          2.48 - 0.47 * u,
          0.072 - 0.114 * u,
        );
        twinRoom(false);
        juneFloor();
        cut();
        break;
      }
      case "hand":
      case "count":
      case "back": {
        const r = id === "hand" ? q : id === "count" ? 3.25 + q : 5.3 + q;
        if (id === "hand" && r > 1.95)
          camera(116, -222, 2.66 + 0.43 * u, -0.034);
        else if (id === "count") camera(57, -250, 2.08 + 0.42 * u, 0.066 * u);
        else if (id === "back")
          camera(48 - 101 * u, -186, 1.23 - 0.105 * u, -0.028 * u);
        else camera(-42 + 70 * u, -193, 1.15 + 0.1 * u, -0.02);
        hall();
        hallBen(r, id);
        cut();
        break;
      }
      case "ask":
      case "reply":
      case "kids":
      case "adult":
      case "mistake":
      case "mine":
        twin();
        break;
      case "listener":
        silhouette();
        break;
      default:
        finalRoom();
    }
  }

  function title(y, z = 1) {
    g.save();
    g.translate(270, y);
    g.scale(z, z);
    txt("P S Y C H O B R A W L", 0, -69, 11, "#f2cba5", "Bold");
    txt("THE THIRD", 0, -29, 41, "#f8e6d2", "Story");
    txt("K N O C K", 0, 24, 56, "#ffb63d", "Cond");
    g.restore();
  }
  function mark(str, x, y) {
    g.save();
    g.shadowColor = "#0c0712";
    g.shadowBlur = 16;
    g.shadowOffsetY = 4;
    txt(str, x, y, 17, "#fff2da", "Bold");
    g.restore();
  }
  function grade() {
    const v = g.createRadialGradient(266, 439, 131, 270, 473, 574);
    stops(v, ["#04051200", "#09051616", "#040410d7"]);
    box(0, 0, 540, 960, v);
    const h = grad(0, 656, 0, 938, "#08061600", "#07061231", "#06041277");
    box(0, 656, 540, 304, h);
    for (let i = 0; i < 36; i++) {
      let x = rand(i + 151) * 560 + 7 * cos(t * 0.6 + i),
        y =
          ((rand(i) * 1050 - t * (4 + rand(i + 354) * 11) + 2080) % 1040) - 40;
      oval(
        x,
        y,
        0.65 + rand(i),
        0.62 + rand(i),
        i % 2 ? "#ffb3535a" : "#dae8ff55",
      );
    }
    if (id === "cold") {
      g.save();
      g.globalAlpha = 1 - e(q, 2.21, 2.82);
      title(194, 0.91);
      g.restore();
    }
    if (id === "kids") {
      mark("W H E N   W E   W E R E   K I D S", 269, 197);
    }
    if (id === "adult") {
      box(96, 126, 348, 41, "#09091acb", 6);
      mark("T H E   N I G H T   S H E   D I E D", 269, 146);
    }
    if (id === "mistake" && q > 1.66) {
      stamp(q > 2.02 ? "I     I" : "I", 265, 134, 37, "#ffcf81");
    }
    if (id === "mine" && q > 2.06) {
      stamp("I     I     I", 265, 133, 37, "#ffcf81");
    }
    const cap = data.caps.find((c) => t >= c[0] && t < c[1]);
    caption(cap);
    for (let x of [2.85, 9.15, 21.05, 29.45, 36.65, 46.1, 59.48]) {
      let w = 1 - e(abs(t - x), 0, 0.118);
      if (w) {
        g.save();
        g.globalAlpha = w * 0.87;
        box(0, 0, 540, 960, x === 21.05 ? "#ffd295" : "#070410");
        g.restore();
      }
    }
    if (id === "reveal") {
      const a = pulse(q, 0.6, 0.67, 0.84);
      if (a) {
        g.save();
        g.globalAlpha = a * 0.4;
        box(0, 0, 540, 960, "#ffd8d4");
        g.restore();
      }
      if (q > 1.97) {
        box(0, 0, 540, 960, "#080611");
        g.save();
        g.globalAlpha = 1 - e(q, 2.86, 3.3);
        title(467, 1 + 0.04 * u);
        g.restore();
      }
    }
  }

  function cover() {
    id = "door";
    t = 3.55;
    q = 0.7;
    u = 0.2;
    active = [];
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.lineJoin = "round";
    g.lineCap = "round";
    g.globalAlpha = 1;
    camera(0, -301, 1.79, 0, 0, 624);
    front();
    cut();
    box(
      0,
      0,
      540,
      960,
      grad(
        0,
        0,
        0,
        946,
        "#080611",
        "#080612f7",
        "#08061100",
        "#09061422",
        "#060411eb",
      ),
    );
    title(260, 1.17);
  }

  return { sceneAt, grade, cover };
}

// The Third Knock, part 2. These cuts use the locked episode timeline.
function part2() {
  const start = (id) => rowOf(id).start,
    age = (s) => t - start(s),
    step = (s, a, b) => e(age(s), a, b);
  const red = "#bf0a23";
  function ink(x, y, r, alpha = 1) {
    g.save();
    g.globalAlpha *= alpha;
    glow(x, y, 2 * r, "#ec04248f");
    for (let i = 0; i < 34; i++) {
      let dx = rand(i + 4) - 0.5,
        dy = rand(i + 111) - 0.5;
      oval(
        x + r * dx * 2.6,
        y + r * dy * 3.1,
        0.3 + rand(i) * 1.9,
        rand(i + 5) * 2 + 1,
        "#b00824",
      );
    }
    print(x, y, r / 48);
    g.restore();
  }
  function redDoor() {
    box(267, -486, 243, 464, "#110916");
    box(
      278,
      -477,
      211,
      450,
      grad(0, -472, 0, -31, "#460b20", "#db1c32", "#42091b"),
    );
    glow(353, -244, 188, "#ff290e83");
    for (let i = 0; i < 7; i++) box(292 + 27 * i, -467, 1, 421, "#2a112836");
    poly(
      [
        [280, -23],
        [488, -23],
        [260, 160],
        [-30, 160],
      ],
      "#f2223319",
    );
  }
  function callDevice(x, y, s, a, mode, held = true) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(s, s);
    if (mode) glow(0, 0, 234, "#58e4ee42");
    box(-78, -51, 8, 38, "#635267", 4);
    box(69, -73, 8, 41, "#8d7a7f", 3);
    box(-75, -146, 150, 292, "#070815", 22);
    box(
      -73,
      -144,
      146,
      288,
      grad(-70, -120, 59, 140, "#d3d0c7", "#52364a", "#0e101c", "#e75b49"),
      21,
    );
    box(-71, -142, 142, 284, "#030617", 19);
    box(
      -66,
      -137,
      132,
      274,
      mode
        ? grad(-35, -121, 6, 131, "#142641", "#225169", "#142d4a", "#090e21")
        : "#0e0b19",
      16,
    );
    if (mode) {
      for (let j = 0; j < 4; j++) box(-54 + j * 3, -123 - j, 2, 2 + j, paper);
      box(35, -128, 15, 7, "#c6f5eb", 2);
      box(37, -127, 12, 5, "#11475c", 1);
      box(38, -126, 8, 3, "#c2ecf5");
      box(-15, -132, 30, 7, "#040517", 5);
      const k = 0.5 + 0.5 * sin(t * 9);
      txt(
        mode === 1 ? "INCOMING CALL" : "SPEAKER",
        0,
        -100,
        9,
        "#c1e9ff",
        "Bold",
      );
      for (let i = 0; i < 2; i++) {
        let w = (t * 1.37 + 0.5 * i) % 1;
        g.save();
        g.globalAlpha = 1 - w;
        ring(0, -52, 29 + 15 * w, "#80dfddaa", 1);
        g.restore();
      }
      oval(
        0,
        -52,
        29,
        29,
        grad(-12, -62, 16, -37, "#eca361", "#a44939", "#5c2736"),
      );
      g.save();
      begin();
      g.arc(0, -52, 29, 0, tau);
      g.clip();
      g.translate(1, -56);
      g.scale(0.49, 0.49);
      face(P.june, [0, 0], "june", 1);
      tube([0, 28], [0, 89], 11, "#eac6a2");
      tube([-17, 27], [14, 27], 8, "#ffbf24");
      wool(10, 34, -0.14, false, 50, 0.57);
      g.restore();
      ring(0, -52, 29, "#ffe7a6", 1.2);
      txt("June", 0, -3, 25, "#fff7e8", "Bold");
      if (mode === 1) {
        txt("47 missed calls", 0, 22, 11, "#ffbeb3", "Bold");
        for (let i of [-1, 1]) {
          let a = 32 * i;
          oval(a, 84, 18, 18, i === 1 ? "#42c8aa" : "#ed4056");
          receiver(a, 84, i > 0);
        }
      } else if (mode === 2) {
        const sec = floor(max(0, age("pick") - 1.19));
        txt("00:" + ("0" + sec).slice(-2), 0, 20, 12, "#baf1fa", "Bold");
        for (let i = -10; i <= 10; i++) {
          let h =
            1 +
            (1 + sin(t * 26 + i * 3.3)) *
              (0.8 + rand(i + 21) * 6) *
              (id === "close" ||
              id === "name" ||
              id === "question" ||
              id === "time"
                ? 1
                : 0.13);
          box(4 * i - 1, 48 - h, 2, 2 * h, "#ffe6a2", 1);
        }
        oval(0, 94, 17, 17, "#ea4654");
        receiver(0, 94, false);
      }
    }
    g.save();
    begin();
    g.rect(-66, -136, 132, 272);
    g.clip();
    poly(
      [
        [-80, -82],
        [-76, -6],
        [79, -94],
        [68, -160],
      ],
      "#e7fcff0a",
    );
    for (let j = 0; j < 15; j++) {
      let lx = -56 + rand(j) * 32,
        ly = 34 + 52 * rand(j + 53);
      oval(lx, ly, rand(j + 21) * 3 + 0.3, rand(j) * 3 + 0.2, "#a10820cb");
    }
    if (age("grab") > 0.84) {
      for (let j = 0; j < 8; j++) {
        let a = j * 0.85;
        line(
          [
            [28, 53],
            [28 + 32 * cos(a), 53 + 28 * sin(a)],
            [33 + 61 * cos(a), 49 + 59 * sin(a)],
            [28 + 139 * cos(a + 0.19), 53 + 133 * sin(a + 0.19)],
          ],
          "#d6fbffcf",
          0.8,
        );
      }
    }
    g.restore();
    if (held) {
      for (let i = 0; i < 3; i++)
        tube([77, 16 + 23 * i], [63, 18 + 23 * i], 9, P.man[0]);
      tube(
        [-87, 102],
        [-50, 57],
        15,
        grad(-83, 0, -36, 0, "#0d0e1c", "#1a1e32", "#b83146"),
      );
      drip(-56, 51, 10);
    }
    g.restore();
  }
  function receiver(x, y, up) {
    g.save();
    g.translate(x, y);
    g.rotate(up ? -0.79 : 0);
    begin();
    g.moveTo(-9, 1);
    g.quadraticCurveTo(0, -5, 9, 1);
    stroke("#feffff", 3);
    for (let k of [-1, 1]) oval(k * 8, 1, 3, 2.7, "#ffffff");
    g.restore();
  }
  function floorProp() {
    g.save();
    g.translate(97, 4);
    g.transform(1, 0.09, 0.4, 0.22, 0, 0);
    callDevice(0, 0, 0.191, -1.24, 2, false);
    g.restore();
  }
  function cross() {
    const turn = e(t, 1.22, 2.06),
      f = turn < 0.5 ? -1 : 1,
      a = abs(2 * turn - 1),
      flinch = pulse(t, 1.49, 2.12, 3.42);
    let gy = e(t, 5.33, 7.99),
      bk = pulse(t, 6.62, 6.88, 8.6);
    const hx = mix(-59, 38, turn) + sin(t * 5) * 2;
    actor(110, f, "ben", {
      lean: f * mix(0.118, 0.085, turn) - 0.18 * flinch - 0.215 * bk,
      head: 0.32 * gy - 0.6 * (1 - turn),
      hand: [f * hx, -244 + 61 * turn - 51 * flinch - 40 * gy],
      far: [f * (-36 + 59 * turn), -171],
      turn: a,
      feet: [
        [-21, -8],
        [21, -8],
      ],
      breath: 1.5,
    });
  }
  function startRoom() {
    twinRoom();
    redDoor();
    blood(-165, 2, 0.82);
    print(-56, -113, 0.97);
  }
  function man() {
    let plead = pulse(t, 3.41, 4.82, 6.78),
      call = e(t, 6.48, 8.36),
      extend = e(t, 18.56, 21.67),
      hit = pulse(t, 6.69, 6.88, 7.82),
      fallout = step("close", 1.22, 3.21);
    const w = step("walk", 0, 2.52),
      ear = step("walk", 1.66, 2.69),
      sw =
        t < start("walk")
          ? walk(age("turn"), 325, 264, 0.05, 1.04, 2, -1)
          : walk(age("walk"), 264, 113, 0.06, 2.52, 4, -1);
    const trem = (sin(t * 47) + cos(t * 31)) * (0.38 + 1.6 * fallout);
    let h = v([19, -147], [67, -266], call);
    h = v(h, [105, -238], extend);
    h = v(h, [24, -169], fallout);
    h[1] += trem + sin(t * 4) * 3 * call;
    let a = actor(sw.x, -1, "man", {
      size: 1.21,
      lean:
        0.34 -
        0.25 * call +
        0.16 * extend -
        0.19 * fallout +
        0.296 * ear +
        0.16 * plead -
        0.14 * hit,
      head: 0.65 * call - 0.52 * extend + 0.15 * w,
      hand: h,
      far: v(v([31, -164], [108, -214], plead), [72, -225], ear),
      feet: sw.feet,
      lower: sw.lower,
      scarf: true,
      sway:
        0.13 * plead -
        0.14 * call +
        0.05 * sin(3 * t) +
        0.2 * sin(6 * t) * w * (1 - ear),
    });
    if (t > 3.38)
      callDevice(
        ...off(a.wrist, -7, -11),
        0.136,
        0.18 + 0.094 * sin(4 * t),
        t < 6.68 ? 0 : age("pick") < 1.2 ? 1 : 2,
        false,
      );
    return a;
  }
  function phoneShot() {
    const speaker = id === "pick" || id === "close",
      c = id === "caller",
      r = age(speaker ? "pick" : "caller"),
      ph = r * 11;
    const h = speaker ? (r < 1.2 ? 1 : 2) : 1;
    let tap = speaker ? pulse(r, 0.47, 1.19, 1.69) : 0;
    let f = speaker ? e(r, 1.72, 4.01) : e(r, 0.15, 2.39);
    g.save();
    box(0, 0, 540, 960, grad(0, 0, 499, 963, "#030818", "#3a172b", "#111022"));
    for (let j = 0; j < 21; j++)
      glow(
        rand(j) * 560,
        rand(j + 5) * 932,
        32 + rand(j + 60) * 80,
        j % 2 ? "#f9193949" : "#65cdef34",
      );
    g.translate(274 + (h === 1 ? sin(66 * t) * 2 : 0), 445 + sin(t * 5) * 6);
    g.rotate(-0.133 + 0.092 * f + 0.02 * sin(ph * 0.47));
    let z = (c ? 1.87 : 1.74) + f * (c ? 0.51 : 0.38);
    g.scale(z, z);
    tube([-10, 81], [119, 342], 42, "#10101f");
    callDevice(0, 0, 1, 0, h);
    if (speaker && r < 1.78) {
      tube([188, 235], [174 - 142 * tap, 144 - 60 * tap], 15, "#151126");
      if (tap > 0.86) ring(32, 84, 14 + 35 * (1 - tap), "#c5ffda", 1.33);
    }
    g.restore();
  }
  function opening() {
    if (id === "caller" || id === "pick" || id === "close") {
      phoneShot();
      return;
    }
    if (id === "order" && q > 0.92) {
      let k = max(0, ...active.map(attack));
      camera(-40, -355, 1.25 + 0.51 * u, 0.02, 3 * k);
      front();
      for (let a of active) {
        spark(-84, -358, q - a, -1);
        spark(-84, -358, q - a, 1);
      }
      cut();
      return;
    }
    let sh = 0;
    if (id === "behind")
      camera(
        190 + 39 * e(q, 1.23, 3.99),
        -206 - 120 * e(q, 0.47, 3.91),
        1.09 + 1.13 * e(q, 0.51, 4.47),
        0.088 - 0.14 * u,
      );
    else if (id === "plead")
      camera(259, -333, 2.46 + 0.47 * u, -0.048 + 0.02 * u);
    else if (id === "ring")
      camera(
        215 + 37 * u,
        -278 - 9 * u,
        1.63 + 0.32 * u,
        0.014 + 0.025 * u,
        2 * pulse(q, 0.02, 0.26, 0.65),
      );
    else if (id === "dead" && q > 1.92) {
      camera(-115 + 54 * u, -91, 2.08 + 0.77 * u, -0.085);
      twinRoom();
      juneFloor();
      callDevice(-159, -3, 0.22, -1.32, 0, false);
      cut();
      return;
    } else if (id === "stop") camera(258, -340, 2.42 + 0.43 * u, 0.05);
    else camera(229, -295, 1.77 + 0.24 * u, 0.032);
    startRoom();
    man();
    if (!["plead", "stop"].includes(id)) cross();
    cut();
  }
  function wall(a = 1, blast = 0) {
    box(
      -739,
      -890,
      753,
      992,
      grad(-318, -140, 15, -148, "#0c0a15", "#401628", "#59182b", "#341122"),
    );
    for (let i = -8; i <= 0; i++) {
      let x = i * 66;
      line(
        [
          [x, -762],
          [x, 0],
        ],
        "#0d0b1b40",
        3,
      );
      for (let j = 0; j < 11; j++) {
        let y = -680 + j * 57;
        line(
          [
            [x - 32, y],
            [x - 22, y + 22],
            [x - 32, y + 44],
            [x - 42, y + 22],
            [x - 32, y],
          ],
          "#dc685821",
          1,
        );
      }
    }
    box(-650, -41, 660, 42, "#120c18");
    box(-680, -43, 690, 6, "#7c3240");
    box(7, -770, 8, 772, "#250f1c");
    box(11, -770, 4, 772, "#ac4347");
    if (a > 0) {
      g.save();
      begin();
      g.rect(-236, -495, 246, 163 + 235 * a);
      g.clip();
      ink(-36, -235, 49, a);
      g.restore();
    }
    if (blast > 0) {
      glow(14, -242, 314 * blast, "#ff132bd8");
      for (let j = 0; j < 18; j++) {
        let y = -245 + sin(j * 263) * 175 * blast;
        let pts = [[14, y]];
        for (let i = 1; i <= 9; i++)
          pts.push([
            14 - i * blast * (rand(j + 26) * 18 + 4),
            y +
              blast *
                (27 * rand(j * 41 + i) - 8 + i * (rand(j + 8) - 0.52) * 15),
          ]);
        line(pts, "#1c0b19", 4.5);
        line(pts, j % 2 ? "#ff3c43" : "#f4895a", 1.2);
      }
      oval(11, -210, 18 * blast, 232 * blast, "#ff3235");
      oval(8, -205, 14 * blast, 211 * blast, "#140617");
    }
  }
  function specter(hand, scale, aa = 1) {
    g.save();
    g.globalAlpha = aa;
    const p = ["#ca3f45", "#5f0e27", "#ffad82"],
      x = hand[0],
      y = hand[1];
    let k = [x * 0.5 + 6, y + 14 + 13 * sin(t * 5)];
    skin([5, y - 6], k, 10 * scale, p);
    skin(k, hand, 7 * scale, p);
    blot(x, y, 10 * scale, 11 * scale, 9);
    for (let i = 0; i < 4; i++) {
      let n = i * 4 - 7;
      line(
        [
          [x + 2, y + n],
          [x + 8 * scale, y + n - 2],
          [x + 15 * scale, y + n + 1],
          [x + 17 * scale, y + n + 4],
        ],
        "#380412",
        4.9,
      );
      line(
        [
          [x + 2, y + n],
          [x + 8 * scale, y + n - 2],
          [x + 15 * scale, y + n + 1],
          [x + 17 * scale, y + n + 4],
        ],
        i % 2 ? "#cb2431" : "#f56250",
        3,
      );
    }
    drip(x, y + 6, 17, 0.6 + 0.28 * sin(t * 9));
    g.restore();
  }
  function debris(k) {
    if (k <= 0) return;
    for (let j = 0; j < 78; j++) {
      let v = k - rand(j) * 0.36;
      if (v < 0 || v > 1.6) continue;
      let y =
        -254 +
        rand(j + 61) * 235 -
        80 +
        v * (-321 * rand(j + 44)) +
        254 * v * v;
      if (y > 15) continue;
      let x = 12 + v * (40 + 243 * rand(101 + j));
      let r = rand(j + 45) * 3 + 0.56;
      oval(x, y, 1.4 * r, r, j % 3 ? "#dc1529" : "#f0846a");
      if (j % 4 === 0)
        line(
          [
            [x - 12 * v, y - v * 6],
            [x, y],
          ],
          "#ab0926",
          1.5,
        );
    }
  }
  function scarfFloor(shift = 0) {
    g.save();
    g.translate(54 + shift, 0);
    g.transform(1, 0.065, -0.24, 0.52, 0, 0);
    wool(0, 0, -1.48, true, 117, 1.24);
    wool(5, 0, -1.13, false, 60, 0.94);
    g.restore();
  }
  function pull() {
    let k = q,
      grab = e(k, 0.03, 0.25),
      yank = e(k, 0.73, 1.56),
      full = e(k, 1.03, 1.76),
      rattle = pulse(k, 0.16, 0.53, 0.93),
      drop = e(k, 0.43, 0.86),
      latch = e(k, 0.21, 0.47);
    let b = grab * (1 - e(k, 1.67, 2.12));
    camera(
      79 + 34 * yank,
      -296 + 203 * e(q, 0.69, 2.35),
      1.46 + 0.48 * e(q, 1.65, 2.93),
      0.064 - 0.13 * grab + 0.12 * yank,
      b * (2 + 3 * rattle),
    );
    startRoom();
    g.save();
    begin();
    g.rect(10, -762, 910, 880);
    g.clip();
    let x = 113 + 10 * rattle - 156 * full - 100 * yank;
    let a = actor(x, -1, "man", {
      size: 1.21,
      lean: 0.415 - 0.35 * rattle + 0.46 * yank,
      lower: 32 * latch,
      hand: v([24, -168], [-85, -193], latch),
      far: v([72, -225], [87, -196], latch),
      scarf: k < 1.02,
      sway: -0.5 * latch - 0.43 * yank,
      feet: [
        [-21 - 33 * latch, -8 - 27 * full],
        [21 - 34 * latch, -8 - 54 * full],
      ],
      y: -52 * yank,
    });
    if (k < 0.85) {
      let h = v(off(a.wrist, -7, -11), [151, 2], drop * drop);
      callDevice(...h, 0.136, 0.18 + drop * 3.71, 2, false);
    } else floorProp();
    g.restore();
    wall(1, b);
    if (b > 0.01 && k < 1.62)
      specter([mix(6, max(-33, a.neck[0] - 11), grab), a.neck[1] - 6], 1.17, b);
    let f = e(k, 1.02, 2.21);
    if (k > 1.02 && k < 2.21) {
      let h = sin(f * PI);
      g.save();
      g.translate(49 + 67 * h, mix(-309, 0, f * f));
      g.transform(1, 0.065 * f, -0.24 * f, 1 - 0.48 * f, 0, 0);
      wool(0, 0, -0.54 - 0.94 * f - 0.46 * h, true, 117, 1.24);
      wool(5, 0, -0.43 - 0.7 * f - 0.34 * h, false, 60, 0.94);
      g.restore();
    } else if (k >= 2.21) scarfFloor();
    if (k > 1.34) {
      g.save();
      g.globalAlpha = e(k, 1.34, 2.21);
      blood(90, 8, 0.46);
      g.restore();
      if (k >= 2.21) scarfFloor();
    }
    debris(k - 0.71);
    debris(k - 1.27);
    cut();
  }
  function observer() {
    let w = walk(age("turn"), 110, 390, 0.02, 2.29, 6, 1, true);
    let turn = step("turn", 1.18, 2.06),
      f = turn < 0.5 ? 1 : -1,
      fl = pulse(age("grab"), 0, 0.3, 2.54);
    const xx = w.x - 107 * step("third", 0.17, 1.39);
    const watch = step("listen", 0.07, 0.49) * (1 - step("walk", 0, 1.27));
    let stepback = walk(age("third"), 390, 283, 0.17, 1.39, 2, -1);
    actor(xx, f, "ben", {
      feet: t < start("listen") ? w.feet : stepback.feet,
      turn: abs(1 - turn * 2),
      lower: w.lower + stepback.lower + 10 * fl,
      lean: 0.11 - 0.24 * fl - 0.12 * step("pair", 0.14, 0.9),
      head: 0.24 + fl * 0.37,
      hand: v([18, -182 - 63 * fl], [114, -239], watch),
      far: [39, -167],
    });
  }
  function lure() {
    if (id === "grab") return pull();
    const sign = step("mark", 0.64, 2.31),
      hit = max(0, ...active.map(attack));
    if (id === "mark") {
      let z = e(q, 0.12, 2.24);
      camera(94 - 119 * z, -279 + 45 * z, 1.64 + 1.77 * z, 0.082 - 0.129 * u);
      startRoom();
      wall(sign);
      man();
      cross();
      cut();
      return;
    }
    if (id === "turn") camera(178 + 53 * u, -182, 1.04 + 0.026 * u, -0.037);
    if (id === "listen") camera(300 + 15 * u, -273, 1.64 + 0.12 * u, 0.036);
    if (id === "walk")
      camera(
        237 - 139 * e(q, 0, 2.92),
        -204 - 60 * e(q, 1.7, 2.94),
        1.1 + 0.47 * e(q, 1.52, 2.9),
        -0.035,
      );
    if (id === "pair") camera(48, -331, 2.36 + 0.57 * u, -0.034, hit * 2.75);
    if (id === "third") {
      if (q < 1.17) camera(357 - 59 * u, -249, 1.94 + 0.46 * u, 0.047);
      else {
        camera(14, -185, 3.87 + 0.68 * u, 0.021, 4 * hit);
        startRoom();
        wall();
        man();
        let x = 144,
          y = -193;
        let rise = e(q, 1.18, 2.05);
        const hand = [122 - 57 * (1 - hit), -207];
        const p = actor(x, -1, "ben", {
          size: 1,
          y: 14,
          lean: 0.21,
          lower: 47,
          hand: v([55, -168], hand, rise),
          far: [37, -123],
          inspect: hit > 0.94,
        });
        for (let a of active) spark(14, y, q - a, 1);
        cut();
        return;
      }
    }
    startRoom();
    wall(sign);
    let a = man();
    observer();
    if (id === "pair") {
      for (let n of active) spark(14, -337, q - n, 1);
    }
    cut();
  }
  function aftermath() {
    const sway = sin(t * 3.27),
      react = step("name", 0.25, 0.67),
      guilt = step("question", 0.07, 3.17);
    const grip = step("grip", 0.12, 1.55),
      k = age("beat") - 1.22,
      shock = pulse(k, -0.01, 0.112, 1.06),
      stain = e(k, 0.02, 0.77);
    const again = age("again"),
      bend = step("ease", 0.15, 1.76),
      fear = step("found", 0.88, 2.36);
    let hand = v([19 + 7 * sway, -162 - 44 * react], [86, -210], grip),
      far = v([38, -167], [78, -216], grip);
    let l =
      0.09 +
      0.33 * bend -
      0.49 * react +
      0.29 * guilt +
      0.175 * grip -
      0.31 * shock -
      0.34 * fear;
    let r = walk(age("left"), 255, 177, 0.15, 2.28, 2, -1);
    if (id === "left")
      camera(
        94 + 17 * u,
        -50 + 42 * e(q, 0.05, 1.97),
        1.71 + 1.07 * u,
        0.077 - 0.121 * u,
      );
    if (id === "ease") camera(124, -185, 1.26 + 0.13 * u, -0.023 * u);
    if (id === "name") camera(136, -278, 2.07 + 0.28 * u, 0.05);
    if (id === "question") {
      let z = e(q, 0.43, 3.81);
      camera(141 - 171 * z, -290 + 56 * z, 2.5 - 0.51 * z, 0.05 - 0.1 * z);
    }
    if (id === "time") camera(119, -280, 2.56 + 0.79 * u, -0.082 + 0.05 * u);
    if (id === "again")
      camera(
        84,
        -207,
        1.19 + 0.42 * u,
        0.034,
        3 * max(0, ...active.map(attack)),
      );
    if (id === "grip")
      camera(124 - 17 * u, -237, 1.83 + 1.25 * e(q, 0.19, 2.31), -0.024);
    if (id === "beat")
      camera(
        91 + 34 * e(q, 0.09, 1.11),
        -232 - 20 * u,
        3.1 + 0.67 * u + 0.5 * shock,
        0.06 * shock,
        5 * shock,
      );
    if (id === "chest")
      camera(
        134 + 6 * u,
        -249,
        3.9 - 1.63 * e(q, 0.08, 3.25),
        0.035 - 0.065 * u,
      );
    if (id === "found")
      camera(
        106,
        -246,
        2.26 - 0.95 * e(q, 0.01, 1.51),
        -0.014 + 0.054 * u,
        3 * pulse(q, 1.65, 1.8, 2),
      );
    startRoom();
    wall(1, fear);
    blood(90, 8, 0.46);
    floorProp();
    scarfFloor();
    const a = actor(r.x, -1, "ben", {
      hand,
      far,
      lean: l,
      feet: r.feet,
      lower: r.lower + 11 * shock,
      head: 0.57 + 0.17 * guilt + 0.49 * grip - 0.84 * fear,
      stain,
      breath: 1.42,
    });
    if (grip > 0.96) {
      tube(off(a.wrist, 6, -4), off(a.wrist, 11, 3), 5, P.ben[1], "#130e1b", 1);
    }
    if (id === "again") for (let a of active) spark(14, -237, q - a, 1);
    let c = off(a.neck, 25 * sin(-l), 25 * cos(l));
    if (k >= 0 && k < 1.01) {
      g.save();
      g.globalAlpha = 1 - e(k, 0.08, 0.59);
      ring(...c, 12 + k * 114, "#ff8786", 2);
      ring(...c, 7 + k * 76, "#ff5738", 3);
      glow(...c, 141, "#ee0314b3");
      g.restore();
    }
    if (fear > 0) {
      g.save();
      g.globalAlpha = fear;
      glow(17, -282, 135, "#ff154387");
      face(
        ["#341128", "#060716", "#ed4651"],
        [-14 + 23 * fear, -295 - 34 * fear],
        "june",
        1,
      );
      g.restore();
      skin([4, -309], [6, -178], 15, ["#6d1027", "#100919", "#e63539"]);
      let handX = mix(4, a.neck[0] - 9, fear);
      specter([handX, a.neck[1]], 1.09, fear);
      specter([handX * 0.93, a.neck[1] + 88], 0.88, fear);
      debris(age("found") - 1.38);
    }
    cut();
  }
  function memory() {
    const cry = age("cry"),
      r = age("memory"),
      hide = age("hide"),
      k = pulse(cry, 0, 0.21, 1.63),
      time = e(hide, -0.13, 3.41);
    if (id === "memory") camera(-44 + 58 * u, -220, 1.02 + 0.4 * u, 0.018);
    if (id === "cry") camera(32, -244, 1.98 + 0.51 * u, -0.05, 3 * k);
    if (id === "hide" && q < 2.41) camera(43, -251, 1.69 + 0.49 * u, 0.044 * u);
    if (id === "hide" && q >= 2.41) camera(51, -33, 2.37 + 0.55 * u, -0.053);
    box(
      -990,
      -996,
      1980,
      1992,
      grad(-280, 0, 269, 0, "#131528", "#43405a", "#532235", "#170e1b"),
    );
    for (let j = -14; j < 15; j++) {
      panel(j * 74, -163, 73, 132);
      box(j * 74, -780, 3, 620, "#170d193c");
    }
    ground(-30);
    for (let j = 0; j < 2; j++) {
      let x = -163 + 13 * j;
      box(
        x,
        -500 + 13 * j,
        326 - 26 * j,
        483 - 13 * j,
        j ? "#935457" : "#130c1a",
      );
    }
    box(
      -146,
      -481,
      292,
      467,
      grad(-133, -440, 145, -17, "#34182a", "#6c3041", "#261423"),
    );
    panel(-124, -457, 248, 206);
    panel(-124, -218, 248, 172);
    box(-64, -419, 128, 44, "#9e6055", 5);
    box(-61, -416, 122, 37, "#401e2b", 5);
    txt("J  U  N  E", 0, -398, 21, "#ffe6b0", "Story");
    box(96, -243, 32, 65, "#2e1920", 6);
    tube([114, -216], [78, -216], 6, "#df986b");
    oval(115, -215, 11, 11, "#dea172");
    box(-145, -21, 290, 7, "#ff633c");
    glow(-39, -24, 192, "#fd122b74");
    poly(
      [
        [-142, -14],
        [144, -14],
        [273, 145],
        [-346, 145],
      ],
      "#ff21302c",
    );
    if (time > 0.01) {
      g.save();
      g.translate(-38, -8);
      g.scale(time + 0.01, time + 0.01);
      blood(20, 21, 0.97);
      g.restore();
    }
    const C = -224;
    ring(C, -334, 37, "#cf7b5d", 3);
    oval(C, -334, 35, 35, "#151324");
    for (let i = 0; i < 12; i++)
      oval(
        C + 30 * sin((i * PI) / 6),
        -334 + 30 * cos((i * PI) / 6),
        1.14,
        1.14,
        paper,
      );
    let h = 0.43 + time * 1.15;
    line(
      [
        [C - 17, -323],
        [C, -334],
        [C + 27 * sin(h), -334 - 27 * cos(h)],
      ],
      paper,
      2,
    );
    let reach = e(r, 0.16, 2.57),
      fear = e(cry, 0.0, 0.61),
      freeze = e(hide, -0.63, 1.74),
      w = walk(r, -188, -9, 0.04, 2.34, 4, 1);
    let d = 14 * freeze + 9 * k;
    let a = actor(w.x, 1, "ben", {
      feet: w.feet,
      lower: w.lower + d,
      lean: 0.11 + 0.12 * reach - 0.36 * fear + 0.34 * freeze,
      head: 0.29 + 0.68 * freeze,
      hand: v(
        v(w.hand, [86, -216], reach),
        [23 + 33 * freeze + 2 * sin(t * 20), -291 - 11 * freeze],
        fear,
      ),
      far: v(w.far, [40, -185], fear),
    });
    if (id === "cry")
      for (let a of [0.14, 0.73, 1.26]) spark(97, -204, q - a, 1);
    box(-900, -900, 1800, 1800, "#a3132131");
    cut();
  }
  function sceneAt() {
    if (t < start("mark")) opening();
    else if (t < start("left")) lure();
    else if (t >= start("memory") && t < start("time")) memory();
    else aftermath();
  }

  function title(y, z = 1) {
    g.save();
    g.translate(270, y);
    g.scale(z, z);
    txt("P S Y C H O B R A W L", 0, -84, 11, "#f1c299", "Bold");
    txt("THE THIRD", 0, -44, 41, "#f8e6d2", "Story");
    txt("K N O C K", 0, 8, 57, "#ffbe54", "Cond");
    for (let s of [-1, 1])
      line(
        [
          [s * 47, 59],
          [s * 112, 59],
        ],
        "#d27364",
        1,
      );
    txt("P A R T   I I", 0, 58, 14, "#ff9992", "Bold");
    g.restore();
  }
  function mark(str, x, y) {
    g.save();
    g.shadowColor = "#0c0712";
    g.shadowBlur = 16;
    g.shadowOffsetY = 4;
    txt(str, x, y, 16, "#fff2da", "Bold");
    g.restore();
  }
  function grade() {
    const v = g.createRadialGradient(266, 439, 131, 270, 473, 574);
    stops(v, ["#04051200", "#09051616", "#040410da"]);
    box(0, 0, 540, 960, v);
    box(
      0,
      656,
      540,
      304,
      grad(0, 656, 0, 938, "#08061600", "#07061231", "#06041277"),
    );
    for (let i = 0; i < 36; i++) {
      let x = rand(i + 151) * 560 + 7 * cos(t * 0.6 + i),
        y =
          ((rand(i) * 1050 - t * (4 + rand(i + 354) * 11) + 2080) % 1040) - 40;
      oval(
        x,
        y,
        0.65 + rand(i),
        0.62 + rand(i),
        i % 2 ? "#ffb3535a" : "#dae8ff55",
      );
    }
    if (id === "behind") {
      g.save();
      g.globalAlpha = 1 - e(q, 2.1, 3.45);
      title(177, 0.86);
      g.restore();
    }
    if (id === "memory") {
      box(104, 118, 331, 41, "#09091ab8", 6);
      mark("T H R E E   N I G H T S   E A R L I E R", 270, 138);
    }
    if (id === "order" && q > 0.92) {
      for (let [i, a] of active.entries())
        if (q > a)
          box(231 + i * 35, 633, 6, 31, i === 2 ? "#fa393b" : "#ffdfaf", 3);
    }
    caption(data.caps.find((c) => t >= c[0] && t < c[1]));
    for (let x of [
      start("dead") + 1.92,
      start("mark"),
      start("memory"),
      start("time"),
      start("grab") + 0.19,
      start("grab") + 1.48,
      start("beat") + 1.22,
    ]) {
      let w = 1 - e(abs(t - x), 0, 0.12);
      if (w) {
        g.save();
        g.globalAlpha = w * 0.72;
        box(
          0,
          0,
          540,
          960,
          id === "grab" || id === "beat" ? "#fd4637" : "#060512",
        );
        g.restore();
      }
    }
    if (id === "found" && q > 2.45) {
      box(0, 0, 540, 960, "#090612");
      g.save();
      g.globalAlpha = 1 - e(q, 3.51, 3.87);
      title(479, 1.03 + 0.06 * u);
      g.restore();
    }
  }
  function cover() {
    id = "caller";
    t = 10;
    q = 0.8;
    u = 0.3;
    active = [];
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.lineJoin = "round";
    g.lineCap = "round";
    g.globalAlpha = 1;
    camera(110, -292, 1.52, 0.0, 0, 666);
    startRoom();
    wall(1, 0.88);
    actor(247, -1, "man", {
      size: 1.38,
      lean: 0.19,
      scarf: true,
      hand: [14, -162],
    });
    cut();
    g.save();
    g.translate(186, 582);
    g.rotate(-0.19);
    tube([34, 96], [87, 446], 74, "#10101d");
    callDevice(0, 0, 1.54, 0, 1);
    g.restore();
    box(
      0,
      0,
      540,
      960,
      grad(
        0,
        0,
        0,
        946,
        "#080611",
        "#080612fa",
        "#08061100",
        "#09061405",
        "#060411d1",
      ),
    );
    title(236, 1.08);
  }

  return { sceneAt, grade, cover };
}

// Editable shots share the series rig. Coordinates are in a 540 by 960 composition.
function original() {
  function sceneAt() {
    const { shot, role = "ben", side = 1, warm = false, scarf = false } = scene;
    const hit = Math.max(0, ...active.map(attack));
    const [x, y, z, tilt = 0] = v(scene.from, scene.to, smooth(u));
    camera(x, y, z, tilt, hit * 2.8);
    if (shot === "walk") {
      hall();
      const motion = walk(q, -118, 62, 0.08, scene.duration - 0.2, 4, 1);
      actor(motion.x, 1, role, { ...motion, scarf, head: 0.14 * sin(5 * t) });
    } else if (shot === "window") {
      hall();
      actor(64, 1, role, {
        lean: 0.14 - 0.31 * pulse(u, 0.13, 0.48, 0.98),
        head: 0.09 + 0.61 * smooth(u),
        hand: [45, -186 - 38 * smooth(u)],
        scarf,
      });
    } else if (shot === "door") {
      front(false, true);
      for (const a of active)
        for (const s of [-1, 1]) spark(-85, -359, q - a, s);
    } else {
      twinRoom(warm);
      const reach = active.length
        ? e(q, 0, 0.25) * (1 - e(q, active.at(-1) + 0.11, active.at(-1) + 0.65))
        : 0;
      const hand = v([28, -164], [60 + 28 * hit, -242], reach);
      const person = actor(110 * side, -side, role, {
        lean: 0.13 + 0.1 * hit + 0.08 * sin(3 * t),
        hand,
        scarf,
        head: 0.26 + 0.19 * sin(3 * t),
      });
      if (
        shot === "knock" &&
        hit === 1 &&
        abs(person.wrist[0] - side * 22) > 0.04
      )
        throw Error("Missed contact at " + t);
      for (const a of active) spark(14 * side, -242, q - a, side);
      if (shot === "reveal") {
        const entry = walk(q, 430, 311, 0.05, scene.duration * 0.81, 3, -1);
        actor(side * entry.x, -side, "man", {
          ...entry,
          lean: 0.23,
          scarf: scene.visitorScarf,
        });
      }
    }
    cut();
  }
  function grade() {
    const shade = g.createRadialGradient(266, 439, 135, 270, 473, 574);
    box(0, 0, 540, 960, stops(shade, ["#04051200", "#09051616", "#040410df"]));
    box(
      0,
      656,
      540,
      304,
      grad(0, 656, 0, 938, "#08061600", "#07061231", "#06041177"),
    );
    for (let j = 0; j < 30; j++)
      oval(
        rand(j) * 540 + 4 * cos(t + j),
        (rand(j + 36) * 950 + 950 - ((t * 9) % 950)) % 950,
        1,
        1,
        "#ffdfae49",
      );
    if (scene.label) txt(scene.label, 270, 140, 18, "#ffe0ae", "Bold");
    caption(data.caps.find((c) => t >= c[0] && t < c[1]));
  }
  function cover() {
    render(Math.floor(rows[0].frames * 0.46), false);
    box(0, 0, 540, 300, grad(0, 0, 0, 300, "#080513", "#08051300"));
    txt("P S Y C H O B R A W L", 270, 112, 13, "#ffcf88", "Bold");
    g.font = "46px Story";
    const width = g.measureText(data.title).width;
    txt(data.title, 270, 173, 46 * min(1, 460 / width), "#ffe8ba", "Story");
  }
  return { sceneAt, grade, cover };
}
const film = [original, part1, part2][data.episode]();
function render(f, overlay = true) {
  t = f / 60;
  scene = rows.findLast((r) => t >= r.start);
  id = scene.id;
  q = t - scene.start;
  u = cl(q / scene.duration);
  active = knocks[id] || [];
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.lineJoin = "round";
  g.lineCap = "round";
  g.globalAlpha = 1;
  box(0, 0, 540, 960, "#070712");
  film.sceneAt();
  if (overlay) film.grade();
}
async function main() {
  const { once } = require("node:events");
  film.cover();
  fs.writeFileSync("cover.jpg", out.toBuffer("image/jpeg", 94));
  const page = createCanvas(4 * 162, Math.ceil(rows.length / 4) * 288);
  for (const [i, r] of rows.entries()) {
    render(Math.round(r.start * 60) + Math.floor(0.52 * r.frames));
    page
      .getContext("2d")
      .drawImage(out, 162 * (i % 4), 288 * floor(i / 4), 162, 288);
  }
  fs.writeFileSync("shots.jpg", page.toBuffer("image/jpeg", 91));
  if (process.argv.includes("--board")) return;
  for (let f = 0; f < frames; f++) {
    render(f);
    if (!process.stdout.write(out.data())) await once(process.stdout, "drain");
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
