#!/usr/bin/env python3
"""
Generate BRIGHT, COZY, CUTE pastel-daylight 2.5D claymation scenes & chibi figurines
strictly matching the user's 《伏魔记》 concept art aesthetic (zero dark shadows, zero creepy realism!)
via https://comfy.3v.pub
"""
import argparse
import json
import time
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

BASE = "https://comfy.3v.pub"
HEADERS = {"User-Agent": "fumo-clay-pastel/3.0 (curl/8.0)", "Content-Type": "application/json"}

BRIGHT_SCENE_STYLE = (
    "stylized cute 2.5D isometric claymation RPG game art like Animal Crossing and Zelda Links Awakening, "
    "bright airy morning daylight, soft pastel warm diffused illumination, very soft light shadows with zero dark black shadows, "
    "smooth matte pastel polymer clay texture, cheerful cozy Chinese xianxia fairytale village aesthetic, "
    "pale warm cream misty mountains in distant background, light cream plaster walls, soft sage-green grass, "
    "gentle pale sky-blue stream, warm sandstone cobble paths, pink peach trees and jade bamboo, "
    "strictly NO characters, NO people, NO monsters, NO text, NO letters, NO UI, NO buttons, NO minimap"
)

BRIGHT_CHIBI_STYLE = (
    "cute 2.5-head-tall chibi claymation game figurine like Pop Mart and Nintendo toy clay art, "
    "bright soft even daylight studio lighting, zero harsh dark shadows, adorable big sparkling dark eyes, "
    "rosy cheeks, cheerful friendly expression, smooth pastel matte polymer clay finish, soft rounded chunky proportions, "
    "strictly NO floor, NO cast shadow on ground, NO props on ground, NO text, NO watermark"
)

JOBS = {
    "bright_village_1": (
        1536,
        960,
        9101,
        "wide 35 degree three-quarter elevated 2.5D RPG game map of a bright sunny Chinese xianxia clay village: "
        "pale misty mountain peaks and warm creamy daylight sky along the very top edge, cozy traditional Chinese "
        "courtyard houses with cream plaster walls and warm terracotta and soft grey clay tile roofs on the left, "
        "cute green peach trees with tiny pink peaches, wooden courtyard gate with two small red paper lanterns, "
        "wide spacious warm beige cobblestone village square in the center and lower right, a gentle curved wooden "
        "footbridge crossing a clear pale blue clay stream in the lower left beside jade bamboo stalks, rocky terraced "
        "grassy hill with stone steps rising on the upper right, " + BRIGHT_SCENE_STYLE,
    ),
    "bright_village_2": (
        1536,
        960,
        9202,
        "cheerful 40 degree three-quarter isometric 2.5D claymation RPG town map of a sunlit ancient Chinese bamboo "
        "and peach-blossom village: bright pastel morning haze with distant pale green mountain silhouettes at top, "
        "charming cream-walled Chinese courtyard cottages with light terracotta and slate clay roofs arranged on the "
        "upper-left and upper-center, blooming peach trees with pink fruit, wide open flat sandy-beige stone-paved "
        "village plaza and gently winding cobble roads in the center, a cute wooden arch bridge crossing a crystal "
        "light-blue stream on the bottom-left with rounded pebbles and jade bamboo, soft grassy hill steps leading "
        "east on the right side, " + BRIGHT_SCENE_STYLE,
    ),
    "bright_liu_front": (
        768,
        768,
        9301,
        "isolated single character centered with generous margin on pure solid flat #00FF00 bright chroma green background, "
        "adorable chibi young Chinese swordsman boy Liu Qingfeng, black topknot hair with bright red cloth headband and "
        "flowing headband tails, sky-blue and white Chinese martial robe with crimson waist belt, wooden sword strapped "
        "on back, cute warm smile, standing 3/4 front view full body, " + BRIGHT_CHIBI_STYLE,
    ),
    "bright_liu_back": (
        768,
        768,
        9302,
        "isolated single character centered with generous margin on pure solid flat #00FF00 bright chroma green background, "
        "adorable chibi young Chinese swordsman boy Liu Qingfeng seen from behind in 3/4 back view, black topknot hair "
        "with red cloth headband tails, sky-blue and white martial robe, sword strapped diagonally on back, full body, " + BRIGHT_CHIBI_STYLE,
    ),
    "bright_liu_attack": (
        768,
        768,
        9303,
        "isolated single character centered with generous margin on pure solid flat #00FF00 bright chroma green background, "
        "adorable chibi young Chinese swordsman boy Liu Qingfeng in cute energetic sword-swing pose facing right, "
        "black topknot with red headband, sky-blue and white martial robe, holding shining toy-like bronze sword forward, full body, " + BRIGHT_CHIBI_STYLE,
    ),
    "bright_imp": (
        768,
        768,
        9401,
        "isolated single monster centered with generous margin on pure solid flat #FFFFFF pure white studio background, "
        "adorable playful plump pastel-green chibi goblin imp monster with cute big pointed ears, goofy friendly grin, "
        "big shiny eyes, wearing little brown cloth loincloth, standing 3/4 view facing left, " + BRIGHT_CHIBI_STYLE,
    ),
    "bright_golem": (
        768,
        768,
        9402,
        "isolated single monster centered with generous margin on pure solid flat #FFFFFF pure white studio background, "
        "adorable chunky chibi sculpted light-grey clay stone golem toy monster with rounded pebble arms, tiny bright "
        "green moss patches on shoulders, cute glowing warm yellow eyes, standing 3/4 view facing left, " + BRIGHT_CHIBI_STYLE,
    ),
    "bright_ghost": (
        768,
        768,
        9403,
        "isolated single monster centered with generous margin on pure solid flat #FFFFFF pure white studio background, "
        "adorable tiny cute floating pastel sky-cyan chibi clay ghost spirit with round squishy head, big shiny black "
        "kawaii eyes, tiny stubby arms and curly ghost tail, friendly playful look facing left, " + BRIGHT_CHIBI_STYLE,
    ),
}


