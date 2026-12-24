'use strict';
/* Все игровые данные: патроны, модули, оружие. Менять баланс — здесь. */

// v — нач. скорость м/с, k — коэффициент сопротивления (dv/dt = -k*v^2), dmg — урон, pen — пробитие, ad — урон броне
const AMMO = {
  '5.45x39': [
    { id: 'ps', n: '5.45 ПС гс', v: 890, k: .00112, dmg: 53, pen: 28, ad: .35, rec: 0 },
    { id: 'bt', n: '5.45 БТ (трассер)', v: 880, k: .00112, dmg: 48, pen: 37, ad: .43, rec: 2, tr: 0xff5030 },
    { id: 'bs', n: '5.45 БС (бронебойный)', v: 830, k: .00105, dmg: 43, pen: 54, ad: .57, rec: 5 },
    { id: 'hp', n: '5.45 HP (экспансивный)', v: 884, k: .00135, dmg: 76, pen: 9, ad: .15, rec: -3 }],
  '5.56x45': [
    { id: 'm855', n: '5.56 M855', v: 922, k: .00108, dmg: 54, pen: 31, ad: .37, rec: 0 },
    { id: 'm856', n: '5.56 M856A1 (трассер)', v: 874, k: .0011, dmg: 52, pen: 38, ad: .52, rec: 2, tr: 0xff4a28 },
    { id: 'm995', n: '5.56 M995 (бронебойный)', v: 1013, k: .00115, dmg: 42, pen: 53, ad: .58, rec: 6 },
    { id: 'hp', n: '5.56 HP (экспансивный)', v: 947, k: .0013, dmg: 79, pen: 7, ad: .15, rec: -3 }],
  '7.62x39': [
    { id: 'ps', n: '7.62 ПС', v: 718, k: .00125, dmg: 57, pen: 35, ad: .52, rec: 0 },
    { id: 't45', n: '7.62 Т-45М (трассер)', v: 720, k: .00125, dmg: 62, pen: 30, ad: .46, rec: 0, tr: 0x58ff66 },
    { id: 'bp', n: '7.62 БП (бронебойный)', v: 730, k: .0012, dmg: 58, pen: 47, ad: .63, rec: 5 },
    { id: 'hp', n: '7.62 HP (экспансивный)', v: 754, k: .0015, dmg: 87, pen: 15, ad: .35, rec: -4 }],
  '7.62x51': [
    { id: 'm80', n: '7.62 M80', v: 833, k: .00078, dmg: 80, pen: 43, ad: .66, rec: 0 },
    { id: 'm62', n: '7.62 M62 (трассер)', v: 816, k: .00082, dmg: 79, pen: 44, ad: .75, rec: 2, tr: 0xff4a28 },
    { id: 'm61', n: '7.62 M61 (бронебойный)', v: 849, k: .00072, dmg: 70, pen: 64, ad: .83, rec: 8 },
    { id: 'uln', n: '7.62 Ultra Nosler', v: 822, k: .0009, dmg: 107, pen: 15, ad: .2, rec: -6 }],
  '9x19': [
    { id: 'pst', n: '9x19 Пст гж', v: 457, k: .0019, dmg: 54, pen: 20, ad: .33, rec: 0 },
    { id: 'gt', n: '9x19 Green Tracer', v: 365, k: .002, dmg: 58, pen: 14, ad: .33, rec: -4, tr: 0x58ff66 },
    { id: 'ap', n: '9x19 AP 6.3', v: 392, k: .0019, dmg: 52, pen: 30, ad: .48, rec: 4 },
    { id: 'rip', n: '9x19 RIP', v: 381, k: .0026, dmg: 102, pen: 2, ad: .11, rec: -5 }],
  '7.62x54R': [
    { id: 'lps', n: '7.62 ЛПС гж', v: 865, k: .00078, dmg: 92, pen: 42, ad: .68, rec: 0 },
    { id: 't46', n: '7.62 Т-46М (трассер)', v: 850, k: .0008, dmg: 92, pen: 40, ad: .7, rec: 2, tr: 0x58ff66 },
    { id: 'bs', n: '7.62 БС (бронебойный)', v: 855, k: .00074, dmg: 80, pen: 70, ad: .85, rec: 8 },
    { id: 'sp', n: '7.62 SP (охотничий)', v: 830, k: .00092, dmg: 112, pen: 24, ad: .3, rec: -4 }],
  /* pel — число поражающих элементов, sp — диаметр осыпи в угловых минутах, урон на одну картечину */
  '12x70': [
    { id: 'buck', n: '12/70 картечь 8,5 мм', v: 387, k: .0052, dmg: 39, pen: 4, ad: .2, rec: 0, pel: 8, sp: 62 },
    { id: 'mag', n: '12/70 картечь «Магнум»', v: 425, k: .0052, dmg: 46, pen: 5, ad: .24, rec: 18, pel: 8, sp: 74 },
    { id: 'fl', n: '12/70 флешетта', v: 320, k: .003, dmg: 25, pen: 31, ad: .26, rec: -4, pel: 8, sp: 68 },
    { id: 'slug', n: '12/70 пуля', v: 440, k: .0031, dmg: 167, pen: 20, ad: .45, rec: 10 }],
};

