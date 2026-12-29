/**
 * 2024 新课标沪教版一年级英语上册（1A）6 大单元统一 3D 阳光绘本动画课数据
 * 零抠图贴纸：每个场景均为人物与实景自然融合的完整 3D 阳光绘本画面/动态视频
 */

export interface SceneHotspot {
  id: string;
  x: number; // % in unified scene
  y: number; // % in unified scene
  word: string;
  zh: string;
  sentence: string;
  sentenceZh: string;
  clipWord?: string;
  clipSent?: string;
}

export interface EpisodeChoice {
  id: string;
  labelEn: string;
  labelZh: string;
  tone: 'blue' | 'pink' | 'green' | 'orange';
  correct: boolean;
  isHeShe?: boolean;
  feedbackEn: string;
  feedbackZh: string;
  clipId?: string;
}

export interface StoryEpisode {
  id: string;
  badge: string;
  sceneImg: string;
  /** Optional Wan 2.2 14B 4:3 (832x624) HD animated video clip */
  videoUrl?: string;
  /** Optional HD scene image to cross-fade into after child triggers the magic action (e.g. Cook, pot!) */
  sceneImgAfter?: string;
  /** Optional Wan 2.2 14B 4:3 (832x624) HD animated video triggered after magic action */
  videoUrlAfter?: string;
  speaker: string;
  lineEn: string;
  lineZh: string;
  clipId?: string;
  secondarySpeaker?: string;
  secondaryEn?: string;
  secondaryZh?: string;
  secondaryClipId?: string;
  /** Interactive mechanic for this episode */
  kind: 'hotspots' | 'choice' | 'spell-cook' | 'spell-stop3' | 'finale';
  hotspots?: SceneHotspot[];
  promptZh?: string;
  choices?: EpisodeChoice[];
  spellLabel?: string;
  spellAfterEn?: string;
  spellAfterZh?: string;
  spellAfterClip?: string;
}

export interface SentenceBlock {
  id: string;
  text: string;
  role: 'he' | 'she' | 'frame' | 'target';
}

export interface SentencePuzzle {
  id: string;
  questionEn: string;
  questionZh: string;
  targetEn: string;
  targetZh: string;
  clipId?: string;
  solution: string[];
  blocks: SentenceBlock[];
  hintZh: string;
}

export interface ChantLine {
  en: string;
  zh: string;
  beats: number;
}

export interface UnitEpisodeBook {
  id: string;
  lessonCn: string; // e.g. "一年级 第1课"
  titleEn: string;  // e.g. "What is your family like?"
  titleZh: string;
  accent: string;
  episodes: StoryEpisode[];
  puzzles: SentencePuzzle[];
  chantTitle: string;
  chantLines: ChantLine[];
  allSentences: Array<{ tag: string; qEn?: string; en: string; zh: string; clipId?: string }>;
}

