export interface AssetSpec {
  id: string;
  category: 'scene' | 'prop' | 'sprite_raw' | 'item' | 'ui';
  outputPath: string; // relative to fumo-clay-h5/public/assets/ or .asset-cache/raw/
  width: number;
  height: number;
  seed: number;
  prompt: string;
  transparentBg: boolean; // if true, prompts solid studio white bg & runs flood-fill matte
  bgColor?: 'white' | 'green';
  previewGate?: boolean; // included in --mode=preview
  maxSize?: number; // resize output prop/item/ui after matting
}

export const CLAY_STYLE_SUFFIX =
  '2.5D isometric claymation diorama style, handcrafted polymer clay texture, soft rounded edges, subtle fingerprint matte finish, warm top-left sunlight, soft ambient occlusion shadows, cozy Chinese xianxia RPG aesthetic, consistent camera angle, no text, no watermark, no UI overlay.';

const WHITE_BG_HINT =
  'isolated single game object centered with generous margin on pure solid flat uniform #FFFFFF white studio background, no floor, no ground plane, no cast shadow on background, clean sharp silhouette, ';

const GREEN_BG_HINT =
  'isolated single game object centered with generous margin on pure solid flat uniform #00FF00 bright chroma green studio background, no floor, no ground plane, no cast shadow on background, clean sharp silhouette, ';

export function buildFinalPrompt(spec: AssetSpec): string {
  const prefix = spec.transparentBg
    ? spec.bgColor === 'green'
      ? GREEN_BG_HINT
      : WHITE_BG_HINT
    : '';
  return `${prefix}${spec.prompt}, ${CLAY_STYLE_SUFFIX}`;
}

