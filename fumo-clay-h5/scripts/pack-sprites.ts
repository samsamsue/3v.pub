/**
 * 《伏魔记》精灵图集打包与抠图入口脚本
 * 调用 scripts/matte_and_pack.py 执行去背景、去白边、脚底对齐与 PixiJS 图集 JSON 生成。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ASSET_MANIFEST } from './asset-manifest.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const CACHE_DIR = path.join(ROOT_DIR, '.asset-cache');
const MANIFEST_JSON = path.join(CACHE_DIR, 'manifest.json');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.writeFileSync(MANIFEST_JSON, JSON.stringify(ASSET_MANIFEST, null, 2), 'utf-8');

execFileSync(
  'python',
  [
    path.join(ROOT_DIR, 'scripts', 'matte_and_pack.py'),
    '--root',
    ROOT_DIR,
    '--manifest-json',
    MANIFEST_JSON,
  ],
  {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  }
);