/* ergo — эргономика (+), rec — отдача % (−лучше), w — кг, vel — скорость %, moa — кучность (множитель), loud — громкость, flash — вспышка */
const M = {
  // --- дульные
  mz_none: { slot: 'muzzle', n: 'Без устройства', loud: 1.05, flash: 1.4 },
  mz_bird: { slot: 'muzzle', n: 'Пламегаситель A2', ergo: -1, rec: -4, w: .06, flash: .55 },
  mz_ak: { slot: 'muzzle', n: 'ДТК 6П20', ergo: -2, rec: -9, w: .11, flash: 1 },
  mz_comp: { slot: 'muzzle', n: 'Компенсатор щелевой', ergo: -3, rec: -13, w: .1, loud: 1.1, flash: 1.2 },
  mz_brake: { slot: 'muzzle', n: 'ДТК многокамерный', ergo: -4, rec: -16, w: .14, loud: 1.15, flash: 1.1 },
  mz_sup: { slot: 'muzzle', n: 'Глушитель SOCOM 556', ergo: -13, rec: -14, w: .5, vel: 1.5, loud: .28, flash: .06, sup: 1 },
  mz_supk: { slot: 'muzzle', n: 'Глушитель короткий QD', ergo: -8, rec: -8, w: .33, vel: .8, loud: .4, flash: .12, sup: 1, short: 1 },
  mz_r8: { slot: 'muzzle', n: 'Цилиндр', loud: 1.05, flash: 1.3 },
  mz_r8c: { slot: 'muzzle', n: 'Чок (кучнее осыпь)', ergo: -1, w: .05, choke: .62, flash: 1.2 },
  mz_sv: { slot: 'muzzle', n: 'Штатный пламегаситель СВ-98', ergo: -1, rec: -8, w: .15, flash: .5 },
  mz_pk: { slot: 'muzzle', n: 'Штатный пламегаситель ПКП', flash: .7 },
  // --- стволы
  r8_b18: { slot: 'barrel', n: 'Ствол 18"', len: .457, w: 1, moa: 1 },
  sv_b65: { slot: 'barrel', n: 'Ствол 650 мм', len: .65, w: 1.9, moa: 1 },
  pk_b65: { slot: 'barrel', n: 'Ствол 658 мм с сошками', len: .658, w: 2.4, moa: 1, bipod: 1 },
  ar_b10: { slot: 'barrel', n: 'Ствол 10.3"', len: .262, ergo: 4, rec: 6, w: .55, vel: -11, moa: 1.25 },
  ar_b14: { slot: 'barrel', n: 'Ствол 14.5"', len: .368, w: .75, vel: 0, moa: 1 },
  ar_b18: { slot: 'barrel', n: 'Ствол 18" матчевый', len: .457, ergo: -6, rec: -4, w: 1, vel: 5, moa: .62 },
  sr_b16: { slot: 'barrel', n: 'Ствол 16"', len: .406, ergo: 3, rec: 4, w: 1.0, vel: -3, moa: 1 },
  sr_b20: { slot: 'barrel', n: 'Ствол 20" матчевый', len: .508, ergo: -4, rec: -3, w: 1.3, vel: 1, moa: .7 },
  mp_b4: { slot: 'barrel', n: 'Ствол 4.5"', len: .114, ergo: 5, rec: 6, w: .25, vel: -6, moa: 1.3 },
  mp_b8: { slot: 'barrel', n: 'Ствол 8"', len: .203, w: .4, vel: 0, moa: 1 },
  ak_b31: { slot: 'barrel', n: 'Ствол 314 мм', len: .314, ergo: 4, rec: 5, w: .6, vel: -8, moa: 1.2 },
  ak_b41: { slot: 'barrel', n: 'Ствол 415 мм', len: .415, w: .8, vel: 0, moa: 1 },
  gl_b1: { slot: 'barrel', n: 'Ствол штатный', len: .114, w: .1, moa: 1 },
  gl_b2: { slot: 'barrel', n: 'Ствол Lone Wolf', len: .128, ergo: -1, rec: -2, w: .12, vel: 2, moa: .8 },
  // --- цевья
  hg_poly: { slot: 'handguard', n: 'Цевьё полимерное', ergo: 3, rec: 0, w: .2, st: 'poly' },
  hg_ris: { slot: 'handguard', n: 'Цевьё KAC RIS', ergo: -2, rec: -3, w: .33, st: 'quad' },
  hg_dd: { slot: 'handguard', n: 'Цевьё Daniel Defense RIS II (песочное)', ergo: -1, rec: -3, w: .31, st: 'dd', tan: 1 },
  hg_mlok: { slot: 'handguard', n: 'Цевьё Geissele M-LOK', ergo: 4, rec: -2, w: .28, st: 'mlok' },
  hg_mlokt: { slot: 'handguard', n: 'Цевьё M-LOK (песочное)', ergo: 4, rec: -2, w: .28, st: 'mlok', tan: 1 },
  hg_akw: { slot: 'handguard', n: 'Цевьё деревянное', ergo: 0, w: .3, st: 'wood' },
  hg_akp: { slot: 'handguard', n: 'Цевьё 6П34 полимерное', ergo: 2, w: .24, st: 'poly' },
  hg_akz: { slot: 'handguard', n: 'Цевьё Зенит Б-10М', ergo: -1, rec: -4, w: .4, st: 'quad' },
  // --- рукоятки
  fg_none: { slot: 'foregrip', n: 'Нет' },
  fg_vert: { slot: 'foregrip', n: 'Magpul RVG', ergo: -2, rec: -6, w: .14, st: 'vert' },
  fg_stub: { slot: 'foregrip', n: 'Magpul RVG короткая', ergo: 3, rec: -3, w: .08, st: 'stub' },
  fg_afg: { slot: 'foregrip', n: 'Угловая Magpul AFG-2', ergo: 5, rec: -2, w: .09, st: 'afg' },
  fg_bip: { slot: 'foregrip', n: 'Сошки Harris', ergo: -6, rec: -2, w: .35, st: 'bipod', bipod: 1 },
  fg_m203: { slot: 'foregrip', n: 'Подствольник M203', ergo: -9, rec: -8, w: 1.4, st: 'gl', gl: 'm406' },
  fg_gp25: { slot: 'foregrip', n: 'Подствольник ГП-25', ergo: -9, rec: -8, w: 1.5, st: 'gl', gl: 'vog' },
  // --- приклады
  st_ctr: { slot: 'stock', n: 'Magpul MOE SL', ergo: 8, rec: -22, w: .25, st: 'ctr' },
  st_moe: { slot: 'stock', n: 'Magpul MOE SL (песочный)', ergo: 10, rec: -20, w: .23, st: 'moe' },
  st_prs: { slot: 'stock', n: 'Приклад снайперский регулируемый', ergo: -4, rec: -31, w: .8, st: 'prs', moa: .92 },
  st_pt1: { slot: 'stock', n: 'Приклад Зенит ПТ-1', ergo: 5, rec: -24, w: .5, st: 'pt1' },
  st_none: { slot: 'stock', n: 'Без приклада', ergo: 14, rec: 12, w: 0, st: 'none' },
  st_akp: { slot: 'stock', n: 'Приклад 6П20 полимерный', ergo: 6, rec: -23, w: .33, st: 'akp' },
  st_akw: { slot: 'stock', n: 'Приклад деревянный', ergo: 3, rec: -26, w: .5, st: 'akw' },
  // --- пистолетные рукоятки
  gr_std: { slot: 'grip', n: 'Штатная', ergo: 0, w: .06 },
  gr_ergo: { slot: 'grip', n: 'Зенит РК-3', ergo: 5, rec: 0, w: .08, st: 'ergo' },
  gr_rub: { slot: 'grip', n: 'Зенит РК-3 (песочная)', ergo: 3, rec: -2, w: .1, st: 'rub', tan: 1 },
  // --- магазины
  mg_ar20: { slot: 'mag', n: 'STANAG 20', cap: 20, ergo: 2, w: .3, len: .115, st: 'steel' },
  mg_ar30: { slot: 'mag', n: 'PMAG 30', cap: 30, ergo: -2, w: .45, len: .165, st: 'pmag' },
  mg_ar40: { slot: 'mag', n: 'PMAG 40', cap: 40, ergo: -6, w: .6, len: .215, st: 'pmag', rl: 1.1 },
  mg_ar60: { slot: 'mag', n: 'SureFire 60', cap: 60, ergo: -15, w: 1, len: .21, st: 'steel', wide: 1.9, rl: 1.3 },
  mg_ak30: { slot: 'mag', n: 'Магазин 30', cap: 30, ergo: -2, w: .5, len: .2, st: 'ak' },
  mg_ak45: { slot: 'mag', n: 'Магазин РПК 45', cap: 45, ergo: -8, w: .7, len: .27, st: 'ak', rl: 1.15 },
  mg_ak60: { slot: 'mag', n: 'Магазин 6Л31, 60', cap: 60, ergo: -13, w: 1, len: .21, st: 'ak', wide: 1.8, rl: 1.25 },
  mg_ak20: { slot: 'mag', n: 'Магазин 20', cap: 20, ergo: 3, w: .35, len: .14, st: 'ak' },
  mg_sr10: { slot: 'mag', n: 'SR-25 10', cap: 10, ergo: 1, w: .35, len: .085, st: 'steel' },
  mg_sr20: { slot: 'mag', n: 'PMAG 20 (7.62)', cap: 20, ergo: -4, w: .65, len: .145, st: 'pmag' },
  mg_mp30: { slot: 'mag', n: 'MPX 30', cap: 30, ergo: -1, w: .4, len: .185, st: 'smg' },
  mg_mp41: { slot: 'mag', n: 'MPX 41', cap: 41, ergo: -5, w: .55, len: .24, st: 'smg', rl: 1.1 },
  mg_gl17: { slot: 'mag', n: 'Glock 17', cap: 17, w: .25, len: .105, st: 'gl' },
  mg_gl33: { slot: 'mag', n: 'Glock 33', cap: 33, ergo: -7, w: .4, len: .185, st: 'gl' },
  mg_r87: { slot: 'mag', n: 'Подствольный, 7 патронов', cap: 7, w: .35 },
  mg_sv10: { slot: 'mag', n: 'Магазин СВ-98, 10', cap: 10, w: .4 },
  mg_pk100: { slot: 'mag', n: 'Короб с лентой, 100', cap: 100, ergo: -8, w: 3.2 },
  // --- тактика
  tc_none: { slot: 'tactical', n: 'Нет' },
  tc_light: { slot: 'tactical', n: 'Фонарь SureFire M952V', ergo: -1, w: .12, light: 1 },
  tc_red: { slot: 'tactical', n: 'ЛЦУ красный', ergo: -1, w: .09, laser: 0xff2010 },
  tc_grn: { slot: 'tactical', n: 'ЛЦУ зелёный', ergo: -1, w: .09, laser: 0x20ff40 },
  tc_peq: { slot: 'tactical', n: 'AN/PEQ-15 (фонарь + ЛЦУ)', ergo: -3, w: .21, light: 1, laser: 0x20ff40 },
  // --- прицелы. R — радиус линзы, len — длина, h — высота оси над планкой, T — тангенс видимого полуполя
  op_iron: { slot: 'optic', n: 'Механический прицел', kind: 'iron', ergo: 0, w: .05 },
  op_t1: { slot: 'optic', n: 'Aimpoint Micro T-2', kind: 'rds', st: 'micro', R: .0121, len: .079, h: .0315, ergo: -1, w: .1, rets: ['dot', 'circledot', 'kobra', 'cross'] },
  op_eo: { slot: 'optic', n: 'EOTech 553', kind: 'rds', st: 'holo', R: .019, len: .13, h: .049, ergo: -3, w: .32, rets: ['circledot', 'dot', 'cross', 'chevron'] },
  op_okp: { slot: 'optic', n: 'ОКП-7', kind: 'rds', st: 'open', R: .02, len: .154, h: .042, ergo: -1, w: .2, rets: ['kobra', 'dot', 'chevron', 'circledot'] },
  op_rmr: { slot: 'optic', n: 'Trijicon RMR', kind: 'rds', st: 'rmr', R: .0115, len: .046, h: .0365, ergo: -1, w: .04, rets: ['dot', 'circledot', 'chevron'] },
  op_acog: { slot: 'optic', n: 'Trijicon ACOG TA31 4x', kind: 'scope', st: 'acog', R: .0168, len: .155, h: .048, T: .235, mags: [4, 4], ergo: -6, w: .45, rets: ['acog', 'mil', 'chevron', 'german'] },
  op_pso: { slot: 'optic', n: 'ПСО-1-1 4x', kind: 'scope', st: 'tube', R: .0145, len: .375, h: .057, T: .225, mags: [4, 4], obj: .017, ergo: -8, w: .6, rets: ['pso', 'mil', 'german'] },
  op_elcan: { slot: 'optic', n: 'ELCAN SpecterDR 1.5–6x', kind: 'scope', st: 'elcan', R: .0178, len: .154, h: .0375, T: .25, mags: [1.5, 6], ergo: -8, w: .65, rets: ['acog', 'mil', 'circledot', 'german'] },
  op_lpvo: { slot: 'optic', n: 'Vortex Razor 1–6x24', kind: 'scope', st: 'tube', R: .0172, len: .26, h: .056, T: .25, mags: [1, 6], obj: .015, ergo: -9, w: .6, rets: ['circledot', 'mil', 'german', 'chevron'] },
  op_hi: { slot: 'optic', n: 'Nightforce ATACR 4–16x42', kind: 'scope', st: 'tube', R: .0178, len: .331, h: .056, T: .235, mags: [4, 16], obj: .026, ergo: -14, w: 1, rets: ['mil', 'tree', 'german', 'pso'] },
};
for (const k in M) M[k].id = k;

