#!/usr/bin/env node
/**
 * Wan 2.2 14B I2V (High-Noise + Low-Noise Dual-MoE) + LightX2V 4-Step LoRA
 * 4:3 (832x624) 风格锁死高清图生视频脚本 — 零比例裁剪、五官稳固、动作丝滑！
 *
 * 用法：
 *   node scripts/generate_videos_14b.mjs --only=u1_pot_cook
 *   node scripts/generate_videos_14b.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SCENES_DIR = path.join(ROOT_DIR, 'public', 'assets', 'scenes');
const RAW_DIR = path.join(ROOT_DIR, '.asset-cache', 'wan22_14b_i2v');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'assets', 'videos');

const COMFY_BASE = (process.env.COMFY_API_BASE || 'https://comfy.3v.pub/v1')
  .replace(/\/+$/, '')
  .replace(/\/v1$/i, '');
const API_KEY = process.env.COMFY_API_KEY || '';
const HEADERS = {
  'User-Agent': 'oxford-1a-wan22-14b/1.0',
  ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
};

const NEGATIVE_PROMPT =
  'morphing face, distorted eyes, deformed hands, extra fingers, twitching, flickering, blurry, low quality, 2d anime, cel shading, harsh black outlines, extra people appearing, text, watermark, camera cut, sudden zoom';

export const VIDEO_SPECS_14B = [
  {
    id: 'u1_pot_cook',
    sceneFile: 'u1_pot_cook.jpg',
    seed: 14202,
    width: 832,
    height: 624,
    length: 49,
    boomerang: false,
    prompt:
      'Peaceful high-definition 3D Pixar animated film shot with locked steady camera, calm characters and lively magical environment: in the center of the warm sunlit wooden table, soft fluffy white steam curls gently upward from the glowing copper magic pot, golden curly noodles gently rise and sway softly above the pot, and tiny warm golden sparkles and dust motes drift slowly through the diagonal window sunbeams. Grandma on the left and the little boy on the right stay calm and steady in place, holding their exact gentle warm smiles and natural eyes with only subtle relaxed breathing. Crisp sharp 3D textures, rock-solid faces, zero morphing.',
  },
  {
    id: 'u1_family_garden',
    sceneFile: 'u1_family_garden.jpg',
    seed: 14101,
    width: 832,
    height: 624,
    length: 49,
    boomerang: false,
    prompt:
      'Peaceful high-definition 3D Pixar animated film shot with locked steady camera, calm characters and lively sunlit nature: warm golden Tyndall sunbeams shimmer gently, green and golden tree leaves sway softly in a light breeze, a few golden leaves drift slowly downward, and foreground white daisies nod lightly. The six smiling 3D family members stay calm and steady in place with subtle relaxed breathing and warm natural smiles. Crisp sharp faces, zero morphing.',
  },
  {
    id: 'u1_pot_overflow',
    sceneFile: 'u1_pot_overflow.jpg',
    seed: 14203,
    width: 832,
    height: 624,
    length: 49,
    boomerang: false,
    prompt:
      'Crisp 3D Pixar animated film shot with locked steady camera, calm steady characters and lively magical pot: in the center of the wooden table, warm white steam puffs gently upward and golden curly noodles bubble and shift playfully around the overflowing copper pot while sunlit dust motes shimmer in the warm morning beams. Grandpa on the left and the boy on the right keep their exact joyful surprised expressions steady with only subtle gentle breathing. Crisp sharp 3D faces and hands, zero morphing.',
  },
  {
    id: 'u1_pot_dinner',
    sceneFile: 'u1_pot_dinner.jpg',
    seed: 14204,
    width: 832,
    height: 624,
    length: 49,
    boomerang: false,
    prompt:
      'Heartwarming crisp 3D Pixar animated film shot with locked steady camera, calm characters and cozy living atmosphere: soft wisps of warm steam curl smoothly upward from the ceramic noodle bowls and copper pot, and tiny golden dust motes float slowly in the diagonal window sunbeams. Grandma, grandpa and the little boy keep their exact warm happy smiles steady around the table with subtle natural breathing. Crisp sharp 3D faces, zero distortion.',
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

async function generate14B(spec) {
  const localScene = path.join(SCENES_DIR, spec.sceneFile);
  if (!fs.existsSync(localScene)) {
    throw new Error(`Missing start scene: ${localScene}`);
  }

  const uploadedName = await uploadStartImage(localScene, `oxford_14b_start_${spec.id}.jpg`);

  // Option 1 Tuned Wan 2.2 14B I2V Dual-MoE + LightX2V (0.80 strength, 8 steps total):
  // Stage 1 (High-Noise): steps 0 -> 3 of 8, cfg 1.0, euler/simple, shift 5.0
  // Stage 2 (Low-Noise):  steps 3 -> 8 of 8, cfg 1.0, euler/simple, shift 5.0
  const workflow = {
    '1': {
      class_type: 'UNETLoader',
      inputs: { unet_name: 'wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors', weight_dtype: 'default' },
    },
    '2': {
      class_type: 'LoraLoaderModelOnly',
      inputs: {
        model: ['1', 0],
        lora_name: 'wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors',
        strength_model: 0.8,
      },
    },
    '3': {
      class_type: 'ModelSamplingSD3',
      inputs: { model: ['2', 0], shift: 5.0 },
    },
    '4': {
      class_type: 'UNETLoader',
      inputs: { unet_name: 'wan2.2_i2v_low_noise_14B_fp8_scaled.safetensors', weight_dtype: 'default' },
    },
    '5': {
      class_type: 'LoraLoaderModelOnly',
      inputs: {
        model: ['4', 0],
        lora_name: 'wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors',
        strength_model: 0.8,
      },
    },
    '6': {
      class_type: 'ModelSamplingSD3',
      inputs: { model: ['5', 0], shift: 5.0 },
    },
    '7': {
      class_type: 'CLIPLoader',
      inputs: { clip_name: 'umt5_xxl_fp8_e4m3fn_scaled.safetensors', type: 'wan', device: 'default' },
    },
    '8': {
      class_type: 'VAELoader',
      inputs: { vae_name: 'wan_2.1_vae.safetensors' },
    },
    '9': {
      class_type: 'LoadImage',
      inputs: { image: uploadedName },
    },
    '10': {
      class_type: 'CLIPTextEncode',
      inputs: { text: spec.prompt, clip: ['7', 0] },
    },
    '11': {
      class_type: 'CLIPTextEncode',
      inputs: { text: NEGATIVE_PROMPT, clip: ['7', 0] },
    },
    '12': {
      class_type: 'WanImageToVideo',
      inputs: {
        positive: ['10', 0],
        negative: ['11', 0],
        vae: ['8', 0],
        width: spec.width,
        height: spec.height,
        length: spec.length,
        batch_size: 1,
        start_image: ['9', 0],
      },
    },
    '13': {
      class_type: 'KSamplerAdvanced',
      inputs: {
        model: ['3', 0],
        add_noise: 'enable',
        noise_seed: spec.seed,
        steps: 8,
        cfg: 1.0,
        sampler_name: 'euler',
        scheduler: 'simple',
        positive: ['12', 0],
        negative: ['12', 1],
        latent_image: ['12', 2],
        start_at_step: 0,
        end_at_step: 3,
        return_with_leftover_noise: 'enable',
      },
    },
    '14': {
      class_type: 'KSamplerAdvanced',
      inputs: {
        model: ['6', 0],
        add_noise: 'disable',
        noise_seed: spec.seed,
        steps: 8,
        cfg: 1.0,
        sampler_name: 'euler',
        scheduler: 'simple',
        positive: ['12', 0],
        negative: ['12', 1],
        latent_image: ['13', 0],
        start_at_step: 3,
        end_at_step: 8,
        return_with_leftover_noise: 'disable',
      },
    },
    '15': {
      class_type: 'VAEDecode',
      inputs: { samples: ['14', 0], vae: ['8', 0] },
    },
    '16': {
      class_type: 'SaveWEBM',
      inputs: {
        images: ['15', 0],
        filename_prefix: `oxford_14b_${spec.id}`,
        codec: 'vp9',
        fps: 16.0,
        crf: 22.0,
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
  while (Date.now() - start < 480_000) {
    await sleep(1500);
    const hr = await fetch(`${COMFY_BASE}/history/${promptId}`, { headers: HEADERS });
    if (!hr.ok) continue;
    const hj = await hr.json();
    const entry = hj[promptId];
    if (!entry) continue;
    if (entry.status?.status_str === 'error') {
      throw new Error(`Wan 2.2 14B error for ${spec.id}: ${JSON.stringify(entry.status)}`);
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
  throw new Error(`Timeout generating 14B video ${spec.id}`);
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
    '20',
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

  // Free previous models from 24GB L4 before loading Wan 2.2 14B MoE
  await fetch(`${COMFY_BASE}/free`, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ unload_models: true, free_memory: true }),
  }).catch(() => {});

  const targets = opts.only ? VIDEO_SPECS_14B.filter((s) => opts.only.includes(s.id)) : VIDEO_SPECS_14B;
  console.log(`[wan2.2-14b] Dual-MoE LightX2V 4-Step I2V (832x624 4:3) | Targets: ${targets.length}`);

  for (let i = 0; i < targets.length; i++) {
    const spec = targets[i];
    const rawWebm = path.join(RAW_DIR, `${spec.id}.webm`);
    const outMp4 = path.join(OUT_DIR, `${spec.id}.mp4`);

    if (!opts.force && fs.existsSync(rawWebm) && fs.statSync(rawWebm).size > 30_000) {
      console.log(`  [${i + 1}/${targets.length}] CACHED ${spec.id}`);
    } else {
      const t0 = Date.now();
      process.stdout.write(`  [${i + 1}/${targets.length}] GENERATING ${spec.id} (${spec.width}x${spec.height}, ${spec.length}f)... `);
      const buf = await generate14B(spec);
      fs.writeFileSync(rawWebm, buf);
      console.log(`OK (${((Date.now() - t0) / 1000).toFixed(1)}s, ${(buf.length / 1024).toFixed(0)} KB)`);
    }

    transcodeToMp4(rawWebm, outMp4, spec.boomerang);
    const kb = (fs.statSync(outMp4).size / 1024).toFixed(0);
    console.log(`      -> transcoded ${spec.id}.mp4 (${kb} KB, boomerang=${spec.boomerang})`);
  }
}

main().catch((err) => {
  console.error('[wan2.2-14b] ERROR:', err);
  process.exit(1);
});
