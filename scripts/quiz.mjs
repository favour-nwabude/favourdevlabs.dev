import satori from 'satori';
import sharp from 'sharp';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

const W = 1080;
const H = 1350;
const GOLD = '#b8964a';
const GOLD_DIM = '#7a6330';
const TEXT = '#ddd8cc';
const LIGHT = '#f0ebe0';
const MUTED = '#9a9588';
const SURFACE = '#111113';
const KEYWORDS = new Set(['class', 'void', 'int', 'try', 'catch', 'new', 'static', 'public', 'for', 'if', 'import', 'instanceof', 'extends']);
const CODE_SIZE = 30;
const CODE_LINE = 40;
const CHAR_W = CODE_SIZE * 0.6;

const readFont = (pkg, file) =>
  readFile(join(process.cwd(), 'node_modules', '@fontsource', pkg, 'files', file));

async function loadFonts() {
  const [serif, serifReg, mono] = await Promise.all([
    readFont('cormorant-garamond', 'cormorant-garamond-latin-300-normal.woff'),
    readFont('cormorant-garamond', 'cormorant-garamond-latin-400-normal.woff'),
    readFont('jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff'),
  ]);
  return [
    { name: 'Serif', data: serif, weight: 300, style: 'normal' },
    { name: 'Serif', data: serifReg, weight: 400, style: 'normal' },
    { name: 'Mono', data: mono, weight: 400, style: 'normal' },
  ];
}

const el = (style, children) => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});

const span = (color, text) => ({
  type: 'span',
  props: { style: { whiteSpace: 'pre', color }, children: text },
});

function codeLine(line) {
  const text = line.trimStart();
  const indent = line.length - text.length;
  const parts = text.match(/\s+|[A-Za-z_][A-Za-z0-9_]*|\d+|./g) ?? [' '];
  const spans = parts.map((p) =>
    span(KEYWORDS.has(p) ? GOLD : /^\d+$/.test(p) ? LIGHT : TEXT, p),
  );
  return el(
    { fontFamily: 'Mono', fontSize: CODE_SIZE, height: CODE_LINE, alignItems: 'center', paddingLeft: indent * CHAR_W },
    spans,
  );
}

function optionText(text) {
  const chunks = [];
  for (const part of text.split(/(`[^`]*`)/)) {
    if (part.startsWith('`')) {
      chunks.push({ code: true, text: part.slice(1, -1) });
    } else {
      for (const w of part.split(' ')) if (w) chunks.push({ code: false, text: w });
    }
  }
  return chunks.map((c) =>
    el(
      c.code
        ? { fontFamily: 'Mono', fontSize: 29, color: LIGHT, marginRight: 11, height: 44, alignItems: 'center' }
        : { fontFamily: 'Serif', fontWeight: 400, fontSize: 38, color: TEXT, marginRight: 11, height: 44, alignItems: 'center' },
      c.code ? span(LIGHT, c.text) : c.text,
    ),
  );
}

function optionCell(letter, text) {
  return el({ width: 440, alignItems: 'flex-start' }, [
    el({ width: 48, height: 44, alignItems: 'center', fontFamily: 'Mono', fontSize: 32, color: GOLD }, letter),
    el({ width: 384, flexWrap: 'wrap' }, optionText(text)),
  ]);
}

function build(q) {
  const letters = ['a', 'b', 'c', 'd', 'e', 'f'];
  const rows = [0, 2, 4].map((i) =>
    el({ width: '100%', marginBottom: 14 }, [
      optionCell(letters[i], q.options[i]),
      optionCell(letters[i + 1], q.options[i + 1]),
    ]),
  );
  return el(
    {
      width: W,
      height: H,
      padding: 28,
      background: '#09090a',
      backgroundImage: 'radial-gradient(circle at 88% 112%, rgba(184,150,74,0.16), rgba(9,9,10,0) 55%)',
    },
    el(
      {
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        border: `1px solid ${GOLD_DIM}`,
        padding: '52px 56px',
      },
      [
        el({ flexDirection: 'column', width: '100%' }, [
          el({ justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 30 }, [
            el({ alignItems: 'center' }, [
              el({ width: 40, height: 1, background: GOLD, marginRight: 18 }),
              el({ fontFamily: 'Mono', fontSize: 22, letterSpacing: 5, color: GOLD }, q.label),
            ]),
            el({ fontFamily: 'Mono', fontSize: 22, letterSpacing: 3, color: MUTED }, q.count),
          ]),
          el({ fontFamily: 'Serif', fontWeight: 300, fontSize: 68, lineHeight: 1.1, letterSpacing: -1, color: LIGHT, marginBottom: 12 }, q.title),
          el({ fontFamily: 'Mono', fontSize: 21, letterSpacing: 4, color: MUTED }, q.hint),
        ]),
        el(
          { flexDirection: 'column', width: '100%', background: SURFACE, border: '1px solid #3d3321', padding: '28px 32px' },
          q.code.map(codeLine),
        ),
        el({ flexDirection: 'column', width: '100%' }, rows),
        el({ flexDirection: 'column', width: '100%' }, [
          el({ width: '100%', height: 1, background: GOLD_DIM }),
          el({ justifyContent: 'space-between', alignItems: 'center', width: '100%', marginTop: 24 }, [
            el({ fontFamily: 'Mono', fontSize: 20, letterSpacing: 3, color: MUTED }, q.foot),
            el({ fontFamily: 'Mono', fontSize: 20, letterSpacing: 3, color: GOLD }, 'FAVOURDEVLABS.DEV'),
          ]),
        ]),
      ],
    ),
  );
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: node scripts/quiz.mjs scripts/quizzes/case1.json');
  const q = JSON.parse(await readFile(file, 'utf8'));
  if (q.options.length !== 6) throw new Error('A quiz needs exactly 6 options.');
  const svg = await satori(build(q), { width: W, height: H, fonts: await loadFonts() });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  const dir = join(homedir(), 'quiz-out');
  await mkdir(dir, { recursive: true });
  const out = join(dir, `${q.name}.png`);
  await writeFile(out, png);
  const jpg = await sharp(png).flatten({ background: '#09090a' }).jpeg({ quality: 95 }).toBuffer();
  await writeFile(join(dir, `${q.name}.jpg`), jpg);
  console.log(`Wrote ${q.name}.jpg (${jpg.length} bytes)`);
  console.log(`Wrote ${out} (${png.length} bytes, ${W}x${H})`);
}

await main();