const RIFLE_OPT = ['op_iron', 'op_t1', 'op_eo', 'op_okp', 'op_rmr', 'op_acog', 'op_elcan', 'op_lpvo', 'op_hi'];
const TACT = ['tc_none', 'tc_light', 'tc_red', 'tc_grn', 'tc_peq'];
const FG = ['fg_none', 'fg_vert', 'fg_stub', 'fg_afg', 'fg_bip'];
const MZ = ['mz_none', 'mz_bird', 'mz_comp', 'mz_brake', 'mz_sup', 'mz_supk'];
const GR = ['gr_std', 'gr_ergo', 'gr_rub'];

/* recV/recH — градусы на выстрел; moa — базовая кучность; f0 — где начинается ствол в модели */
const WEAPONS = {
  m4: { n: 'M4A1', sub: 'штурмовая винтовка', cal: '5.56x45', plat: 'ar', rpm: 800, modes: ['auto', 'semi'], ergo: 46, recV: .52, recH: .2, moa: 1.6, w: 1.9, rl: 2.5, zeros: [50, 100, 200, 300, 400, 500],
    slots: { muzzle: MZ, barrel: ['ar_b10', 'ar_b14', 'ar_b18'], handguard: ['hg_poly', 'hg_ris', 'hg_dd', 'hg_mlok', 'hg_mlokt'], foregrip: [...FG, 'fg_m203'], tactical: TACT, optic: RIFLE_OPT, mag: ['mg_ar20', 'mg_ar30', 'mg_ar40', 'mg_ar60'], grip: GR, stock: ['st_ctr', 'st_moe', 'st_prs', 'st_none'] },
    def: { muzzle: 'mz_bird', barrel: 'ar_b14', handguard: 'hg_ris', foregrip: 'fg_vert', tactical: 'tc_peq', optic: 'op_eo', mag: 'mg_ar30', grip: 'gr_std', stock: 'st_ctr', ammo: 'm855' } },
  ak74: { n: 'АК-74М', sub: 'автомат Калашникова', cal: '5.45x39', plat: 'ak', rpm: 650, modes: ['auto', 'semi'], ergo: 40, recV: .5, recH: .22, moa: 2.4, w: 2.3, rl: 2.8, zeros: [50, 100, 200, 300, 400, 500],
    slots: { muzzle: ['mz_none', 'mz_ak', 'mz_brake', 'mz_sup', 'mz_supk'], barrel: ['ak_b31', 'ak_b41'], handguard: ['hg_akp', 'hg_akw', 'hg_akz'], foregrip: [...FG, 'fg_gp25'], tactical: TACT, optic: [...RIFLE_OPT, 'op_pso'], mag: ['mg_ak20', 'mg_ak30', 'mg_ak45', 'mg_ak60'], grip: GR, stock: ['st_akp', 'st_akw', 'st_pt1', 'st_ctr', 'st_none'] },
    def: { muzzle: 'mz_ak', barrel: 'ak_b41', handguard: 'hg_akp', foregrip: 'fg_none', tactical: 'tc_none', optic: 'op_okp', mag: 'mg_ak30', grip: 'gr_std', stock: 'st_akp', ammo: 'ps' } },
  akm: { n: 'АКМ', sub: 'автомат Калашникова', cal: '7.62x39', plat: 'ak', rpm: 600, modes: ['auto', 'semi'], ergo: 38, recV: .78, recH: .32, moa: 2.8, w: 2.4, rl: 2.8, zeros: [50, 100, 200, 300, 400],
    slots: { muzzle: ['mz_none', 'mz_ak', 'mz_brake', 'mz_sup', 'mz_supk'], barrel: ['ak_b31', 'ak_b41'], handguard: ['hg_akw', 'hg_akp', 'hg_akz'], foregrip: [...FG, 'fg_gp25'], tactical: TACT, optic: [...RIFLE_OPT, 'op_pso'], mag: ['mg_ak20', 'mg_ak30', 'mg_ak45'], grip: GR, stock: ['st_akw', 'st_akp', 'st_pt1', 'st_ctr', 'st_none'] },
    def: { muzzle: 'mz_none', barrel: 'ak_b41', handguard: 'hg_akw', foregrip: 'fg_none', tactical: 'tc_none', optic: 'op_iron', mag: 'mg_ak30', grip: 'gr_std', stock: 'st_akw', ammo: 'ps' } },
  sr25: { n: 'SR-25', sub: 'марксманская винтовка', cal: '7.62x51', plat: 'ar', big: 1, rpm: 420, modes: ['semi'], ergo: 38, recV: 1.35, recH: .4, moa: 1, w: 2.7, rl: 2.9, zeros: [50, 100, 200, 300, 400, 500, 600],
    slots: { muzzle: MZ, barrel: ['sr_b16', 'sr_b20'], handguard: ['hg_ris', 'hg_dd', 'hg_mlok', 'hg_mlokt'], foregrip: FG, tactical: TACT, optic: RIFLE_OPT, mag: ['mg_sr10', 'mg_sr20'], grip: GR, stock: ['st_ctr', 'st_moe', 'st_prs'] },
    def: { muzzle: 'mz_sup', barrel: 'sr_b20', handguard: 'hg_mlokt', foregrip: 'fg_bip', tactical: 'tc_none', optic: 'op_hi', mag: 'mg_sr20', grip: 'gr_rub', stock: 'st_prs', ammo: 'm80' } },
  mpx: { n: 'SIG MPX', sub: 'пистолет-пулемёт', cal: '9x19', plat: 'ar', smg: 1, rpm: 850, modes: ['auto', 'semi'], ergo: 58, recV: .34, recH: .15, moa: 3, w: 1.7, rl: 2.2, zeros: [25, 50, 100, 150, 200],
    slots: { muzzle: MZ, barrel: ['mp_b4', 'mp_b8'], handguard: ['hg_mlok', 'hg_mlokt', 'hg_ris'], foregrip: FG, tactical: TACT, optic: RIFLE_OPT, mag: ['mg_mp30', 'mg_mp41'], grip: GR, stock: ['st_ctr', 'st_moe', 'st_none'] },
    def: { muzzle: 'mz_supk', barrel: 'mp_b8', handguard: 'hg_mlok', foregrip: 'fg_stub', tactical: 'tc_light', optic: 'op_t1', mag: 'mg_mp30', grip: 'gr_ergo', stock: 'st_ctr', ammo: 'pst' } },
  /* man — перезарядка вручную после каждого выстрела, cyc — сколько она длится */
  r870: { n: 'Remington 870', sub: 'помповый дробовик', cal: '12x70', plat: 'pump', man: 1, cyc: .62, rpm: 90, modes: ['pump'], ergo: 47, recV: 2.7, recH: .7, moa: 5, w: 2.2, rl: 4.6, res: 28, zeros: [25, 50, 100],
    slots: { muzzle: ['mz_r8', 'mz_r8c'], barrel: ['r8_b18'], tactical: TACT, optic: ['op_iron', 'op_t1', 'op_eo', 'op_okp', 'op_rmr'], mag: ['mg_r87'] },
    def: { muzzle: 'mz_r8', barrel: 'r8_b18', tactical: 'tc_none', optic: 'op_iron', mag: 'mg_r87', ammo: 'buck' } },
  sv98: { n: 'СВ-98', sub: 'снайперская винтовка', cal: '7.62x54R', plat: 'bolt', man: 1, cyc: 1.35, big: 1, rpm: 42, modes: ['bolt'], ergo: 34, recV: 2.1, recH: .45, moa: .55, w: 3.6, rl: 3, spare: 3, zeros: [100, 200, 300, 400, 500, 600],
    slots: { muzzle: ['mz_sv', 'mz_sup'], barrel: ['sv_b65'], foregrip: ['fg_none', 'fg_bip'], tactical: TACT, optic: ['op_hi', 'op_lpvo', 'op_elcan', 'op_acog', 'op_t1', 'op_rmr'], mag: ['mg_sv10'] },
    def: { muzzle: 'mz_sv', barrel: 'sv_b65', foregrip: 'fg_bip', tactical: 'tc_none', optic: 'op_hi', mag: 'mg_sv10', ammo: 'lps' } },
  pkp: { n: 'ПКП «Печенег»', sub: 'пулемёт', cal: '7.62x54R', plat: 'pk', rpm: 650, modes: ['auto'], ergo: 26, recV: .74, recH: .36, moa: 2.4, w: 5.4, rl: 6.6, spare: 1, zeros: [100, 200, 300, 400, 500],
    slots: { muzzle: ['mz_pk', 'mz_sup'], barrel: ['pk_b65'], tactical: TACT, optic: RIFLE_OPT, mag: ['mg_pk100'] },
    def: { muzzle: 'mz_pk', barrel: 'pk_b65', tactical: 'tc_none', optic: 'op_iron', mag: 'mg_pk100', ammo: 'lps' } },
  glock: { n: 'Glock 17', sub: 'пистолет', cal: '9x19', plat: 'pistol', side: 1, rpm: 450, modes: ['semi'], ergo: 84, recV: 1.25, recH: .4, moa: 4, w: .55, rl: 1.7, zeros: [25, 50, 100],
    slots: { muzzle: ['mz_none', 'mz_supk'], barrel: ['gl_b1', 'gl_b2'], tactical: TACT, optic: ['op_iron', 'op_rmr'], mag: ['mg_gl17', 'mg_gl33'] },
    def: { muzzle: 'mz_none', barrel: 'gl_b1', tactical: 'tc_light', optic: 'op_iron', mag: 'mg_gl17', ammo: 'pst' } },
};
/* взрывчатка: s — короткое имя, fuse — замедлитель, r — радиус осколков, dmg — урон в упор, ruin — сила пролома, v — скорость, drag — сопротивление,
   boost — разгон двигателем, arm — с какой дальности взводится, life — самоликвидация, jet — длина струи за преградой */