export const ASSET_MANIFEST: AssetSpec[] = [
  // ========================
  // 1. SCENES & BATTLE BACKDROPS
  // ========================
  {
    id: 'village_ground',
    category: 'scene',
    outputPath: 'scenes/village_ground.png',
    width: 1024,
    height: 1024,
    seed: 1101,
    transparentBg: false,
    previewGate: true,
    prompt:
      'flat overhead 90 degree orthographic seamless repeating PBR floor material texture of warm sandy-ochre polymer clay flagstones and subtle sage-green mossy clay grout cracks, uniform flat ground surface filling 100 percent of frame edge to edge, strictly empty flat pavement, no trees, no houses, no stairs, no props, no bushes, no objects',
  },
  {
    id: 'wild_ground',
    category: 'scene',
    outputPath: 'scenes/wild_ground.png',
    width: 1024,
    height: 1024,
    seed: 1102,
    transparentBg: false,
    prompt:
      'flat overhead 90 degree orthographic seamless repeating PBR ground material texture of muted jade-green handcrafted polymer clay meadow grass with tiny soft clay pebbles and clover speckles, uniform flat lawn surface filling 100 percent of frame edge to edge, strictly empty flat ground, no trees, no rocks, no houses, no bushes, no objects',
  },
  {
    id: 'cave_ground',
    category: 'scene',
    outputPath: 'scenes/cave_ground.png',
    width: 1024,
    height: 1024,
    seed: 1103,
    transparentBg: false,
    prompt:
      'flat overhead 90 degree orthographic seamless repeating PBR floor material texture of ancient dark slate-purple and charcoal sculpted clay temple stone tiles with tiny faint amethyst dust in seams, uniform flat floor filling 100 percent of frame edge to edge, strictly empty flat ground, no walls, no pillars, no boulders, no objects',
  },
  {
    id: 'boss_ground',
    category: 'scene',
    outputPath: 'scenes/boss_ground.png',
    width: 1024,
    height: 1024,
    seed: 1104,
    transparentBg: false,
    prompt:
      'flat overhead 90 degree orthographic seamless repeating PBR floor material texture of dark obsidian carved clay stone slabs with subtle glowing violet and crimson mystical geometric grooves, uniform flat floor filling 100 percent of frame edge to edge, strictly empty flat stone floor, no pillars, no walls, no characters',
  },
  {
    id: 'battle_bg_wild',
    category: 'scene',
    outputPath: 'scenes/battle_bg_wild.png',
    width: 1024,
    height: 576,
    seed: 1011,
    transparentBg: false,
    prompt:
      'wide 2.5D claymation miniature diorama RPG battle stage in a misty bamboo valley beside an arched stone bridge and clear blue clay stream, flat open warm sandstone clearing in foreground for turn-based combat, glowing red paper lanterns on distant village roof, soft warm sunlight beams, empty stage with no characters',
  },
  {
    id: 'battle_bg_cave',
    category: 'scene',
    outputPath: 'scenes/battle_bg_cave.png',
    width: 1024,
    height: 576,
    seed: 1012,
    transparentBg: false,
    prompt:
      'wide 2.5D claymation miniature diorama RPG battle stage inside the Demon Subjugation Cave, flat dark slate-stone fighting arena in foreground, sculpted clay stalactites, glowing purple rune pillars and ancient stone torches along cave walls, atmospheric violet mist and warm firelight contrast, empty stage with no characters',
  },
  {
    id: 'battle_bg_boss',
    category: 'scene',
    outputPath: 'scenes/battle_bg_boss.png',
    width: 1024,
    height: 576,
    seed: 1013,
    transparentBg: false,
    prompt:
      'wide 2.5D claymation miniature diorama final boss arena inside ancient Demon Lord Sanctum, wide carved dark stone altar platform in foreground, towering carved demon stone archway with intense glowing amethyst and crimson runes behind, floating purple clay mist and brazier flames, empty arena with no characters',
  },

  // ========================
  // 2. SCENE PROPS (TRANSPARENT CUTOUTS FOR Z-SORT)
  // ========================
  {
    id: 'prop_house_clay',
    category: 'prop',
    outputPath: 'scenes/prop_house_clay.png',
    width: 768,
    height: 768,
    seed: 2001,
    transparentBg: true,
    previewGate: true,
    maxSize: 384,
    prompt:
      'cute miniature ancient Chinese village wooden cottage, curved grey-terracotta clay roof tiles, warm cream plaster walls with dark walnut timber beams, lattice wooden window and two tiny glowing vermilion red paper lanterns under eaves, 45 degree isometric 3/4 view',
  },
  {
    id: 'prop_inn_clay',
    category: 'prop',
    outputPath: 'scenes/prop_inn_clay.png',
    width: 768,
    height: 768,
    seed: 2002,
    transparentBg: true,
    maxSize: 416,
    prompt:
      'two-story miniature ancient Chinese xianxia village wooden inn and apothecary pavilion, ornate upturned clay tile eaves, warm golden glowing paper windows, hanging red clay lanterns and wooden balcony, 45 degree isometric 3/4 view',
  },
  {
    id: 'prop_shop_clay',
    category: 'prop',
    outputPath: 'scenes/prop_shop_clay.png',
    width: 768,
    height: 768,
    seed: 2003,
    transparentBg: true,
    maxSize: 384,
    prompt:
      'miniature ancient Chinese village blacksmith weapon workshop building, terracotta clay roof, small glowing warm orange forge hearth and miniature clay anvil outside wooden awning, hanging bronze sword rack, 45 degree isometric 3/4 view',
  },
  {
    id: 'prop_bamboo_clay',
    category: 'prop',
    outputPath: 'scenes/prop_bamboo_clay.png',
    width: 512,
    height: 768,
    seed: 2004,
    transparentBg: true,
    previewGate: true,
    maxSize: 280,
    prompt:
      'dense cluster of five lush jade-green handcrafted polymer clay bamboo stalks with segmented rounded stems and soft sculpted teardrop bamboo leaves, 45 degree isometric view',
  },
  {
    id: 'prop_pine_clay',
    category: 'prop',
    outputPath: 'scenes/prop_pine_clay.png',
    width: 640,
    height: 768,
    seed: 2005,
    transparentBg: true,
    maxSize: 300,
    prompt:
      'sculpted ancient Chinese gnarled pine tree with twisted warm brown clay trunk and layered soft cloud-like emerald green clay foliage pads, 45 degree isometric view',
  },
  {
    id: 'prop_bridge_clay',
    category: 'prop',
    outputPath: 'scenes/prop_bridge_clay.png',
    width: 768,
    height: 512,
    seed: 2006,
    transparentBg: true,
    previewGate: true,
    maxSize: 360,
    prompt:
      'small traditional Chinese arched stone footbridge with rounded carved clay stone balusters and warm mossy grey stone steps, 45 degree isometric view',
  },
  {
    id: 'prop_rock_clay',
    category: 'prop',
    outputPath: 'scenes/prop_rock_clay.png',
    width: 512,
    height: 512,
    seed: 2007,
    transparentBg: true,
    maxSize: 200,
    prompt:
      'cluster of sculpted smooth rounded grey-brown mountain boulders with soft green clay moss cap and tiny pebble at base, 45 degree isometric view',
  },
  {
    id: 'prop_cave_entrance',
    category: 'prop',
    outputPath: 'scenes/prop_cave_entrance.png',
    width: 768,
    height: 768,
    seed: 2008,
    transparentBg: true,
    maxSize: 420,
    prompt:
      'mysterious dark rocky clay mountain cave entrance archway carved with ancient Chinese stone pillars, glowing dark purple and amethyst magical runes around the dark cave portal opening, eerie purple mist wisps, 45 degree isometric 3/4 view',
  },
  {
    id: 'prop_pillar_rune',
    category: 'prop',
    outputPath: 'scenes/prop_pillar_rune.png',
    width: 512,
    height: 768,
    seed: 2009,
    transparentBg: true,
    maxSize: 240,
    prompt:
      'weathered dark slate-stone carved Chinese demon cave stone pillar inscribed with glowing violet mystical runes and small flickering spirit flame bowl on top, 45 degree isometric view',
  },
  {
    id: 'prop_statue_clay',
    category: 'prop',
    outputPath: 'scenes/prop_statue_clay.png',
    width: 512,
    height: 768,
    seed: 2010,
    transparentBg: true,
    maxSize: 240,
    prompt:
      'ancient Chinese carved jade-and-stone demon-sealing stele monument on a sculpted stone turtle pedestal, glowing soft golden magical seal aura on the stone tablet, 45 degree isometric view',
  },
  {
    id: 'prop_signpost_clay',
    category: 'prop',
    outputPath: 'scenes/prop_signpost_clay.png',
    width: 512,
    height: 512,
    seed: 2011,
    transparentBg: true,
    maxSize: 160,
    prompt:
      'cute miniature handcrafted wooden roadside signpost with curved wooden arrow board and tiny clay stone mound at base, blank wood with no letters, 45 degree isometric view',
  },
  {
    id: 'prop_lantern_raw',
    category: 'sprite_raw',
    outputPath: 'raw/prop_lantern_raw.png',
    width: 512,
    height: 512,
    seed: 2012,
    transparentBg: true,
    prompt:
      'ornate ancient Chinese wooden lantern post with a glowing vermilion red clay paper lantern hanging from curved timber arm, warm golden inner light, 45 degree isometric view',
  },
  {
    id: 'prop_chest_closed_raw',
    category: 'sprite_raw',
    outputPath: 'raw/prop_chest_closed_raw.png',
    width: 512,
    height: 512,
    seed: 2013,
    transparentBg: true,
    previewGate: true,
    prompt:
      'cute miniature closed ancient Chinese wooden treasure chest reinforced with rounded brass gold bands and ornate bronze clasp, handcrafted clay texture, 45 degree isometric 3/4 view',
  },
  {
    id: 'prop_chest_open_raw',
    category: 'sprite_raw',
    outputPath: 'raw/prop_chest_open_raw.png',
    width: 512,
    height: 512,
    seed: 2014,
    transparentBg: true,
    previewGate: true,
    prompt:
      'cute miniature open ancient Chinese wooden treasure chest with lid lifted wide open, overflowing with warm glowing golden light, jade gems and gold ingots inside, handcrafted clay texture, 45 degree isometric 3/4 view',
  },
  {
    id: 'prop_seal_gate_raw',
    category: 'sprite_raw',
    outputPath: 'raw/prop_seal_gate_raw.png',
    width: 640,
    height: 640,
    seed: 2015,
    transparentBg: true,
    prompt:
      'heavy carved dark stone ancient cave gate sealed by bright glowing purple-and-gold magical energy chains and mystical bagua seal sigil in center, 45 degree isometric 3/4 view',
  },

  // ========================
  // 3. HEROES & NPCs (RAW KEY POSES -> PACKED TO MULTI-FRAME SPRITE SHEETS)
  // ========================
  {
    id: 'hero_liu_front',
    category: 'sprite_raw',
    outputPath: 'raw/hero_liu_front.png',
    width: 768,
    height: 768,
    seed: 3001,
    transparentBg: true,
    bgColor: 'green',
    previewGate: true,
    prompt:
      'cute chibi-proportioned claymation young Chinese xianxia hero swordsman Liu Qingfeng, black topknot hair with blue ribbon, teal-blue and cream layered martial robes with dark leather sash and boots, holding a gleaming bronze sword at his side, friendly determined expression, full body standing 3/4 front view facing slightly right',
  },
  {
    id: 'hero_liu_back',
    category: 'sprite_raw',
    outputPath: 'raw/hero_liu_back.png',
    width: 768,
    height: 768,
    seed: 3002,
    transparentBg: true,
    bgColor: 'green',
    previewGate: true,
    prompt:
      'cute chibi-proportioned claymation young Chinese xianxia hero swordsman Liu Qingfeng seen from behind in 3/4 back view walking away, black topknot hair with flowing blue ribbon, teal-blue and cream martial robes, bronze sword strapped on back, dark clay boots, full body',
  },
  {
    id: 'hero_liu_attack',
    category: 'sprite_raw',
    outputPath: 'raw/hero_liu_attack.png',
    width: 768,
    height: 768,
    seed: 3003,
    transparentBg: true,
    bgColor: 'green',
    previewGate: true,
    prompt:
      'cute chibi-proportioned claymation young Chinese xianxia hero swordsman Liu Qingfeng in dynamic action combat pose lunging forward to the right, swinging gleaming bronze sword with glowing golden qi arc, teal-blue and cream martial robes, black topknot hair, full body 3/4 side view',
  },

  {
    id: 'hero_yuan_front',
    category: 'sprite_raw',
    outputPath: 'raw/hero_yuan_front.png',
    width: 768,
    height: 768,
    seed: 3011,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi-proportioned claymation young Chinese xianxia heroine Yuan Pingping, twin hair buns with pink silk ribbons, coral-pink and ivory silk martial robes with crimson sash, holding a carved jade flute and magic talisman, gentle brave expression, full body standing 3/4 front view facing slightly right',
  },
  {
    id: 'hero_yuan_back',
    category: 'sprite_raw',
    outputPath: 'raw/hero_yuan_back.png',
    width: 768,
    height: 768,
    seed: 3012,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi-proportioned claymation young Chinese xianxia heroine Yuan Pingping seen from behind in 3/4 back view, twin hair buns with fluttering pink ribbons, coral-pink and ivory silk robes with crimson sash, full body',
  },
  {
    id: 'hero_yuan_attack',
    category: 'sprite_raw',
    outputPath: 'raw/hero_yuan_attack.png',
    width: 768,
    height: 768,
    seed: 3013,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi-proportioned claymation young Chinese xianxia heroine Yuan Pingping casting spell forward to the right, raising glowing jade spirit staff and golden talisman charm, coral-pink and ivory silk robes swirling, full body 3/4 view',
  },

  {
    id: 'hero_xuan_front',
    category: 'sprite_raw',
    outputPath: 'raw/hero_xuan_front.png',
    width: 768,
    height: 768,
    seed: 3021,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi-proportioned claymation wise Chinese Taoist martial monk warrior Xuanzhen, indigo-purple and gold Taoist robe with wooden prayer beads around neck, holding a heavy bronze demon-subduing staff, full body standing 3/4 front view facing slightly right',
  },
  {
    id: 'hero_xuan_back',
    category: 'sprite_raw',
    outputPath: 'raw/hero_xuan_back.png',
    width: 768,
    height: 768,
    seed: 3022,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi-proportioned claymation wise Chinese Taoist martial warrior Xuanzhen seen from behind in 3/4 back view, indigo-purple and gold Taoist robe, bamboo hat on back, bronze staff in hand, full body',
  },
  {
    id: 'hero_xuan_attack',
    category: 'sprite_raw',
    outputPath: 'raw/hero_xuan_attack.png',
    width: 768,
    height: 768,
    seed: 3023,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi-proportioned claymation Chinese Taoist warrior Xuanzhen swinging heavy bronze staff forward to the right in mighty strike pose, indigo-purple and gold Taoist robe, full body 3/4 side view',
  },

  // NPCs
  {
    id: 'npc_elder_front',
    category: 'sprite_raw',
    outputPath: 'raw/npc_elder_front.png',
    width: 640,
    height: 640,
    seed: 3101,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi claymation kindly old Chinese village elder with long fluffy white clay beard, warm brown and ochre scholar robes, leaning on a gnarled wooden walking cane, full body 3/4 front view',
  },
  {
    id: 'npc_merchant_front',
    category: 'sprite_raw',
    outputPath: 'raw/npc_merchant_front.png',
    width: 640,
    height: 640,
    seed: 3102,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi claymation cheerful ancient Chinese weapon and armor blacksmith merchant, sturdy brown leather apron over red tunic, holding a small forged iron hammer, full body 3/4 front view',
  },
  {
    id: 'npc_innkeeper_front',
    category: 'sprite_raw',
    outputPath: 'raw/npc_innkeeper_front.png',
    width: 640,
    height: 640,
    seed: 3103,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi claymation friendly ancient Chinese apothecary and innkeeper lady in warm amber and teal traditional apron dress, holding a tiny glowing porcelain medicine gourd, full body 3/4 front view',
  },
  {
    id: 'npc_villager_front',
    category: 'sprite_raw',
    outputPath: 'raw/npc_villager_front.png',
    width: 640,
    height: 640,
    seed: 3104,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'cute chibi claymation ancient Chinese village farmer youth wearing woven clay straw hat and simple indigo hemp tunic with woven bamboo basket, full body 3/4 front view',
  },

  // ========================
  // 4. MONSTERS & BOSSES
  // ========================
  {
    id: 'mon_imp_raw',
    category: 'sprite_raw',
    outputPath: 'raw/mon_imp_raw.png',
    width: 768,
    height: 768,
    seed: 4001,
    transparentBg: true,
    bgColor: 'white',
    previewGate: true,
    prompt:
      'cute mischievous claymation Chinese folklore cave demon imp monster, plump dark purple and crimson clay body, tiny curved horns, glowing yellow eyes, wearing ragged loincloth and holding a studded wooden club, full body 3/4 view facing left',
  },
  {
    id: 'mon_wolf_raw',
    category: 'sprite_raw',
    outputPath: 'raw/mon_wolf_raw.png',
    width: 768,
    height: 768,
    seed: 4002,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'stylized claymation fierce shadow demon wolf monster, dark charcoal-blue clay fur tufts, glowing amber eyes, jagged purple spirit mane along spine, crouching ready to pounce, full body 3/4 view facing left',
  },
  {
    id: 'mon_snake_raw',
    category: 'sprite_raw',
    outputPath: 'raw/mon_snake_raw.png',
    width: 768,
    height: 768,
    seed: 4003,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'stylized claymation venomous jade-and-violet giant demon serpent monster coiled upright with flared hood, glossy sculpted polymer clay scales, glowing emerald venom fangs, full body 3/4 view facing left',
  },
  {
    id: 'mon_bat_raw',
    category: 'sprite_raw',
    outputPath: 'raw/mon_bat_raw.png',
    width: 768,
    height: 768,
    seed: 4004,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'stylized claymation crimson-winged cave vampire demon bat hovering mid-air, dark plum body, wide sculpted burgundy leathery wings, cute fierce fangs and glowing golden eyes, full body 3/4 view facing left',
  },
  {
    id: 'mon_golem_raw',
    category: 'sprite_raw',
    outputPath: 'raw/mon_golem_raw.png',
    width: 768,
    height: 768,
    seed: 4005,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'stylized claymation heavy ancient stone guardian golem monster made of chunky dark grey carved temple stone blocks with glowing purple rune seams and mossy shoulders, massive stone fists, full body 3/4 view facing left',
  },
  {
    id: 'mon_ghost_raw',
    category: 'sprite_raw',
    outputPath: 'raw/mon_ghost_raw.png',
    width: 768,
    height: 768,
    seed: 4006,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'stylized claymation floating ancient Chinese cave phantom wraith spirit in tattered dark indigo and teal robes, eerie glowing cyan spirit wisps and miniature floating ghost lantern, full body 3/4 view facing left',
  },
  {
    id: 'mon_skeleton_raw',
    category: 'sprite_raw',
    outputPath: 'raw/mon_skeleton_raw.png',
    width: 768,
    height: 768,
    seed: 4007,
    transparentBg: true,
    bgColor: 'green',
    prompt:
      'stylized cute claymation ancient Chinese undead skeleton soldier wearing rusted bronze helmet and tattered red shoulder pauldrons, rounded ivory clay bones, holding a chipped curved broadsword, full body 3/4 view facing left',
  },
  {
    id: 'boss_golem_idle',
    category: 'sprite_raw',
    outputPath: 'raw/boss_golem_idle.png',
    width: 768,
    height: 768,
    seed: 4101,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'imposing claymation Boss monster Ancient Cave Stone Overlord Golem, huge broad-shouldered obsidian and granite body inlaid with glowing amethyst demon runes, horned stone crown, massive rune-carved stone axe, full body 3/4 view facing left',
  },
  {
    id: 'boss_golem_attack',
    category: 'sprite_raw',
    outputPath: 'raw/boss_golem_attack.png',
    width: 768,
    height: 768,
    seed: 4102,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'imposing claymation Boss monster Ancient Cave Stone Overlord Golem raising massive glowing purple rune-carved stone axe overhead smashing forward to the left with crackling violet energy, obsidian stone armor, full body 3/4 view',
  },
  {
    id: 'boss_demon_idle',
    category: 'sprite_raw',
    outputPath: 'raw/boss_demon_idle.png',
    width: 768,
    height: 768,
    seed: 4201,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'epic claymation Final Boss Chinese Underworld Demon Lord Mingsha Mojun, majestic dark obsidian and crimson ornate demon armor, sweeping curved dark horns, flowing dark violet clay cape, wielding glowing crimson-purple trident halberd, intimidating regal stance, full body 3/4 view facing left',
  },
  {
    id: 'boss_demon_attack',
    category: 'sprite_raw',
    outputPath: 'raw/boss_demon_attack.png',
    width: 768,
    height: 768,
    seed: 4202,
    transparentBg: true,
    bgColor: 'white',
    prompt:
      'epic claymation Final Boss Chinese Underworld Demon Lord Mingsha Mojun unleashing dark magic attack lunging left, dark obsidian crimson armor, curved horns, swinging blazing violet-crimson demon halberd with dark energy orb, full body 3/4 view',
  },

  // ========================
  // 5. ITEMS & EQUIPMENT ICONS (TRANSPARENT CLAY ICONS)
  // ========================
  {
    id: 'item_potion_hp',
    category: 'item',
    outputPath: 'items/item_potion_hp.png',
    width: 512,
    height: 512,
    seed: 5001,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a cute round vermilion red glazed ceramic Chinese healing medicine gourd bottle with wooden cork stopper and gold tassel, glossy handcrafted clay texture',
  },
  {
    id: 'item_potion_mp',
    category: 'item',
    outputPath: 'items/item_potion_mp.png',
    width: 512,
    height: 512,
    seed: 5002,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a cute cobalt sapphire blue porcelain Chinese qi mana elixir bottle with glowing cyan spirit mist aura and silver stopper, handcrafted clay texture',
  },
  {
    id: 'item_antidote',
    category: 'item',
    outputPath: 'items/item_antidote.png',
    width: 512,
    height: 512,
    seed: 5003,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a lush emerald green glowing spirit herb bundle tied with red silk cord, antidote medicinal grass, handcrafted clay texture',
  },
  {
    id: 'item_revive',
    category: 'item',
    outputPath: 'items/item_revive.png',
    width: 512,
    height: 512,
    seed: 5004,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a radiant golden immortal resurrection pill resting inside a tiny carved crimson lacquer lotus box, handcrafted clay texture',
  },
  {
    id: 'item_talisman',
    category: 'item',
    outputPath: 'items/item_talisman.png',
    width: 512,
    height: 512,
    seed: 5005,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a glowing golden-yellow Chinese Taoist lightning magic paper talisman charm with vermilion mystical brush strokes and tiny electric sparks, handcrafted clay texture',
  },
  {
    id: 'item_key_seal',
    category: 'item',
    outputPath: 'items/item_key_seal.png',
    width: 512,
    height: 512,
    seed: 5006,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of an ancient carved glowing jade-and-gold circular demon-subduing key medallion with crimson silk tassel, handcrafted clay texture',
  },
  {
    id: 'equip_sword',
    category: 'item',
    outputPath: 'items/equip_sword.png',
    width: 512,
    height: 512,
    seed: 5011,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of an ornate ancient Chinese double-edged xianxia bronze and jade sword with golden cloud crossguard and blue tassel, diagonal angle, handcrafted clay texture',
  },
  {
    id: 'equip_armor',
    category: 'item',
    outputPath: 'items/equip_armor.png',
    width: 512,
    height: 512,
    seed: 5012,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a traditional Chinese xianxia armored martial robe breastplate in teal blue and antique gold bronze trim, handcrafted clay texture',
  },
  {
    id: 'equip_helm',
    category: 'item',
    outputPath: 'items/equip_helm.png',
    width: 512,
    height: 512,
    seed: 5013,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of an ornate Chinese martial hero jade-and-gold lotus hair crown headband circlet, handcrafted clay texture',
  },
  {
    id: 'equip_boots',
    category: 'item',
    outputPath: 'items/equip_boots.png',
    width: 512,
    height: 512,
    seed: 5014,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a pair of traditional Chinese cloud-pattern dark leather and cyan cloth martial arts boots, handcrafted clay texture',
  },
  {
    id: 'equip_ring',
    category: 'item',
    outputPath: 'items/equip_ring.png',
    width: 512,
    height: 512,
    seed: 5015,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'RPG game icon of a glowing emerald carved jade dragon pendant amulet with gold clasp and warm spirit glow, handcrafted clay texture',
  },

  // ========================
  // 6. UI PORTRAITS, BUTTON ICONS & COVER
  // ========================
  {
    id: 'portrait_liu',
    category: 'ui',
    outputPath: 'ui/portrait_liu.png',
    width: 512,
    height: 512,
    seed: 6001,
    transparentBg: false,
    maxSize: 256,
    prompt:
      'close-up claymation character portrait bust of cute young Chinese xianxia hero Liu Qingfeng with black topknot hair, blue ribbon, teal-blue martial collar, confident warm smile, soft warm amber studio backdrop, centered face',
  },
  {
    id: 'portrait_yuan',
    category: 'ui',
    outputPath: 'ui/portrait_yuan.png',
    width: 512,
    height: 512,
    seed: 6002,
    transparentBg: false,
    maxSize: 256,
    prompt:
      'close-up claymation character portrait bust of cute young Chinese xianxia heroine Yuan Pingping with twin hair buns, pink silk ribbons, coral-pink collar, bright gentle eyes and sweet smile, soft warm peach studio backdrop, centered face',
  },
  {
    id: 'portrait_xuan',
    category: 'ui',
    outputPath: 'ui/portrait_xuan.png',
    width: 512,
    height: 512,
    seed: 6003,
    transparentBg: false,
    maxSize: 256,
    prompt:
      'close-up claymation character portrait bust of wise Chinese Taoist martial warrior Xuanzhen, calm noble face, indigo-purple and gold collar with wooden beads, soft warm lavender-gold studio backdrop, centered face',
  },
  {
    id: 'portrait_elder',
    category: 'ui',
    outputPath: 'ui/portrait_elder.png',
    width: 512,
    height: 512,
    seed: 6004,
    transparentBg: false,
    maxSize: 256,
    prompt:
      'close-up claymation character portrait bust of kindly ancient Chinese village elder with fluffy white beard, warm ochre collar and gentle wise eyes, soft warm cream studio backdrop, centered face',
  },
  {
    id: 'portrait_boss',
    category: 'ui',
    outputPath: 'ui/portrait_boss.png',
    width: 512,
    height: 512,
    seed: 6005,
    transparentBg: false,
    maxSize: 256,
    prompt:
      'close-up claymation character portrait bust of fierce Chinese Demon Lord Mingsha Mojun with curved dark obsidian horns, glowing crimson eyes, dark violet armor collar, dramatic purple mist studio backdrop, centered face',
  },
  {
    id: 'icon_btn_battle',
    category: 'ui',
    outputPath: 'ui/icon_btn_battle.png',
    width: 512,
    height: 512,
    seed: 6101,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'chunky cute 2.5D clay game UI icon of two crossed antique bronze Chinese swords with crimson tassels, rounded soft edges, no frame',
  },
  {
    id: 'icon_btn_magic',
    category: 'ui',
    outputPath: 'ui/icon_btn_magic.png',
    width: 512,
    height: 512,
    seed: 6102,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'chunky cute 2.5D clay game UI icon of a glowing golden-and-jade Chinese Taoist magic talisman scroll surrounded by swirling blue spirit orb, rounded soft edges, no frame',
  },
  {
    id: 'icon_btn_item',
    category: 'ui',
    outputPath: 'ui/icon_btn_item.png',
    width: 512,
    height: 512,
    seed: 6103,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'chunky cute 2.5D clay game UI icon of an embroidered crimson Chinese silk pouch bag beside a tiny green healing gourd, rounded soft edges, no frame',
  },
  {
    id: 'icon_btn_system',
    category: 'ui',
    outputPath: 'ui/icon_btn_system.png',
    width: 512,
    height: 512,
    seed: 6104,
    transparentBg: true,
    maxSize: 128,
    prompt:
      'chunky cute 2.5D clay game UI icon of a carved warm walnut wooden gear cog with golden bamboo scroll, rounded soft edges, no frame',
  },
  {
    id: 'title_cover',
    category: 'ui',
    outputPath: 'ui/title_cover.png',
    width: 1280,
    height: 720,
    seed: 6999,
    transparentBg: false,
    prompt:
      'breathtaking wide 2.5D claymation miniature diorama panoramic landscape of an ancient Chinese xianxia world: cozy warm-lit village cottages with glowing red lanterns and jade bamboo grove on the left, an arched stone bridge crossing a sparkling stream in the center, leading toward a dramatic dark mountain cave portal glowing with mysterious purple runes on the right, dramatic golden hour and violet magical dusk contrast, pure visual artwork with zero text',
  },
];
