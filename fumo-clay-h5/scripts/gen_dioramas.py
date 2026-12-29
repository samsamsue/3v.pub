#!/usr/bin/env python3
"""
Generate high-res 2.5D claymation miniature diorama scene maps via https://comfy.3v.pub
"""
import argparse
import json
import time
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

BASE = "https://comfy.3v.pub"
HEADERS = {"User-Agent": "fumo-clay-diorama/2.0 (curl/8.0)", "Content-Type": "application/json"}

STYLE = (
    "high-angle 45 degree isometric overhead 2.5D RPG game map, handcrafted polymer clay miniature diorama "
    "like Zelda Links Awakening Switch, soft rounded sculpted clay edges, subtle matte polymer clay texture, "
    "warm golden top-left sunlight, soft ambient occlusion, cozy Chinese xianxia RPG aesthetic, "
    "zero people, zero characters, zero text, zero watermark, zero UI"
)

JOBS = {
    "village_cand_1": (
        1536,
        1024,
        7101,
        "complete playable 2.5D top-down isometric village game map of Qingfeng Village: wide open warm sandy-stone "
        "central village courtyard and sweeping curved paths connecting four distinct cozy Chinese wooden cottages "
        "with curved grey-terracotta clay tile roofs and glowing vermilion paper lanterns (elder house top-center, "
        "two-story warm glowing wooden inn center-left, blacksmith cottage with glowing hearth bottom-center, small "
        "cottage bottom-left), lush jade bamboo groves framing left and top edges, a sparkling clear turquoise clay "
        "stream flowing vertically on the right side crossed by a sturdy arched stone bridge leading to an eastern "
        "exit road on the far right, generous wide open walkable pathways between all buildings, " + STYLE,
    ),
    "village_cand_2": (
        1536,
        1024,
        7202,
        "bird-eye 45 degree isometric 2.5D RPG town map diorama of a charming ancient Chinese bamboo village: wide "
        "sweeping curved stone-paved road forming a bright central plaza and branching east across an arched stone "
        "bridge over a turquoise clay stream toward a mountain road exit, cozy sculpted clay cottages with curved "
        "tile roofs and warm glowing red lanterns neatly spaced around upper and lower sides leaving wide spacious "
        "walkable streets and lush mossy grass yards in the middle, jade clay bamboo clusters and gnarled pine trees "
        "framing the perimeter, warm sunlit cozy atmosphere, " + STYLE,
    ),
    "village_cand_3": (
        1536,
        1024,
        7303,
        "spacious 45 degree top-down isometric 2.5D claymation miniature Chinese village map for an RPG game: bright "
        "sunlit central village square paved with rounded warm sandstone flagstones bordered by soft sage-green clay "
        "grass meadows, three traditional Chinese clay timber houses with warm glowing paper windows and red lanterns "
        "positioned cleanly around the upper and lower edges, a gentle curved blue clay stream on the right side with "
        "a wide stone arch bridge connecting to the right border exit path, sculpted jade bamboo groves and pine trees "
        "on corners, very clear open walkable courtyard and roads, " + STYLE,
    ),
    "village_cand_4": (
        1536,
        1024,
        7404,
        "full-bleed edge-to-edge 2.5D top-down RPG game map filling 100 percent of frame with zero empty tabletop or "
        "margins: lush sunlit ancient Chinese village sculpted from soft polymer clay, wide curved warm sandstone "
        "cobblestone village roads and grassy green meadows filling the center, four distinct cozy Chinese wooden "
        "cottages with curved grey clay tile roofs and glowing warm windows & red lanterns placed along the upper-left, "
        "upper-center, lower-left and lower-center edges, a sparkling turquoise blue clay stream flowing down the right "
        "side crossed by a sturdy arched stone bridge leading to the right edge road, lush jade bamboo groves and pine "
        "trees tucked into the corners, camera fills the entire landscape edge to edge, " + STYLE,
    ),
    "village_cand_5": (
        1536,
        1024,
        7505,
        "full-bleed edge-to-edge 2.5D top-down RPG town map filling 100 percent of canvas with no tabletop edge and no "
        "border frame: vibrant cozy Chinese xianxia village diorama like Zelda Links Awakening Switch, sculpted soft "
        "emerald clay grass lawns, winding cream-beige clay flagstone paths and spacious open village square in the "
        "middle, three traditional wooden houses with glowing amber paper windows and vermilion lanterns on the north "
        "and south sides, a glistening cyan clay brook on the east side with a wide wooden-and-stone arch bridge "
        "crossing to an eastern bamboo path, clusters of clay bamboo trees flowers and wooden fence, " + STYLE,
    ),
    "npc_innkeeper_clean": (
        640,
        640,
        8103,
        "isolated single game character centered with generous margin on pure solid flat uniform #00FF00 bright chroma "
        "green studio background, strictly no floor, no ground shadow, no furniture, no table, no desk, no counter, "
        "no background props, cute chibi claymation friendly ancient Chinese female apothecary innkeeper standing "
        "upright alone, wearing warm amber and teal traditional robes with cream apron, holding one tiny red porcelain "
        "medicine gourd in her hand, full body standing 3/4 front view, 2.5D isometric claymation figurine style, "
        "handcrafted polymer clay texture, soft rounded edges, warm top-left sunlight, no text, no watermark",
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
                "text": "people, characters, humans, text, watermark, ui, borders, grid lines, blurry, dark, cluttered",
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
            print(f"DONE {name} -> {out_file} ({time.time() - t0:.1f}s)", flush=True)
            break


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--keys", default="village_cand_1,village_cand_2,village_cand_3,npc_innkeeper_clean")
    args = parser.parse_args()
    out_dir = Path(__file__).resolve().parent.parent / ".asset-cache" / "diorama_candidates"
    out_dir.mkdir(parents=True, exist_ok=True)
    for k in [x.strip() for x in args.keys.split(",") if x.strip()]:
        w, h, seed, prompt = JOBS[k]
        run_job(k, w, h, seed, prompt, out_dir)


if __name__ == "__main__":
    main()
