/**
 * 《伏魔记》2.5D 粘土风自动化生图脚本
 * 支持环境变量配置：
 *   COMFY_API_BASE=https://comfy.3v.pub/v1
 *   COMFY_API_KEY=（可选）
 *   COMFY_MODEL=flux1-schnell-fp8.safetensors（默认自动探测）
 *
 * 用法：
 *   npx tsx scripts/generate-assets.ts --mode=preview
 *   npx tsx scripts/generate-assets.ts --mode=all
 *   npx tsx scripts/generate-assets.ts --only=village_ground,hero_liu_front --force
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ASSET_MANIFEST, buildFinalPrompt, type AssetSpec } from './asset-manifest.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const CACHE_RAW_DIR = path.join(ROOT_DIR, '.asset-cache', 'raw');
const PUBLIC_ASSETS_DIR = path.join(ROOT_DIR, 'public', 'assets');

// Lightweight .env loader (no extra dependency needed)
function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile();

const RAW_API_BASE = (process.env.COMFY_API_BASE || 'https://comfy.3v.pub/v1').replace(/\/+$/, '');
const COMFY_NATIVE_BASE = RAW_API_BASE.replace(/\/v1$/i, '');
const API_KEY = process.env.COMFY_API_KEY || '';
const DEFAULT_MODEL = process.env.COMFY_MODEL || 'flux1-schnell-fp8.safetensors';

const DEFAULT_HEADERS: Record<string, string> = {
  'User-Agent': 'fumo-clay-asset-pipeline/1.0 (curl/8.0)',
  ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
};

interface CliOptions {
  mode: 'preview' | 'all';
  only: string[] | null;
  force: boolean;
  skipPack: boolean;
}

function parseArgs(): CliOptions {
  const args = process.argv.slice(2);
  let mode: 'preview' | 'all' = 'preview';
  let only: string[] | null = null;
  let force = false;
  let skipPack = false;

  for (const a of args) {
    if (a.startsWith('--mode=')) {
      const m = a.slice('--mode='.length);
      if (m === 'preview' || m === 'all') mode = m;
    } else if (a.startsWith('--only=')) {
      only = a
        .slice('--only='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (a === '--force') {
      force = true;
    } else if (a === '--skip-pack') {
      skipPack = true;
    }
  }
  return { mode, only, force, skipPack };
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function detectApiProtocol(): Promise<'comfy_native' | 'openai_images'> {
  // Prefer OpenAI-compatible /v1/images/generations if available, otherwise native ComfyUI /prompt
  try {
    const res = await fetch(`${COMFY_NATIVE_BASE}/system_stats`, {
      headers: DEFAULT_HEADERS,
    });
    if (res.ok) return 'comfy_native';
  } catch {
    // fallback check
  }
  return 'openai_images';
}

function buildFluxSchnellWorkflow(spec: AssetSpec, finalPrompt: string, modelName: string) {
  // Round dimensions to multiple of 16 for Flux SD3 latent
  const width = Math.max(256, Math.round(spec.width / 16) * 16);
  const height = Math.max(256, Math.round(spec.height / 16) * 16);

  return {
    '1': {
      class_type: 'CheckpointLoaderSimple',
      inputs: {
        ckpt_name: modelName,
      },
    },
    '2': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: finalPrompt,
        clip: ['1', 1],
      },
    },
    '3': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: 'text, watermark, signature, ui buttons, health bar, blurry, low quality, photorealistic photo, flat 2d vector, deformed, multiple copies, collage, split screen',
        clip: ['1', 1],
      },
    },
    '4': {
      class_type: 'EmptySD3LatentImage',
      inputs: {
        width,
        height,
        batch_size: 1,
      },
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
      inputs: {
        samples: ['5', 0],
        vae: ['1', 2],
      },
    },
    '7': {
      class_type: 'SaveImage',
      inputs: {
        filename_prefix: `fumo_${spec.id}`,
        images: ['6', 0],
      },
    },
  };
}

async function generateViaComfyNative(spec: AssetSpec, finalPrompt: string): Promise<Buffer> {
  const clientId = crypto.randomUUID();
  const workflow = buildFluxSchnellWorkflow(spec, finalPrompt, DEFAULT_MODEL);

  const enqueueRes = await fetch(`${COMFY_NATIVE_BASE}/prompt`, {
    method: 'POST',
    headers: {
      ...DEFAULT_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt: workflow, client_id: clientId }),
  });

  if (!enqueueRes.ok) {
    const errText = await enqueueRes.text();
    throw new Error(`ComfyUI /prompt failed (${enqueueRes.status}): ${errText}`);
  }

  const enqueueData = (await enqueueRes.json()) as { prompt_id: string };
  const promptId = enqueueData.prompt_id;

  // Poll /history/{prompt_id} (allow up to 7 min for first checkpoint cold-load)
  const start = Date.now();
  while (Date.now() - start < 420_000) {
    await sleep(1200);
    const histRes = await fetch(`${COMFY_NATIVE_BASE}/history/${promptId}`, {
      headers: DEFAULT_HEADERS,
    });
    if (!histRes.ok) continue;
    const histJson = (await histRes.json()) as Record<
      string,
      {
        status?: { status_str?: string; completed?: boolean };
        outputs?: Record<string, { images?: Array<{ filename: string; subfolder: string; type: string }> }>;
      }
    >;

    const entry = histJson[promptId];
    if (!entry) continue;

    if (entry.status?.status_str === 'error') {
      throw new Error(`ComfyUI execution error for ${spec.id}: ${JSON.stringify(entry.status)}`);
    }

    const outputs = entry.outputs || {};
    for (const nodeOut of Object.values(outputs)) {
      if (nodeOut.images && nodeOut.images.length > 0) {
        const imgInfo = nodeOut.images[0];
        const q = new URLSearchParams({
          filename: imgInfo.filename,
          subfolder: imgInfo.subfolder || '',
          type: imgInfo.type || 'output',
        });
        const imgRes = await fetch(`${COMFY_NATIVE_BASE}/view?${q.toString()}`, {
          headers: DEFAULT_HEADERS,
        });
        if (!imgRes.ok) {
          throw new Error(`ComfyUI /view failed (${imgRes.status}) for ${imgInfo.filename}`);
        }
        return Buffer.from(await imgRes.arrayBuffer());
      }
    }
  }

  throw new Error(`Timed out waiting for ComfyUI job ${promptId} (${spec.id})`);
}

async function generateViaOpenAIImages(spec: AssetSpec, finalPrompt: string): Promise<Buffer> {
  const res = await fetch(`${RAW_API_BASE}/images/generations`, {
    method: 'POST',
    headers: {
      ...DEFAULT_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      prompt: finalPrompt,
      size: `${spec.width}x${spec.height}`,
      response_format: 'b64_json',
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI images API failed (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as { data: Array<{ b64_json?: string; url?: string }> };
  const first = data.data?.[0];
  if (first?.b64_json) {
    return Buffer.from(first.b64_json, 'base64');
  }
  if (first?.url) {
    const imgRes = await fetch(first.url, { headers: DEFAULT_HEADERS });
    return Buffer.from(await imgRes.arrayBuffer());
  }
  throw new Error(`No image payload returned for ${spec.id}`);
}

function getRawCachePath(spec: AssetSpec): string {
  return path.join(CACHE_RAW_DIR, `${spec.id}.png`);
}

async function main() {
  const opts = parseArgs();
  fs.mkdirSync(CACHE_RAW_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_ASSETS_DIR, { recursive: true });

  const targets = ASSET_MANIFEST.filter((item) => {
    if (opts.only) return opts.only.includes(item.id);
    if (opts.mode === 'preview') return Boolean(item.previewGate);
    return true;
  });

  console.log(`[fumo-assets] API Base: ${RAW_API_BASE} (native: ${COMFY_NATIVE_BASE})`);
  console.log(`[fumo-assets] Model: ${DEFAULT_MODEL}`);
  console.log(`[fumo-assets] Mode: ${opts.mode}, Assets to process: ${targets.length}`);

  const protocol = await detectApiProtocol();
  console.log(`[fumo-assets] Detected protocol: ${protocol}`);

  let generated = 0;
  let cached = 0;

  for (let i = 0; i < targets.length; i++) {
    const spec = targets[i];
    const cacheFile = getRawCachePath(spec);

    if (!opts.force && fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 2000) {
      console.log(`  [${i + 1}/${targets.length}] CACHED ${spec.id}`);
      cached++;
      continue;
    }

    const prompt = buildFinalPrompt(spec);
    const t0 = Date.now();
    process.stdout.write(`  [${i + 1}/${targets.length}] GENERATING ${spec.id} (${spec.width}x${spec.height})... `);

    const buf =
      protocol === 'comfy_native'
        ? await generateViaComfyNative(spec, prompt)
        : await generateViaOpenAIImages(spec, prompt);

    fs.writeFileSync(cacheFile, buf);
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`DONE (${sec}s, ${(buf.length / 1024).toFixed(0)} KB)`);
    generated++;
  }

  console.log(`[fumo-assets] Generation summary: ${generated} generated, ${cached} cached.`);

  if (!opts.skipPack) {
    console.log('[fumo-assets] Running matte & sprite-sheet packer...');
    execFileSync('npx', ['tsx', path.join(ROOT_DIR, 'scripts', 'pack-sprites.ts'), `--mode=${opts.mode}`], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      shell: true,
    });
  }
}

main().catch((err) => {
  console.error('[fumo-assets] FATAL:', err);
  process.exit(1);
});
