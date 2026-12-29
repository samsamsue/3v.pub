#!/usr/bin/env node
/**
 * Wan 2.2 TI2V 5B 风格锁定 图生视频 (I2V) 批量生成脚本
 * 直接以 FLUX.1 Schnell 生成的统一 3D 阳光绘本场景作为首帧 (start_image)，
 * 确保 100% 风格锁死在用户指定的 3D 阳光绘本美学，零赛璐珞漂移、零幻觉物体！
 *
 * 用法：
 *   node scripts/generate_videos.mjs --only=u1_family_garden
 *   node scripts/generate_videos.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SCENES_DIR = path.join(ROOT_DIR, 'public', 'assets', 'scenes');
const RAW_DIR = path.join(ROOT_DIR, '.asset-cache', 'wan22_i2v');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'assets', 'videos');

const COMFY_BASE = (process.env.COMFY_API_BASE || 'https://comfy.3v.pub/v1')
  .replace(/\/+$/, '')
  .replace(/\/v1$/i, '');
const API_KEY = process.env.COMFY_API_KEY || '';
const HEADERS = {
  'User-Agent': 'oxford-1a-wan22-i2v/2.0',
  ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
};

const NEGATIVE_PROMPT =
  '2d anime, cel shading, flat vector, harsh black outlines, extra people appearing, morphing faces, deformed hands, distorted limbs, flickering, blurry, low quality, text, watermark, subtitle, camera jump cut, sudden scene change';

const VIDEO_SPECS = [
  {
    id: 'u1_family_garden',
    sceneFile: 'u1_family_garden.jpg',
    seed: 9101,
    boomerang: true,
    prompt:
      'Gentle peaceful alive motion in this exact 3D Pixar-style sunlit park scene: warm golden sunbeams softly shimmer, green and golden tree leaves sway lightly in a gentle breeze, a few golden leaves drift slowly downward, the pond water ripples softly, and the smiling 3D family characters blink warmly, breathe gently and wave their hands subtly in place. Locked steady camera, zero style change, keep exact characters and outfits.',
  },
  {
    id: 'u1_pot_cook',
    sceneFile: 'u1_pot_cook.jpg',
    seed: 9102,
    boomerang: false,
    prompt:
      'Magical joyful motion in this exact 3D Pixar-style sunlit kitchen scene: the glowing copper magic pot in the center bubbles warmly as soft fluffy white steam and golden sparkles swirl upward, delicious golden curly noodles rise and wiggle playfully out of the pot, grandma smiles and nods warmly, and the little boy claps his hands happily in delight. Locked steady camera, zero style change.',
  },
  {
    id: 'u1_pot_overflow',
    sceneFile: 'u1_pot_overflow.jpg',
    seed: 9103,
    boomerang: false,
    prompt:
      'Playful lively comedy motion in this exact 3D Pixar-style sunlit kitchen scene: the copper magic pot in the center bubbles energetically as bouncy mounds of golden curly noodles and puffs of bright warm steam spill and tumble playfully over the rim across the wooden table, grandpa rocks back with comical surprised laughter, and the little boy waves both hands enthusiastically. Locked steady camera, zero style change.',
  },
  {
    id: 'u1_pot_dinner',
    sceneFile: 'u1_pot_dinner.jpg',
    seed: 9104,
    boomerang: true,
    prompt:
      'Heartwarming peaceful motion in this exact 3D Pixar-style sunlit kitchen scene: gentle wisps of warm steam curl softly upward from the ceramic noodle bowls and copper pot, golden sunlight dust motes float slowly in the sunbeams, and grandma, grandpa and the little boy smile warmly, blink and nod happily together around the table. Locked steady camera, zero style change.',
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

async function uploadStartImage(localPath, uploadName) {
  const buf = fs.readFileSync(localPath);
  const form = new FormData();
  form.append('image', new Blob([buf], { type: 'image/jpeg' }), uploadName);
  form.append('overwrite', 'true');
  const res = await fetch(`${COMFY_BASE}/upload/image`, {
    method: 'POST',
    headers: HEADERS,
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Upload failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.name || uploadName;
}

async function generateI2V(spec) {
  const localScene = path.join(SCENES_DIR, spec.sceneFile);
  if (!fs.existsSync(localScene)) {
    throw new Error(`Missing start scene: ${localScene}`);
  }

  const uploadedName = await uploadStartImage(localScene, `oxford_3d_start_${spec.id}.jpg`);

  const workflow = {
    '1': {
      class_type: 'UNETLoader',
      inputs: { unet_name: 'wan2.2_ti2v_5B_fp16.safetensors', weight_dtype: 'default' },
    },
    '2': {
      class_type: 'ModelSamplingSD3',
      inputs: { model: ['1', 0], shift: 6.0 },
    },
    '3': {
      class_type: 'CLIPLoader',
      inputs: { clip_name: 'umt5_xxl_fp8_e4m3fn_scaled.safetensors', type: 'wan' },
    },
    '4': {
      class_type: 'VAELoader',
      inputs: { vae_name: 'wan2.2_vae.safetensors' },
    },
    '5': {
      class_type: 'LoadImage',
      inputs: { image: uploadedName },
    },
    '6': {
      class_type: 'CLIPTextEncode',
      inputs: { text: spec.prompt, clip: ['3', 0] },
    },
    '7': {
      class_type: 'CLIPTextEncode',
      inputs: { text: NEGATIVE_PROMPT, clip: ['3', 0] },
    },
    '8': {
      class_type: 'Wan22ImageToVideoLatent',
      inputs: {
        vae: ['4', 0],
        width: 768,
        height: 448,
        length: 41,
        batch_size: 1,
        start_image: ['5', 0],
      },
    },
    '9': {
      class_type: 'KSampler',
      inputs: {
        seed: spec.seed,
        steps: 18,
        cfg: 4.0,
        sampler_name: 'uni_pc',
        scheduler: 'simple',
        denoise: 1.0,
        model: ['2', 0],
        positive: ['6', 0],
        negative: ['7', 0],
        latent_image: ['8', 0],
      },
    },
    '10': {
      class_type: 'VAEDecode',
      inputs: { samples: ['9', 0], vae: ['4', 0] },
    },
    '11': {
      class_type: 'SaveWEBM',
      inputs: {
        images: ['10', 0],
        filename_prefix: `oxford_3d_i2v_${spec.id}`,
        codec: 'vp9',
        fps: 16.0,
        crf: 26.0,
      },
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
  while (Date.now() - start < 300_000) {
    await sleep(1500);
    const hr = await fetch(`${COMFY_BASE}/history/${promptId}`, { headers: HEADERS });
    if (!hr.ok) continue;
    const hj = await hr.json();
    const entry = hj[promptId];
    if (!entry) continue;
    if (entry.status?.status_str === 'error') {
      throw new Error(`Wan 2.2 error for ${spec.id}: ${JSON.stringify(entry.status)}`);
    }
    for (const out of Object.values(entry.outputs || {})) {
      const files = out.images || out.videos || out.gifs || [];
      if (files.length) {
        const f = files[0];
        const q = new URLSearchParams({
          filename: f.filename,
          subfolder: f.subfolder || '',
          type: f.type || 'output',
        });
        const vr = await fetch(`${COMFY_BASE}/view?${q}`, { headers: HEADERS });
        if (!vr.ok) throw new Error(`Download failed (${vr.status})`);
        return Buffer.from(await vr.arrayBuffer());
      }
    }
  }
  throw new Error(`Timeout generating video ${spec.id}`);
}

function transcodeToMp4(webmPath, mp4Path, boomerang) {
  const args = ['-y', '-i', webmPath];
  if (boomerang) {
    args.push(
      '-filter_complex',
      '[0:v]split[fwd][rev0];[rev0]reverse[rev];[fwd][rev]concat=n=2:v=1:a=0,format=yuv420p[v]',
      '-map',
      '[v]'
    );
  } else {
    args.push('-vf', 'format=yuv420p');
  }
  args.push(
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '22',
    '-movflags',
    '+faststart',
    '-an',
    mp4Path
  );
  execFileSync('ffmpeg', args, { stdio: 'pipe' });
}

async function main() {
  const opts = parseArgs();
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Unload FLUX before loading Wan 2.2 so 24GB L4 VRAM stays clean
  await fetch(`${COMFY_BASE}/free`, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ unload_models: true, free_memory: true }),
  }).catch(() => {});

  const targets = opts.only ? VIDEO_SPECS.filter((s) => opts.only.includes(s.id)) : VIDEO_SPECS;
  console.log(`[wan2.2-i2v] Style-Locked 3D Animated Clips | Targets: ${targets.length}`);

  for (let i = 0; i < targets.length; i++) {
    const spec = targets[i];
    const rawWebm = path.join(RAW_DIR, `${spec.id}.webm`);
    const outMp4 = path.join(OUT_DIR, `${spec.id}.mp4`);

    if (!opts.force && fs.existsSync(rawWebm) && fs.statSync(rawWebm).size > 30_000) {
      console.log(`  [${i + 1}/${targets.length}] CACHED ${spec.id}`);
    } else {
      const t0 = Date.now();
      process.stdout.write(`  [${i + 1}/${targets.length}] GENERATING ${spec.id} (I2V 768x448)... `);
      const buf = await generateI2V(spec);
      fs.writeFileSync(rawWebm, buf);
      console.log(`OK (${((Date.now() - t0) / 1000).toFixed(1)}s, ${(buf.length / 1024).toFixed(0)} KB)`);
    }

    transcodeToMp4(rawWebm, outMp4, spec.boomerang);
    const kb = (fs.statSync(outMp4).size / 1024).toFixed(0);
    console.log(`      -> transcoded ${spec.id}.mp4 (${kb} KB, boomerang=${spec.boomerang})`);
  }
}

main().catch((err) => {
  console.error('[wan2.2-i2v] ERROR:', err);
  process.exit(1);
});