export const UNIT_BOOKS: UnitEpisodeBook[] = [
  {
    id: 'u1',
    lessonCn: '一年级 第1课',
    titleEn: 'What is your family like?',
    titleZh: '我的温馨一家 · 奶奶的魔法锅',
    accent: '#FF7A2F',
    episodes: [
      {
        id: 'u1-ep1',
        badge: '第 1 幕 · 阳光全家福',
        sceneImg: './assets/scenes/u1_family_garden.jpg',
        videoUrl: './assets/videos/u1_family_garden.mp4',
        speaker: 'Narrator',
        lineEn: 'What is your family like? This is my family!',
        lineZh: '你的家庭是什么样的？点一点画面里的每一位家人，听他们用英语自我介绍！',
        clipId: 'u1_bq',
        kind: 'hotspots',
        hotspots: [
          { id: 'grandpa', x: 23, y: 57, word: 'grandpa', zh: '爷爷', sentence: "Who is he? He's my grandpa!", sentenceZh: '他是谁？他是我爷爷！', clipWord: 'w_grandpa', clipSent: 's_grandpa' },
          { id: 'grandma', x: 33, y: 60, word: 'grandma', zh: '奶奶', sentence: "Who is she? She's my grandma!", sentenceZh: '她是谁？她是我奶奶！', clipWord: 'w_grandma', clipSent: 's_grandma' },
          { id: 'dad', x: 42, y: 52, word: 'dad', zh: '爸爸', sentence: "Who is he? He's my dad. I love my dad!", sentenceZh: '他是谁？他是我爸爸。我爱爸爸！', clipWord: 'w_dad', clipSent: 's_dad' },
          { id: 'brother', x: 51, y: 64, word: 'brother', zh: '哥哥/弟弟', sentence: "This is my brother. He's cute!", sentenceZh: '这是我哥哥（弟弟）。他很可爱！', clipWord: 'w_brother', clipSent: 's_brother' },
          { id: 'mum', x: 60, y: 56, word: 'mum', zh: '妈妈', sentence: "Who is she? She's my mum. I love my mum!", sentenceZh: '她是谁？她是我妈妈。我爱妈妈！', clipWord: 'w_mum', clipSent: 's_mum' },
          { id: 'sister', x: 68, y: 64, word: 'sister', zh: '姐姐/妹妹', sentence: "This is my sister. She's nice!", sentenceZh: '这是我姐姐（妹妹）。她很好！', clipWord: 'w_sister', clipSent: 's_sister' },
        ],
      },
      {
        id: 'u1-ep2',
        badge: '第 2 幕 · 区分 He’s / She’s',
        sceneImg: './assets/scenes/u1_family_garden.jpg',
        videoUrl: './assets/videos/u1_family_garden.mp4',
        speaker: 'Quiz',
        lineEn: 'Who is he? Look at the bespectacled father!',
        lineZh: '小挑战：画面里戴黑框眼镜的爸爸，怎么用英语介绍他？（注意区分 He’s 和 She’s！）',
        clipId: 'm_who_he',
        kind: 'choice',
        choices: [
          {
            id: 'c-he-dad',
            labelEn: "He's my dad!",
            labelZh: '他是我爸爸（男生用 He’s）',
            tone: 'blue',
            correct: true,
            feedbackEn: "He's my dad! Welcome home, Dad!",
            feedbackZh: '答对啦！爸爸是男生，用 He’s my dad!',
            clipId: 'm_ok_dad',
          },
          {
            id: 'c-she-dad',
            labelEn: "She's my dad!",
            labelZh: '她是我爸爸（用 She’s）',
            tone: 'pink',
            correct: false,
            isHeShe: true,
            feedbackEn: "Oops! Dad is a boy — He's my dad!",
            feedbackZh: '哎呀！爸爸是男生，不能用 She’s，要选蓝色的 He’s my dad 哦！',
          },
        ],
      },
      {
        id: 'u1-ep3',
        badge: '第 3 幕 · 课本故事《奶奶的魔法锅》',
        sceneImg: './assets/scenes/u1_pot_kitchen.jpg',
        sceneImgAfter: './assets/scenes/u1_pot_cook.jpg',
        videoUrlAfter: './assets/videos/u1_pot_cook.mp4',
        speaker: 'Boy & Grandma',
        lineEn: "Grandma, I'm hungry! — I'm hungry, too. Look, this is my magic pot!",
        lineZh: '奶奶，我饿了！— 我也饿了。看，这是我的魔法锅！快念咒语启动魔法锅吧！',
        clipId: 'mp_1_grandma',
        kind: 'spell-cook',
        spellLabel: '施法念咒：Cook, pot!',
        spellAfterEn: 'Cook, pot! Wow! I like noodles!',
        spellAfterZh: '魔法生效！金黄的面条腾空煮出来啦：哇，我喜欢面条！',
        spellAfterClip: 'mp_2_boy',
      },
      {
        id: 'u1-ep4',
        badge: '第 4 幕 · 魔法锅失控啦！',
        sceneImg: './assets/scenes/u1_pot_overflow.jpg',
        speaker: 'Boy',
        lineEn: 'Stop, pot! Oh, no! Look out, Grandpa!',
        lineZh: '不好啦！面条溢得满桌都是，爷爷小心！快连点 3 下喊出停锅咒语：Stop, stop, stop, pot!',
        clipId: 'mp_4_panic',
        kind: 'spell-stop3',
        spellAfterEn: 'Stop, stop, stop, pot!',
        spellAfterZh: '太棒了！连喊三声 Stop，成功止住魔法锅！',
        spellAfterClip: 'mp_5_stop3',
      },
      {
        id: 'u1-ep5',
        badge: '第 5 幕 · 温馨团圆大结局',
        sceneImg: './assets/scenes/u1_pot_dinner.jpg',
        speaker: 'Grandpa & Boy',
        lineEn: "Sorry, Grandpa! — It's OK! I like noodles! Thank you, Grandma!",
        lineZh: '对不起，爷爷！— 没关系！我也喜欢面条！谢谢奶奶！— 不客气！',
        clipId: 'mp_6_grandpa',
        kind: 'finale',
      },
    ],
    puzzles: [
      {
        id: 'u1-p1',
        questionEn: 'Who is he?',
        questionZh: '他是谁？（拼出：他是我爸爸。）',
        targetEn: "He's my dad.",
        targetZh: '他是我爸爸。',
        clipId: 'p_hes_dad',
        solution: ['he', 'my', 'dad'],
        blocks: [
          { id: 'he', text: "He's", role: 'he' },
          { id: 'she', text: "She's", role: 'she' },
          { id: 'my', text: 'my', role: 'frame' },
          { id: 'dad', text: 'dad.', role: 'target' },
          { id: 'mum', text: 'mum.', role: 'target' },
        ],
        hintZh: '爸爸是男生，按顺序点：蓝色 He’s → my → dad.',
      },
      {
        id: 'u1-p2',
        questionEn: 'Who is she?',
        questionZh: '她是谁？（拼出：她是我妈妈。）',
        targetEn: "She's my mum.",
        targetZh: '她是我妈妈。',
        clipId: 'p_shes_mum',
        solution: ['she', 'my', 'mum'],
        blocks: [
          { id: 'he', text: "He's", role: 'he' },
          { id: 'she', text: "She's", role: 'she' },
          { id: 'my', text: 'my', role: 'frame' },
          { id: 'mum', text: 'mum.', role: 'target' },
          { id: 'dad', text: 'dad.', role: 'target' },
        ],
        hintZh: '妈妈是女生，按顺序点：粉色 She’s → my → mum.',
      },
      {
        id: 'u1-p3',
        questionEn: "Grandma's magic pot is overflowing!",
        questionZh: '止住魔法锅（拼出：锅，停、停、停！）',
        targetEn: 'Stop, stop, stop, pot!',
        targetZh: '锅，停、停、停！',
        clipId: 'mp_3_grandma',
        solution: ['s1', 's2', 'pot'],
        blocks: [
          { id: 's1', text: 'Stop, stop,', role: 'she' },
          { id: 's2', text: 'stop,', role: 'frame' },
          { id: 'pot', text: 'pot!', role: 'target' },
          { id: 'cook', text: 'Cook,', role: 'he' },
        ],
        hintZh: '按顺序点：Stop, stop, → stop, → pot!',
      },
      {
        id: 'u1-p4',
        questionEn: 'What is your family like?',
        questionZh: '表达爱（拼出：我爱我的家人！）',
        targetEn: 'I love my family!',
        targetZh: '我爱我的家人！',
        clipId: 'u1_love',
        solution: ['ilove', 'my', 'family'],
        blocks: [
          { id: 'ilove', text: 'I love', role: 'frame' },
          { id: 'my', text: 'my', role: 'frame' },
          { id: 'family', text: 'family!', role: 'target' },
          { id: 'pot', text: 'pot!', role: 'she' },
        ],
        hintZh: '按顺序点：I love → my → family!',
      },
    ],
    chantTitle: 'Family & Magic Pot · 律动歌谣',
    chantLines: [
      { en: 'Who is he? Who is he?', zh: '他是谁？他是谁？', beats: 4 },
      { en: "He's my dad! He's my grandpa!", zh: '他是我爸爸！他是我爷爷！', beats: 4 },
      { en: 'Who is she? Who is she?', zh: '她是谁？她是谁？', beats: 4 },
      { en: "She's my mum! She's my grandma!", zh: '她是我妈妈！她是我奶奶！', beats: 4 },
      { en: 'Cook, pot! Wow! I like noodles!', zh: '锅煮吧！哇，我喜欢面条！', beats: 4 },
      { en: 'Stop, stop, stop, pot! I love my family!', zh: '停停停！我爱我的家！', beats: 4 },
    ],
    allSentences: [
      { tag: '单元大问题', en: 'What is your family like?', zh: '你的家庭是什么样的？', clipId: 'u1_bq' },
      { tag: '介绍家庭', en: 'This is my family. My family is big!', zh: '这是我的家。我家是个大家庭！', clipId: 'u1_intro' },
      { tag: '课文对话', qEn: 'Who is he?', en: "He's my dad. / He's my grandpa.", zh: '他是我爸爸 / 他是我爷爷。', clipId: 's_dad' },
      { tag: '课文对话', qEn: 'Who is she?', en: "She's my mum. / She's my grandma.", zh: '她是我妈妈 / 她是我奶奶。', clipId: 's_mum' },
      { tag: '魔法锅故事', qEn: "Grandma, I'm hungry!", en: "I'm hungry, too. Look, this is my magic pot!", zh: '我也饿了。看，这是我的魔法锅！', clipId: 'mp_1_grandma' },
      { tag: '魔法锅故事', qEn: 'Cook, pot!', en: 'Wow! I like noodles!', zh: '锅煮吧！— 哇！我喜欢面条！', clipId: 'mp_2_boy' },
      { tag: '魔法锅故事', qEn: 'Stop, stop, stop, pot!', en: "Thank you, Grandma! — You're welcome!", zh: '停停停！— 谢谢奶奶！不客气！', clipId: 'mp_3_grandma' },
      { tag: '魔法锅故事', qEn: 'Oh, no! Look out, Grandpa!', en: "Sorry, Grandpa! — It's OK! I like noodles!", zh: '爷爷小心！对不起！— 没关系，我也喜欢面条！', clipId: 'mp_6_grandpa' },
    ],
  },

  {
    id: 'u2',
    lessonCn: '一年级 第2课',
    titleEn: 'How are you today?',
    titleZh: '阳光公园 · 心情与小感受',
    accent: '#F59F00',
    episodes: [
      {
        id: 'u2-ep1',
        badge: '第 1 幕 · 公园里的感受',
        sceneImg: './assets/scenes/u2_feelings_park.jpg',
        speaker: 'Park Friends',
        lineEn: "How are you today? I'm happy!",
        lineZh: '点一点阳光公园里的小朋友，听听他们今天是开心、冷、热、饿还是口渴！',
        clipId: 'u2_bq',
        kind: 'hotspots',
        hotspots: [
          { id: 'happy', x: 9, y: 54, word: 'happy', zh: '开心的', sentence: "How are you today? I'm happy!", sentenceZh: '你今天好吗？我很开心！', clipWord: 'w_happy', clipSent: 's_happy' },
          { id: 'cold', x: 28, y: 54, word: 'cold', zh: '冷的', sentence: "Brrr! I'm cold!", sentenceZh: '好冷呀！', clipWord: 'w_cold', clipSent: 's_cold' },
          { id: 'hot', x: 50, y: 52, word: 'hot', zh: '热的', sentence: "Phew! I'm hot today!", sentenceZh: '今天好热呀！', clipWord: 'w_hot', clipSent: 's_hot' },
          { id: 'thirsty', x: 71, y: 56, word: 'thirsty', zh: '口渴的', sentence: "I'm thirsty! Water, please!", sentenceZh: '我渴了，请给我水！', clipWord: 'w_thirsty', clipSent: 's_thirsty' },
          { id: 'hungry', x: 91, y: 55, word: 'hungry', zh: '饿的', sentence: "I'm hungry! My tummy is rumbling!", sentenceZh: '我饿啦！', clipWord: 'w_hungry', clipSent: 's_hungry' },
        ],
      },
      {
        id: 'u2-ep2',
        badge: '第 2 幕 · 贴心小帮手',
        sceneImg: './assets/scenes/u2_feelings_park.jpg',
        speaker: 'Friend',
        lineEn: "Brrr! I'm cold! Can you help me?",
        lineZh: '小伙伴冻得直发抖！你会递给他什么，并说出哪句暖心英语？',
        clipId: 's_cold',
        kind: 'choice',
        choices: [
          {
            id: 'c-warm',
            labelEn: 'Here is a warm coat! — Thank you!',
            labelZh: '递上暖外套（暖和啦，谢谢你！）',
            tone: 'green',
            correct: true,
            feedbackEn: "Thank you! You're welcome! I'm warm and fine now!",
            feedbackZh: '太贴心了！穿上外套暖呼呼：Thank you! — You’re welcome!',
            clipId: 'm_ok_warm',
          },
          {
            id: 'c-ice',
            labelEn: 'Have some cold ice!',
            labelZh: '递上一块大冰块',
            tone: 'blue',
            correct: false,
            feedbackEn: 'Brrr! Too cold! Give him a warm coat!',
            feedbackZh: '哈哈更冷啦！冷的时候要送暖外套哦！',
          },
        ],
      },
    ],
    puzzles: [
      {
        id: 'u2-p1',
        questionEn: 'How are you today?',
        questionZh: '礼貌回应问候（拼出：我很好，谢谢！）',
        targetEn: "I'm fine, thank you!",
        targetZh: '我很好，谢谢你！',
        clipId: 's_fine',
        solution: ['im', 'fine', 'ty'],
        blocks: [
          { id: 'im', text: "I'm", role: 'frame' },
          { id: 'fine', text: 'fine,', role: 'target' },
          { id: 'cold', text: 'cold,', role: 'he' },
          { id: 'ty', text: 'thank you!', role: 'frame' },
        ],
        hintZh: '按顺序点：I’m → fine, → thank you!',
      },
    ],
    chantTitle: 'How Are You Today? · 心情节拍歌',
    chantLines: [
      { en: 'How are you? How are you today?', zh: '你今天怎么样？', beats: 4 },
      { en: "I'm fine, thank you! I'm happy!", zh: '我很好，谢谢！我很开心！', beats: 4 },
      { en: "Brrr, I'm cold! Phew, I'm hot!", zh: '好冷呀！好热呀！', beats: 4 },
      { en: "Thank you! — You're welcome!", zh: '谢谢你！— 不客气！', beats: 4 },
    ],
    allSentences: [
      { tag: '核心问候', qEn: 'How are you today?', en: "I'm fine, thank you!", zh: '我很好，谢谢！', clipId: 's_fine' },
      { tag: '表达心情', en: "I'm happy today!", zh: '我今天很开心！', clipId: 's_happy' },
      { tag: '身体感受', en: "Brrr! I'm cold! / Phew! I'm hot!", zh: '我很冷！/ 我很热！', clipId: 's_cold' },
      { tag: '身体感受', en: "I'm hungry! / I'm thirsty!", zh: '我饿了！/ 我渴了！', clipId: 's_thirsty' },
    ],
  },

  {
    id: 'u3',
    lessonCn: '一年级 第3课',
    titleEn: 'What do you take to school?',
    titleZh: '阳光教室 · 上学带什么文具',
    accent: '#228BE6',
    episodes: [
      {
        id: 'u3-ep1',
        badge: '第 1 幕 · 整理小书桌',
        sceneImg: './assets/scenes/u3_school_classroom.jpg',
        speaker: 'Teacher',
        lineEn: 'What do you take to school? Tap the school things on the desk!',
        lineZh: '点一点阳光课桌上的文具，大声说出你带去学校的每一件宝贝！',
        clipId: 'u3_bq',
        kind: 'hotspots',
        hotspots: [
          { id: 'schoolbag', x: 11, y: 62, word: 'schoolbag', zh: '书包', sentence: 'I take a schoolbag to school!', sentenceZh: '我带书包去学校！', clipWord: 'w_schoolbag', clipSent: 's_schoolbag' },
          { id: 'pencil', x: 23, y: 74, word: 'pencil', zh: '铅笔', sentence: 'A pencil for you! Thank you!', sentenceZh: '给你一支铅笔！谢谢！', clipWord: 'w_pencil', clipSent: 's_pencil' },
          { id: 'pencil_case', x: 34, y: 73, word: 'pencil case', zh: '文具盒', sentence: 'I have a new pencil case!', sentenceZh: '我有一个新文具盒！', clipWord: 'w_pencil_case', clipSent: 's_pencil_case' },
          { id: 'ruler', x: 48, y: 74, word: 'ruler', zh: '尺子', sentence: "Look at my ruler. It's nice!", sentenceZh: '看我的尺子，真好看！', clipWord: 'w_ruler', clipSent: 's_ruler' },
          { id: 'eraser', x: 57, y: 74, word: 'eraser', zh: '橡皮', sentence: 'This is my eraser. An eraser for you!', sentenceZh: '这是我的橡皮！', clipWord: 'w_eraser', clipSent: 's_eraser' },
          { id: 'book', x: 77, y: 66, word: 'book', zh: '书本', sentence: 'This is my book. I love reading!', sentenceZh: '这是我的书！', clipWord: 'w_book', clipSent: 's_book' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'u3-p1',
        questionEn: 'What do you take to school?',
        questionZh: '拼出：我带一个书包去学校！',
        targetEn: 'I take a schoolbag!',
        targetZh: '我带一个书包！',
        clipId: 's_schoolbag',
        solution: ['itake', 'a', 'bag'],
        blocks: [
          { id: 'itake', text: 'I take', role: 'frame' },
          { id: 'a', text: 'a', role: 'frame' },
          { id: 'bag', text: 'schoolbag!', role: 'target' },
          { id: 'pot', text: 'pot!', role: 'she' },
        ],
        hintZh: '按顺序点：I take → a → schoolbag!',
      },
    ],
    chantTitle: 'Pack My Schoolbag · 文具节奏歌',
    chantLines: [
      { en: 'What do you take to school?', zh: '你带什么去上学？', beats: 4 },
      { en: 'A schoolbag, a pencil, a ruler!', zh: '书包、铅笔和尺子！', beats: 4 },
      { en: 'A book, an eraser, a pencil case!', zh: '书本、橡皮和文具盒！', beats: 4 },
      { en: 'A pencil for you! — Thank you!', zh: '给你一支铅笔！— 谢谢！', beats: 4 },
    ],
    allSentences: [
      { tag: '单元大问题', qEn: 'What do you take to school?', en: 'I take a schoolbag to school!', zh: '我带书包去学校！', clipId: 's_schoolbag' },
      { tag: '展示文具', en: 'I have a new pencil case!', zh: '我有一个新文具盒！', clipId: 's_pencil_case' },
      { tag: '分享对话', qEn: 'A pencil for you!', en: 'Thank you!', zh: '给你一支铅笔！— 谢谢！', clipId: 's_pencil' },
    ],
  },

  {
    id: 'u4',
    lessonCn: '一年级 第4课',
    titleEn: 'What can you do?',
    titleZh: '公园才艺秀 · 我会做什么',
    accent: '#7950F2',
    episodes: [
      {
        id: 'u4-ep1',
        badge: '第 1 幕 · 阳光草地才艺秀',
        sceneImg: './assets/scenes/u4_abilities_park.jpg',
        speaker: 'Host',
        lineEn: 'What can you do? Tap each friend in the park!',
        lineZh: '点一点阳光草地上大显身手的小伙伴，听听他们都会什么本领！',
        clipId: 'u4_bq',
        kind: 'hotspots',
        hotspots: [
          { id: 'sing', x: 11, y: 57, word: 'sing', zh: '唱歌', sentence: 'I can sing! La la la!', sentenceZh: '我会唱歌！啦啦啦！', clipWord: 'w_sing', clipSent: 's_sing' },
          { id: 'dance', x: 30, y: 54, word: 'dance', zh: '跳舞', sentence: 'I can dance! Look at me!', sentenceZh: '我会跳舞！看我呀！', clipWord: 'w_dance', clipSent: 's_dance' },
          { id: 'read', x: 49, y: 54, word: 'read', zh: '阅读', sentence: 'I can read a book!', sentenceZh: '我会读书！', clipWord: 'w_read', clipSent: 's_read' },
          { id: 'draw', x: 63, y: 59, word: 'draw', zh: '画画', sentence: 'I can draw a flower!', sentenceZh: '我会画一朵花！', clipWord: 'w_draw', clipSent: 's_draw' },
          { id: 'jump', x: 85, y: 46, word: 'jump', zh: '跳跃', sentence: 'Boing! I can jump high!', sentenceZh: '我会跳得很高！', clipWord: 'w_jump', clipSent: 's_jump' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'u4-p1',
        questionEn: 'What can you do?',
        questionZh: '拼出：我会画一朵花！',
        targetEn: 'I can draw a flower!',
        targetZh: '我会画一朵花！',
        clipId: 's_draw',
        solution: ['ican', 'draw', 'flower'],
        blocks: [
          { id: 'ican', text: 'I can', role: 'frame' },
          { id: 'draw', text: 'draw', role: 'target' },
          { id: 'sing', text: 'sing', role: 'he' },
          { id: 'flower', text: 'a flower!', role: 'target' },
        ],
        hintZh: '按顺序点：I can → draw → a flower!',
      },
    ],
    chantTitle: 'I Can Do It! · 本领节奏歌',
    chantLines: [
      { en: 'What can you do? What can you do?', zh: '你会做什么？', beats: 4 },
      { en: 'I can sing! I can dance!', zh: '我会唱歌！我会跳舞！', beats: 4 },
      { en: 'I can read! I can draw a flower!', zh: '我会读书！我会画一朵花！', beats: 4 },
      { en: 'I can run! I can jump high!', zh: '我会跑！我会跳得高！', beats: 4 },
    ],
    allSentences: [
      { tag: '核心问答', qEn: 'What can you do?', en: 'I can sing! La la la!', zh: '我会唱歌！', clipId: 's_sing' },
      { tag: '核心问答', en: 'I can dance! Look at me!', zh: '我会跳舞！', clipId: 's_dance' },
      { tag: '本领表达', en: 'I can draw a flower!', zh: '我会画一朵花！', clipId: 's_draw' },
    ],
  },

  {
    id: 'u5',
    lessonCn: '一年级 第5课',
    titleEn: 'What is your favourite animal?',
    titleZh: '小桥池塘 · 萌宠好朋友',
    accent: '#2F9E44',
    episodes: [
      {
        id: 'u5-ep1',
        badge: '第 1 幕 · 小桥池塘遇萌宠',
        sceneImg: './assets/scenes/u5_animals_park.jpg',
        speaker: 'Park Guide',
        lineEn: 'What is your favourite animal? Tap the cute pets by the pond!',
        lineZh: '阳光照在公园小桥与池塘上！点一点草地、桥栏与池塘里的小动物吧！',
        clipId: 'u5_bq',
        kind: 'hotspots',
        hotspots: [
          { id: 'dog', x: 19, y: 58, word: 'dog', zh: '小狗', sentence: 'My favourite animal is the dog. Woof, woof!', sentenceZh: '我最喜欢的动物是小狗！', clipWord: 'w_dog', clipSent: 's_dog' },
          { id: 'cat', x: 40, y: 54, word: 'cat', zh: '小猫', sentence: 'My favourite animal is the cat. Meow, meow!', sentenceZh: '我最喜欢的动物是小猫！', clipWord: 'w_cat', clipSent: 's_cat' },
          { id: 'bird', x: 50, y: 50, word: 'bird', zh: '小鸟', sentence: 'Look at the bird! Tweet, tweet! It can fly!', sentenceZh: '看小鸟，它会飞！', clipWord: 'w_bird', clipSent: 's_bird' },
          { id: 'fish', x: 64, y: 75, word: 'fish', zh: '小鱼', sentence: 'Look at the fish! Blub, blub! It can swim!', sentenceZh: '看小鱼，它会游泳！', clipWord: 'w_fish', clipSent: 's_fish' },
          { id: 'tortoise', x: 87, y: 60, word: 'tortoise', zh: '小乌龟', sentence: 'This is a green tortoise. Walk slowly!', sentenceZh: '这是一只绿色小乌龟！', clipWord: 'w_tortoise', clipSent: 's_tortoise' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'u5-p1',
        questionEn: 'What is your favourite animal?',
        questionZh: '拼出：我最喜欢的动物是小狗。',
        targetEn: 'My favourite animal is the dog.',
        targetZh: '我最喜欢的动物是小狗。',
        clipId: 's_dog',
        solution: ['fav', 'is', 'dog'],
        blocks: [
          { id: 'fav', text: 'My favourite animal', role: 'frame' },
          { id: 'is', text: 'is', role: 'frame' },
          { id: 'dog', text: 'the dog.', role: 'target' },
          { id: 'cat', text: 'the cat.', role: 'she' },
        ],
        hintZh: '按顺序点：My favourite animal → is → the dog.',
      },
    ],
    chantTitle: 'My Favourite Animal · 萌宠歌谣',
    chantLines: [
      { en: 'What is your favourite animal?', zh: '你最喜欢什么动物？', beats: 4 },
      { en: 'Dog says woof! Cat says meow!', zh: '小狗汪汪！小猫喵喵！', beats: 4 },
      { en: 'Bird can fly! Fish can swim!', zh: '小鸟会飞！小鱼会游！', beats: 4 },
      { en: 'Cute hamster and green tortoise!', zh: '可爱仓鼠和绿色小乌龟！', beats: 4 },
    ],
    allSentences: [
      { tag: '单元大问题', qEn: 'What is your favourite animal?', en: 'My favourite animal is the dog.', zh: '我最喜欢的动物是小狗。', clipId: 's_dog' },
      { tag: '描述本领', en: 'Look at the bird! It can fly!', zh: '看小鸟！它会飞！', clipId: 's_bird' },
      { tag: '描述本领', en: 'Look at the fish! It can swim!', zh: '看小鱼！它会游泳！', clipId: 's_fish' },
    ],
  },

  {
    id: 'u6',
    lessonCn: '一年级 第6课',
    titleEn: 'What colours can you see?',
    titleZh: '彩虹公园 · 你能看到什么颜色',
    accent: '#E64980',
    episodes: [
      {
        id: 'u6-ep1',
        badge: '第 1 幕 · 阳光彩虹花园',
        sceneImg: './assets/scenes/u6_colours_garden.jpg',
        speaker: 'Artist',
        lineEn: 'What colours can you see? Tap the colours in the sunlit garden!',
        lineZh: '点一点阳光花园里的颜料罐与彩球，大声说出你看到的每一种颜色！',
        clipId: 'u6_bq',
        kind: 'hotspots',
        hotspots: [
          { id: 'red', x: 30, y: 61, word: 'red', zh: '红色', sentence: "What colour is it? It's red! I can see red!", sentenceZh: '它是红色的！', clipWord: 'w_red', clipSent: 's_red' },
          { id: 'yellow', x: 41, y: 61, word: 'yellow', zh: '黄色', sentence: "What colour is it? It's yellow!", sentenceZh: '它是黄色的！', clipWord: 'w_yellow', clipSent: 's_yellow' },
          { id: 'blue', x: 51, y: 61, word: 'blue', zh: '蓝色', sentence: "What colour is it? It's blue! I can see blue!", sentenceZh: '它是蓝色的！', clipWord: 'w_blue', clipSent: 's_blue' },
          { id: 'green', x: 61, y: 61, word: 'green', zh: '绿色', sentence: "What colour is it? It's green!", sentenceZh: '它是绿色的！', clipWord: 'w_green', clipSent: 's_green' },
          { id: 'white', x: 82, y: 61, word: 'white', zh: '白色', sentence: "What colour is it? It's white like a cloud!", sentenceZh: '像白云一样是白色的！', clipWord: 'w_white', clipSent: 's_white' },
        ],
      },
    ],
    puzzles: [
      {
        id: 'u6-p1',
        questionEn: 'What colours can you see?',
        questionZh: '拼出：我能看到蓝色！',
        targetEn: 'I can see blue!',
        targetZh: '我能看到蓝色！',
        clipId: 's_blue',
        solution: ['ican', 'see', 'blue'],
        blocks: [
          { id: 'ican', text: 'I can', role: 'frame' },
          { id: 'see', text: 'see', role: 'frame' },
          { id: 'blue', text: 'blue!', role: 'he' },
          { id: 'red', text: 'red!', role: 'she' },
        ],
        hintZh: '按顺序点：I can → see → blue!',
      },
    ],
    chantTitle: 'Rainbow Colours · 彩虹颜色歌',
    chantLines: [
      { en: 'What colours can you see?', zh: '你能看到什么颜色？', beats: 4 },
      { en: 'Red and yellow! Bright and sunny!', zh: '红与黄！灿烂明亮！', beats: 4 },
      { en: 'Blue and green! Sky and grass!', zh: '蓝与绿！蓝天青草！', beats: 4 },
      { en: 'Black and white! What a rainbow!', zh: '黑与白！五彩缤纷！', beats: 4 },
    ],
    allSentences: [
      { tag: '单元大问题', qEn: 'What colours can you see?', en: 'I can see red, yellow and blue!', zh: '我能看到红、黄、蓝色！', clipId: 's_red' },
      { tag: '颜色问答', qEn: 'What colour is it?', en: "It's green! / It's white!", zh: '它是绿色的 / 它是白色的！', clipId: 's_green' },
    ],
  },
];

export function getUnitBook(id: string): UnitEpisodeBook {
  return UNIT_BOOKS.find((u) => u.id === id) || UNIT_BOOKS[0];
}
