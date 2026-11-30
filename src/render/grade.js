// Colour grades as 3x4 affine colour matrices (values 0..1). Pure: unit-tested.
//
// Used only where the browser lacks canvas `ctx.filter` (older Safari): the grade is baked into
// the photo once with these matrices instead. Formulas follow the CSS Filter Effects spec for
// grayscale / sepia / saturate (feColorMatrix) and brightness / contrast (feComponentTransfer).

const IDENTITY = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0]
];

const linear3 = rows => rows.map(r => [...r, 0]);

function matrixFor(name, amount) {
  const a = amount;
  const inv = 1 - a;
  switch (name) {
    case 'grayscale':
      return linear3([
        [0.2126 + 0.7874 * inv, 0.7152 - 0.7152 * inv, 0.0722 - 0.0722 * inv],
        [0.2126 - 0.2126 * inv, 0.7152 + 0.2848 * inv, 0.0722 - 0.0722 * inv],
        [0.2126 - 0.2126 * inv, 0.7152 - 0.7152 * inv, 0.0722 + 0.9278 * inv]
      ]);
    case 'sepia':
      return linear3([
        [0.393 + 0.607 * inv, 0.769 - 0.769 * inv, 0.189 - 0.189 * inv],
        [0.349 - 0.349 * inv, 0.686 + 0.314 * inv, 0.168 - 0.168 * inv],
        [0.272 - 0.272 * inv, 0.534 - 0.534 * inv, 0.131 + 0.869 * inv]
      ]);
    case 'saturate':
      return linear3([
        [0.213 + 0.787 * a, 0.715 - 0.715 * a, 0.072 - 0.072 * a],
        [0.213 - 0.213 * a, 0.715 + 0.285 * a, 0.072 - 0.072 * a],
        [0.213 - 0.213 * a, 0.715 - 0.715 * a, 0.072 + 0.928 * a]
      ]);
    case 'brightness':
      return [[a, 0, 0, 0], [0, a, 0, 0], [0, 0, a, 0]];
    case 'contrast':
      return [[a, 0, 0, 0.5 - 0.5 * a], [0, a, 0, 0.5 - 0.5 * a], [0, 0, a, 0.5 - 0.5 * a]];
    default:
      throw new Error(`Unsupported filter function: ${name}`);
  }
}

// next ∘ prev: apply `prev` first, then `next`.
function compose(next, prev) {
  return next.map(row => [
    row[0] * prev[0][0] + row[1] * prev[1][0] + row[2] * prev[2][0],
    row[0] * prev[0][1] + row[1] * prev[1][1] + row[2] * prev[2][1],
    row[0] * prev[0][2] + row[1] * prev[1][2] + row[2] * prev[2][2],
    row[0] * prev[0][3] + row[1] * prev[1][3] + row[2] * prev[2][3] + row[3]
  ]);
}

// 'sepia(0.18) saturate(1.22)' -> one matrix (functions applied left to right, as in CSS).
export function filterToMatrix(css) {
  if (!css || css === 'none') return IDENTITY.map(r => [...r]);
  const fns = [...css.matchAll(/([a-z]+)\(\s*([\d.]+)\s*\)/g)];
  return fns.reduce((m, [, name, value]) => compose(matrixFor(name, Number(value)), m), IDENTITY.map(r => [...r]));
}

// In-place on RGBA bytes (ImageData.data). Alpha untouched; results clamped to 0..255.
export function applyColorMatrix(data, m) {
  const [r0, r1, r2, r3] = m[0];
  const [g0, g1, g2, g3] = m[1];
  const [b0, b1, b2, b3] = m[2];
  const o0 = r3 * 255;
  const o1 = g3 * 255;
  const o2 = b3 * 255;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    data[i] = r0 * r + r1 * g + r2 * b + o0;     // Uint8ClampedArray clamps and rounds
    data[i + 1] = g0 * r + g1 * g + g2 * b + o1;
    data[i + 2] = b0 * r + b1 * g + b2 * b + o2;
  }
  return data;
}
