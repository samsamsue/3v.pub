import type { UIThemeId } from '../types/game';

export interface UIThemeSpec {
  id: UIThemeId;
  shortLabel: string;
  name: string;
  badge: string;
  summary: string;
  panelClass: string;
  panelStrongClass: string;
  borderAccent: string;
  titleFontClass: string;
  hpBarClass: string;
  mpBarClass: string;
  expBarClass: string;
  skillSlotClass: string;
  primaryBtnClass: string;
  minimapFrameClass: string;
  usesGlobes?: boolean;
  usesSealStamp?: boolean;
}

export const UI_THEMES: Record<UIThemeId, UIThemeSpec> = {
  obsidian_gold: {
    id: 'obsidian_gold',
    shortLabel: '方案 A',
    name: '暗黑鎏金 · 现代极简',
    badge: '推荐 · 视野85%+',
    summary: '黑曜石半透明磨砂 + 极细拉丝暗金边 + 微光锐利图标，次世代暗黑武侠质感',
    panelClass:
      'bg-[#0a0d14]/72 backdrop-blur-md border border-[#d4af37]/35 shadow-[0_8px_32px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(245,215,130,0.16)]',
    panelStrongClass:
      'bg-[#0b0e16]/90 backdrop-blur-xl border border-[#d4af37]/50 shadow-[0_20px_60px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(245,215,130,0.22)]',
    borderAccent: '#d4af37',
    titleFontClass: 'tracking-wider font-semibold text-[#f3dfb0]',
    hpBarClass: 'bg-gradient-to-r from-[#7f1d1d] via-[#dc2626] to-[#f87171]',
    mpBarClass: 'bg-gradient-to-r from-[#1e3a8a] via-[#2563eb] to-[#60a5fa]',
    expBarClass: 'bg-gradient-to-r from-[#b45309] via-[#f59e0b] to-[#fde68a]',
    skillSlotClass:
      'bg-[#0e121c]/85 border border-[#d4af37]/45 hover:border-[#fde68a] shadow-[inset_0_0_12px_rgba(0,0,0,0.85)] rounded-lg',
    primaryBtnClass:
      'bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] font-bold border border-[#fef08a]/60 shadow-[0_0_16px_rgba(212,175,55,0.4)] hover:brightness-110',
    minimapFrameClass:
      'rounded-xl bg-[#0a0d14]/75 border border-[#d4af37]/40 shadow-[0_8px_28px_rgba(0,0,0,0.7)]',
  },

  ink_jade: {
    id: 'ink_jade',
    shortLabel: '方案 B',
    name: '新国风 · 工笔水墨玉石',
    badge: '东方雅韵 · 朱砂印',
    summary: '青黛宣纸半透明底 + 翡翠玉石质感血条 + 朱砂印章按钮 + 书法飘逸标题',
    panelClass:
      'bg-gradient-to-br from-[#172529]/82 via-[#1c2b30]/80 to-[#131d21]/84 backdrop-blur-md border border-[#9fd3c7]/35 shadow-[0_10px_30px_rgba(6,16,18,0.6),inset_0_0_24px_rgba(196,232,222,0.08)]',
    panelStrongClass:
      'bg-gradient-to-br from-[#19282c]/94 via-[#1f3136]/94 to-[#131e22]/96 backdrop-blur-xl border border-[#a8dcd0]/50 shadow-[0_24px_60px_rgba(5,14,16,0.85),inset_0_0_32px_rgba(196,232,222,0.1)]',
    borderAccent: '#74c6b5',
    titleFontClass: 'font-serif-cn tracking-[0.14em] font-bold text-[#e6f3ee]',
    hpBarClass: 'bg-gradient-to-r from-[#0f5132] via-[#198754] to-[#5eead4]',
    mpBarClass: 'bg-gradient-to-r from-[#164e63] via-[#0e7490] to-[#67e8f9]',
    expBarClass: 'bg-gradient-to-r from-[#92400e] via-[#d97706] to-[#fcd34d]',
    skillSlotClass:
      'bg-[#132024]/85 border border-[#88c9bc]/45 hover:border-[#d8f3ec] shadow-[inset_0_0_14px_rgba(116,198,181,0.16)] rounded-full',
    primaryBtnClass:
      'bg-gradient-to-b from-[#c9382b] to-[#8f1d14] text-[#fdf2e9] font-serif-cn font-bold border-2 border-[#f3b6a4]/65 shadow-[0_4px_18px_rgba(185,28,28,0.5)] hover:brightness-110',
    minimapFrameClass:
      'rounded-full bg-[#132024]/82 border-2 border-[#88c9bc]/55 shadow-[0_8px_28px_rgba(5,16,18,0.75),inset_0_0_20px_rgba(116,198,181,0.14)]',
    usesSealStamp: true,
  },

  classic_bronze: {
    id: 'classic_bronze',
    shortLabel: '方案 C',
    name: '经典征途 · 高清重制复古',
    badge: '老征途情怀 · 血魔球',
    summary: '4K矢量青铜龙纹雕花框 + 经典红蓝血魔玻璃球 + 厚重锻造金属流光键',
    panelClass:
      'bg-gradient-to-b from-[#2b1f15]/90 via-[#1d140e]/92 to-[#140d09]/95 border-2 border-[#b98339] shadow-[0_10px_28px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,219,140,0.45),inset_0_-2px_6px_rgba(0,0,0,0.8)]',
    panelStrongClass:
      'bg-gradient-to-b from-[#312217]/96 via-[#20160f]/97 to-[#150e0a]/98 border-2 border-[#d49b46] shadow-[0_24px_64px_rgba(0,0,0,0.9),inset_0_2px_0_rgba(255,224,150,0.5)]',
    borderAccent: '#d49b46',
    titleFontClass: 'font-epic tracking-wider font-bold text-[#ffd984] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]',
    hpBarClass: 'bg-gradient-to-b from-[#ef4444] via-[#b91c1c] to-[#7f1d1d]',
    mpBarClass: 'bg-gradient-to-b from-[#3b82f6] via-[#1d4ed8] to-[#1e3a8a]',
    expBarClass: 'bg-gradient-to-b from-[#facc15] via-[#ca8a04] to-[#854d0e]',
    skillSlotClass:
      'bg-gradient-to-b from-[#332418] to-[#19110b] border-2 border-[#c88d3b] hover:border-[#ffe08a] shadow-[inset_0_2px_4px_rgba(255,214,130,0.28),0_4px_10px_rgba(0,0,0,0.8)] rounded-md',
    primaryBtnClass:
      'bg-gradient-to-b from-[#e6ae4c] via-[#b87923] to-[#78480f] text-[#fff8e6] font-epic font-bold border-2 border-[#ffe49e] shadow-[0_4px_18px_rgba(212,155,70,0.5)] hover:brightness-110',
    minimapFrameClass:
      'rounded-full bg-[#1a120b]/92 border-[3px] border-[#c88d3b] shadow-[0_0_0_2px_#3d2814,0_10px_28px_rgba(0,0,0,0.85)]',
    usesGlobes: true,
  },
};

export const THEME_LIST: UIThemeSpec[] = [
  UI_THEMES.obsidian_gold,
  UI_THEMES.ink_jade,
  UI_THEMES.classic_bronze,
];