const BOOM = {
  f1: { n: 'Ф-1', s: 'Ф-1', d: 'осколочная', fuse: 3.4, r: 14, dmg: 78, ruin: 1 },
  smk: { n: 'Дымовая M18', s: 'Дым', d: 'закрывает обзор на полминуты', fuse: 1.7, life: 36 },
  fls: { n: 'Светошумовая M84', s: 'Светошум', d: 'слепит и глушит', fuse: 1.7 },
  vog: { n: 'ВОГ-25', s: 'ВОГ-25', r: 10.5, dmg: 66, ruin: .84, v: 76, drag: .0009, arm: 10, life: 14 },
  m406: { n: '40 мм M406', s: 'M406', r: 10.5, dmg: 66, ruin: .84, v: 76, drag: .0009, arm: 10, life: 14 },
  pg7: { n: 'РПГ-7', s: 'РПГ-7', r: 9, dmg: 105, ruin: 1.35, v: 115, boost: 380, drag: .0007, arm: 5, life: 4.5, jet: 5, wave: 4.2, blow: 190 },
  chg: { n: 'Заряд', s: 'заряд', r: 8, dmg: 105, ruin: 1.55, jet: 3, wave: 5, blow: 230 },
};
/* ручные гранаты: вид — где лежит в подсумке */
const NADES = { f1: 'nade', smk: 'smk', fls: 'fls' };
/* наборы взрывчатки: p — рейд и оборона, d — дуэль */
const BKITS = {
  asl: { n: 'Штурмовик', d: 'ослепить, зайти в дом, перебежать открытое место', p: { nade: 2, fls: 2, smk: 2, chg: 1 }, d2: { nade: 1, fls: 1, smk: 1, chg: 1 } },
  rpg: { n: 'Гранатомётчик', d: 'проломить стену издалека', rpg: 1, p: { nade: 1, smk: 1, rk: 3 }, d2: { smk: 1, rk: 1 } },
  sap: { n: 'Подрывник', d: 'свои проходы сквозь стены', p: { nade: 3, smk: 1, chg: 3 }, d2: { nade: 1, smk: 1, chg: 2 } },
};
const BKIT_N = { nade: 'Ф-1', fls: 'Светошумовая', smk: 'Дым', chg: 'Заряд на стену', rk: 'Выстрел к РПГ-7', gl: 'Подствольные' };
const SLOT_N = { muzzle: 'Дульное устройство', barrel: 'Ствол', handguard: 'Цевьё', foregrip: 'Передняя рукоять', tactical: 'Тактический блок', optic: 'Прицел', mag: 'Магазин', grip: 'Рукоять', stock: 'Приклад', ammo: 'Патрон' };
const RET_N = { dot: 'Точка', circledot: 'Кольцо с точкой', kobra: 'Т-образная', cross: 'Перекрестие', chevron: 'Шеврон', acog: 'Шеврон с баллистической шкалой', mil: 'Mil-Dot', tree: 'Ёлочка (MRAD)', german: 'German #4', pso: 'ПСО' };
const RET_COL = { 'Красный': '#ff2a18', 'Зелёный': '#35ff4a', 'Янтарный': '#ffb020', 'Голубой': '#40d0ff', 'Чёрный': '#000000' };
const PART_N = { head: 'Голова', thorax: 'Грудь', stomach: 'Живот', larm: 'Левая рука', rarm: 'Правая рука', lleg: 'Левая нога', rleg: 'Правая нога' };
const PART_HP = { head: 35, thorax: 85, stomach: 70, larm: 60, rarm: 60, lleg: 65, rleg: 65 };
const MODE_N = { auto: 'АВТ', semi: 'ОД', pump: 'помпа', bolt: 'затвор' };