def run_job(name: str, w: int, h: int, seed: int, prompt: str, out_dir: Path):
    out_file = out_dir / f"{name}.png"
    wf = {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "flux1-schnell-fp8.safetensors"}},
        "2": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["1", 1]}},
        "3": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "text": "dark, scary, horror, creepy, heavy black shadows, night, dusk, realistic photo, gritty, dirty, text, watermark, ui",
                "clip": ["1", 1],
            },
        },
        "4": {"class_type": "EmptySD3LatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "5": {
            "class_type": "KSampler",
            "inputs": {
                "seed": seed,
                "steps": 4,
                "cfg": 1.0,
                "sampler_name": "euler",
                "scheduler": "simple",
                "denoise": 1.0,
                "model": ["1", 0],
                "positive": ["2", 0],
                "negative": ["3", 0],
                "latent_image": ["4", 0],
            },
        },
        "6": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
        "7": {"class_type": "SaveImage", "inputs": {"filename_prefix": f"fumo_{name}", "images": ["6", 0]}},
    }
    t0 = time.time()
    req = urllib.request.Request(
        f"{BASE}/prompt",
        data=json.dumps({"prompt": wf, "client_id": str(uuid.uuid4())}).encode(),
        headers=HEADERS,
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        pid = json.loads(r.read().decode())["prompt_id"]
    while True:
        time.sleep(1.2)
        hreq = urllib.request.Request(f"{BASE}/history/{pid}", headers={"User-Agent": HEADERS["User-Agent"]})
        with urllib.request.urlopen(hreq, timeout=20) as hr:
            hj = json.loads(hr.read().decode())
        if pid in hj:
            img_info = list(hj[pid]["outputs"].values())[0]["images"][0]
            q = urllib.parse.urlencode(
                {
                    "filename": img_info["filename"],
                    "subfolder": img_info.get("subfolder", ""),
                    "type": img_info.get("type", "output"),
                }
            )
            vreq = urllib.request.Request(f"{BASE}/view?{q}", headers={"User-Agent": HEADERS["User-Agent"]})
            with urllib.request.urlopen(vreq, timeout=30) as vr:
                out_file.write_bytes(vr.read())
            print(f"DONE {name} ({time.time() - t0:.1f}s)", flush=True)
            break


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--keys",
        default="bright_village_1,bright_village_2,bright_liu_front,bright_liu_back,bright_liu_attack,bright_imp,bright_golem,bright_ghost",
    )
    args = parser.parse_args()
    out_dir = Path(__file__).resolve().parent.parent / ".asset-cache" / "concept_v2"
    out_dir.mkdir(parents=True, exist_ok=True)
    for k in [x.strip() for x in args.keys.split(",") if x.strip()]:
        w, h, seed, prompt = JOBS[k]
        run_job(k, w, h, seed, prompt, out_dir)


if __name__ == "__main__":
    main()
