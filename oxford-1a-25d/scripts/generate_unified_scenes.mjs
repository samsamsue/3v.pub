#!/usr/bin/env node
/**
 * FLUX.1 Schnell 统一 3D 阳光绘本大场景生成脚本
 * 严格对标用户参考图美学：
 *   温暖金色丁达尔阳光光束 + 软萌 3D 中国童话绘本人物自然融入实景 + 茂密绿树金叶 + 前景虚化小白花/水波 + 零抠图贴纸感！
 *
 * 用法：
 *   node scripts/generate_unified_scenes.mjs --only=u1_family_garden --force
 *   node scripts/generate_unified_scenes.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT_DIR, '.asset-cache', 'flux_scenes');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'assets', 'scenes');

const COMFY_BASE = (process.env.COMFY_API_BASE || 'https://comfy.3v.pub/v1')
  .replace(/\/+$/, '')
  .replace(/\/v1$/i, '');
const API_KEY = process.env.COMFY_API_KEY || '';
const HEADERS = {
  'User-Agent': 'oxford-1a-flux3d/2.0',
  ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
};

const STYLE_PREFIX =
  'Charming warm 3D Pixar-style animated Chinese children picture book illustration, rich smooth matte 3D clay-vinyl shading, adorable stylized 3D characters with soft round faces, big glossy dark eyes, warm smiles, rosy cheeks and clean pastel outfits,';

const STYLE_SUFFIX =
  'diagonal golden-hour Tyndall sunlight god-rays streaming through lush green and golden autumn trees, floating golden leaves, softly blurred white and yellow daisies in the bottom foreground, shallow cinematic depth of field, cohesive single unified 3D animated film world with soft natural ground shadows, NO text, NO words, NO letters, NO title, NO watermark, NO speech bubbles';

const INDOOR_STYLE_SUFFIX =
  'diagonal warm golden-hour Tyndall sunlight beams streaming through a cozy cottage window with blooming flowers, floating golden dust motes, shallow cinematic depth of field, warm tactile 3D animated film lighting, cohesive single unified 3D world with natural soft shadows, NO text, NO words, NO letters, NO title, NO watermark, NO speech bubbles';

export const UNIFIED_SCENES = [
  {
    id: 'u1_family_garden',
    width: 1024,
    height: 768,
    seed: 8177,
    indoor: false,
    prompt:
      'a sunlit green park with a small arched wooden bridge over a pond with lily pads. A happy Chinese family of six standing together smiling: elderly grandpa in a green cardigan, elderly grandma in a purple sweater, father with glasses in a cream shirt, mother with long brown hair in a pink dress, little boy in a blue t-shirt, and little girl with pigtails in an orange dress',
  },
  {
    id: 'u1_pot_kitchen',
    width: 1024,
    height: 768,
    seed: 8165,
    indoor: true,
    prompt:
      'inside a warm sunlit wooden cottage kitchen: on the round wooden table sits a shiny copper magic pot with lid; on the left a sweet silver-haired grandma in a lavender knit sweater smiles gently pointing at the pot; on the right a cute little boy in a blue t-shirt looks excitedly at the pot',
  },
  {
    id: 'u1_pot_cook',
    width: 1024,
    height: 768,
    seed: 8103,
    indoor: true,
    prompt:
      'a magical joyful moment inside a warm sunlit cozy wooden cottage kitchen: right in the center on the round wooden table sits a glowing copper magic cooking pot bubbling with golden sparkles and soft fluffy clouds of warm steam as long delicious golden curly noodles magically swirl and rise cheerfully out of the pot into the air; on the left sweet silver-haired grandma with a neat bun and lavender cardigan smiles warmly; on the right the cute little boy in a blue t-shirt claps his hands in pure delight and amazement',
  },
  {
    id: 'u1_pot_overflow',
    width: 1024,
    height: 768,
    seed: 8104,
    indoor: true,
    prompt:
      'a hilarious lively 3D animated comedy scene inside a warm sunlit cozy wooden cottage kitchen: the glowing copper magic pot in the center of the round wooden table is overflowing wildly with huge bouncy mountains of golden curly noodles and fluffy white steam tumbling playfully across the tabletop; on the left a kind silver-haired grandpa with round glasses in a sage sweater jumps back in comical surprise with wide eyes; on the right the cute little boy in a blue t-shirt waves both hands excitedly shouting stop while laughing',
  },
  {
    id: 'u1_pot_dinner',
    width: 1024,
    height: 768,
    seed: 8105,
    indoor: true,
    prompt:
      'a heartwarming cozy 3D animated family dinner ending inside a warm sunlit wooden cottage kitchen: sitting joyfully around the round wooden table with the now-calm copper pot in the center are sweet silver-haired grandma in a lavender cardigan, cheerful silver-haired grandpa with round glasses in a sage sweater, and the happy little boy in a blue t-shirt, each smiling warmly while holding cute colorful ceramic bowls of steaming golden noodles with chopsticks',
  },
  {
    id: 'u2_feelings_park',
    width: 1024,
    height: 768,
    seed: 8201,
    indoor: false,
    prompt:
      'a sunny green park meadow beside a sparkling pond and small wooden bridge, showing five distinct adorable 3D Chinese children spaced cleanly from left to right expressing five everyday feelings: far left a joyful little girl in a sunny yellow dress jumping happily with arms up; second from left a cute boy wrapped in a cozy sky-blue knitted scarf and winter beanie hugging himself feeling chilly; center a girl in a peach shirt fanning herself with a cute round hand fan feeling warm in the sunshine; fourth a hungry little boy patting his tummy while eyeing a big shiny red apple; far right a thirsty little girl happily drinking water from a cute blue water bottle',
  },
  {
    id: 'u3_school_classroom',
    width: 1024,
    height: 768,
    seed: 8301,
    indoor: true,
    prompt:
      'inside a bright sunlit warm wooden primary school classroom with big windows overlooking lush green park trees and a softly blurred green chalkboard behind. Three cute smiling 3D Chinese first-grade children stand happily behind a wide long wooden school desk in the foreground displaying six neat chunky colorful school items spaced cleanly from left to right across the tabletop: a plump cherry-red schoolbag on the left, a pastel purple zippered pencil case, a bright yellow wooden pencil, a wooden measuring ruler, a cute pink-and-white eraser, and an open colorful picture storybook on the right',
  },
  {
    id: 'u4_abilities_park',
    width: 1024,
    height: 768,
    seed: 8401,
    indoor: false,
    prompt:
      'a joyful sunlit park talent lawn beside lush green-and-gold trees, showing five distinct adorable 3D Chinese children spaced cleanly from left to right showcasing five fun talents: far left a cheerful girl singing happily into a cute pink handheld microphone; second from left a graceful girl twirling and dancing in a pastel lavender dress; center a calm little boy sitting on a tree stump reading an open colorful picture book; fourth a little artist girl in a yellow smock painting a bright flower on a small wooden easel; far right an energetic boy in a blue t-shirt jumping joyfully high into the air',
  },
  {
    id: 'u5_animals_park',
    width: 1024,
    height: 768,
    seed: 8501,
    indoor: false,
    prompt:
      'a dreamy sunlit green park with a charming small arched wooden bridge over a clear sparkling pond with lily pads and smooth river stones, where two smiling 3D Chinese children watch five adorable friendly cute pets spaced cleanly across the scene: on the left grass a chubby golden puppy dog wagging its tail happily; near the left side of the wooden bridge a fluffy ginger kitten sitting sweetly; perched right on top of the center wooden bridge railing a bright sky-blue little songbird; swimming visibly in the clear shimmering foreground pond water a vibrant orange goldfish; on the right mossy pond stones a cute friendly little green tortoise',
  },
  {
    id: 'u6_colours_garden',
    width: 1024,
    height: 768,
    seed: 8601,
    indoor: false,
    prompt:
      'a joyful sunlit park rainbow flower garden with a soft pastel rainbow arching in the blue sky above lush trees. Three happy 3D Chinese children stand cheerfully behind a long sunlit outdoor wooden art table displaying five big chunky colorful paint jars with matching floating balloons spaced cleanly from left to right: vibrant cherry red on the far left, bright sunshine yellow second, ocean sky blue in the center, emerald leaf green fourth, and snowy pure white with cute white daisies on the right',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs() {
  const args = process.argv.slice(2);
  let only = null;
  let force = false;
  for (const a of args) {
    if (a.startsWith('--only=')) {
      only = a.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a === '--force') {
      force = true;
    }
  }
  return { only, force };
}

async function generateFluxScene(spec) {
  const suffix = spec.indoor ? INDOOR_STYLE_SUFFIX : STYLE_SUFFIX;
  const fullPrompt = `${STYLE_PREFIX} ${spec.prompt}, ${suffix}`;

  const workflow = {
    '1': {
      class_type: 'CheckpointLoaderSimple',
      inputs: { ckpt_name: 'flux1-schnell-fp8.safetensors' },
    },
    '2': {
      class_type: 'CLIPTextEncode',
      inputs: { text: fullPrompt, clip: ['1', 1] },
    },
    '3': {
      class_type: 'CLIPTextEncode',
      inputs: { text: '', clip: ['1', 1] },
    },
    '4': {
      class_type: 'EmptySD3LatentImage',
      inputs: { width: spec.width, height: spec.height, batch_size: 1 },
    },
    '5': {
      class_type: 'KSampler',
      inputs: {
        seed: spec.seed,
        steps: 4,
        cfg: 1.0,
        sampler_name: 'euler',
        scheduler: 'simple',
        denoise: 1.0,
        model: ['1', 0],
        positive: ['2', 0],
        negative: ['3', 0],
        latent_image: ['4', 0],
      },
    },
    '6': {
      class_type: 'VAEDecode',
      inputs: { samples: ['5', 0], vae: ['1', 2] },
    },
    '7': {
      class_type: 'SaveImage',
      inputs: { filename_prefix: `oxford_3d_${spec.id}`, images: ['6', 0] },
    },
  };

  const enqueueRes = await fetch(`${COMFY_BASE}/prompt`, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: workflow, client_id: crypto.randomUUID() }),
  });
  if (!enqueueRes.ok) {
    throw new Error(`ComfyUI /prompt failed (${enqueueRes.status}): ${await enqueueRes.text()}`);
  }
  const { prompt_id: promptId } = await enqueueRes.json();

  const start = Date.now();
  while (Date.now() - start < 180_000) {
    await sleep(900);
    const hr = await fetch(`${COMFY_BASE}/history/${promptId}`, { headers: HEADERS });
    if (!hr.ok) continue;
    const hj = await hr.json();
    const entry = hj[promptId];
    if (!entry) continue;
    if (entry.status?.status_str === 'error') {
      throw new Error(`FLUX error for ${spec.id}: ${JSON.stringify(entry.status)}`);
    }
    for (const out of Object.values(entry.outputs || {})) {
      if (out.images?.length) {
        const img = out.images[0];
        const q = new URLSearchParams({
          filename: img.filename,
          subfolder: img.subfolder || '',
          type: img.type || 'output',
        });
        const vr = await fetch(`${COMFY_BASE}/view?${q}`, { headers: HEADERS });
        if (!vr.ok) throw new Error(`Download failed (${vr.status})`);
        return Buffer.from(await vr.arrayBuffer());
      }
    }
  }
  throw new Error(`Timeout generating ${spec.id}`);
}

async function main() {
  const opts = parseArgs();
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const targets = opts.only ? UNIFIED_SCENES.filter((s) => opts.only.includes(s.id)) : UNIFIED_SCENES;
  console.log(`[flux-3d] Unified 3D Storybook Scenes | Targets: ${targets.length}`);

  for (let i = 0; i < targets.length; i++) {
    const spec = targets[i];
    const rawPng = path.join(RAW_DIR, `${spec.id}.png`);
    if (!opts.force && fs.existsSync(rawPng) && fs.statSync(rawPng).size > 20_000) {
      console.log(`  [${i + 1}/${targets.length}] CACHED ${spec.id}`);
    } else {
      const t0 = Date.now();
      process.stdout.write(`  [${i + 1}/${targets.length}] GENERATING ${spec.id} (${spec.width}x${spec.height})... `);
      const buf = await generateFluxScene(spec);
      fs.writeFileSync(rawPng, buf);
      console.log(`OK (${((Date.now() - t0) / 1000).toFixed(1)}s, ${(buf.length / 1024).toFixed(0)} KB)`);
    }
  }

  execFileSync(
    'python',
    [
      '-c',
      `from pathlib import Path; from PIL import Image; raw=Path(r'${RAW_DIR}'); out=Path(r'${OUT_DIR}');
for f in raw.glob('*.png'):
    Image.open(f).convert('RGB').save(out / (f.stem + '.jpg'), format='JPEG', quality=90, optimize=True)
print('[flux-3d] Exported', len(list(out.glob('*.jpg'))), 'unified 3D scenes')`,
    ],
    { stdio: 'inherit' }
  );
}

main().catch((err) => {
  console.error('[flux-3d] ERROR:', err);
  process.exit(1);
});