const defOptic = (w, op) => ({ ret: (M[op].rets || ['dot'])[0], col: M[op].kind === 'scope' && op !== 'op_acog' && op !== 'op_pso' && op !== 'op_elcan' ? '#000000' : '#ff2a18', br: .9, size: 1, zero: w.zeros[Math.min(1, w.zeros.length - 1)], shift: 0, riser: (op === 'op_t1' || op === 'op_rmr') && !w.side ? 1 : 0, mag: (M[op].mags || [1])[0] });
function defBuild(id) { const w = WEAPONS[id]; return { w: id, mods: { ...w.def }, opt: defOptic(w, w.def.optic) }; }

/* Скорость и падение пули — тот же интегратор, что и в полёте */
function trajDrop(v0, k, dist) { let x = 0, y = 0, vx = v0, vy = 0, t = 0; const dt = .002; while (x < dist && t < 4) { const v = Math.hypot(vx, vy); vx -= k * v * vx * dt; vy -= (k * v * vy + 9.81) * dt; x += vx * dt; y += vy * dt; t += dt; } return { drop: -y, t, v: Math.hypot(vx, vy) }; }

function calcStats(b) {
  const w = WEAPONS[b.w]; const s = { ergo: w.ergo, w: w.w, moa: w.moa, loud: 1, flash: 1 }; let rec = 0, vel = 0;
  for (const slot in w.slots) { const m = M[b.mods[slot]]; if (!m) continue; s.ergo += m.ergo || 0; rec += m.rec || 0; vel += m.vel || 0; s.w += m.w || 0; s.moa *= m.moa || 1; s.loud *= m.loud ?? 1; s.flash *= m.flash ?? 1; if (m.sup) s.sup = 1; if (m.bipod) s.bipod = 1; if (m.light) s.light = 1; if (m.laser) s.laser = m.laser; }
  const a = AMMO[w.cal].find(x => x.id === b.mods.ammo) || AMMO[w.cal][0]; s.ammo = a;
  s.ergo = Math.max(1, Math.min(100, s.ergo)); s.rec = Math.max(.25, 1 + (rec + a.rec) / 100); s.recV = w.recV * s.rec; s.recH = w.recH * s.rec;
  s.v0 = a.v * (1 + vel / 100); s.cap = M[b.mods.mag].cap; s.sp = a.pel ? a.sp * (M[b.mods.muzzle].choke || 1) : 0; s.rpm = w.rpm; s.reload = w.rl * (M[b.mods.mag].rl || 1) * (1.15 - s.ergo * .003);
  s.ads = .62 - s.ergo * .0042; return s;
}
