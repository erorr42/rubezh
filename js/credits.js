'use strict';
/* Авторы моделей. Лицензия CC BY 4.0 требует назвать автора, источник и изменения. */
const CREDITS = [
  ['Керамбит', 'Karambit', 'Diamonddogkz', 'dfd7606f189a413681305a39b8841ce8'],
  ['Коготь', 'Talon knife', 'Ryze3D', '5437e8ae5d9d49f5a23482c4d777bc6a'],
  ['Бабочка', 'Butterfly Knife NOX Balisong', 'frobin', 'e2b7ed11b1b443c69bb6b3d7ce9aeed8'],
  ['Стилет', 'Italian stiletto', 'dokazvo', '9c0281471ad54cadb87232d2e8b8c2dc'],
  ['Нож M9', 'M9 bayonet', 'michaelkarel', 'eb61a59f65e449d2a2eabbaef76a4a43'],
  ['Перчатки', 'Gloves for FPS', 'bobeer', '3b321da343714e9597e3e86af8a0a7a6'],
  ['EOTech 553', 'EOTech 553', 'yarogor', '8d1191779e1c4a66a98e122f7551c305'],
  ['Micro T-2', 'Aimpoint Micro T-2', 'VIE_Flamingo', 'be3f383c20f24edf9c780cd4e8ce8da1'],
  ['ACOG', 'ACOG', 'STALKER72', '288607145bde4f549197f0059e59d9d9'],
  ['SpecterDR', 'Elcan SpecterDR', '417000', 'bd572da596454a85ae1d8454276d48b7'],
  ['RMR', 'Trijicon RMR', '417000', '6aaefa669d9d4e65890f6d9f18abf0f3'],
  ['ОКП-7', 'OKP-7', '417000', '0664ff42af0a4e5fa22c31d940db1bbb'],
  ['Nightforce ATACR', 'Nightforce ATACR', 'ense7en', '2ae2ddbc7ee049e3afcc3117f4ce6aa5'],
  ['ПСО-1-1', 'PSO-1-1', 'valterjherson1', '423a3bd9e2344f26b3aff82e0ae185d7'],
  ['Крепление прицела', 'Vortex Razor', 'GoldbergR', '6bf44aca5fb645e6bb5791d14d311d73'],
  ['Глушители', 'Suppressors 10 pack', 'TheWarVet', '3a3c123f94a446589873b1d4df53c83c'],
  ['Дульные тормоза', '10 muzzle brakes', 'valterjherson1', '2c11b7ad550448f0bc67284af358e798'],
  ['PEQ-15', 'PEQ-15', 'martintruong', '10297c09417949e8ac10ea6ededee68b'],
  ['Рукоять AFG', 'Magpul AFG', 'notcplkerry', 'a92a52cbb5854f7c8e33507f579073f7'],
  ['Рукоять RVG', 'Magpul RVG', 'notcplkerry', '86b3580a65c441db9d3401712c5c9b6d'],
  ['Сошки', 'Harris bipod', 'GoldbergR', 'daa7dd1e247e453496974a5d252396f4'],
  ['Фонарь', 'SureFire M952V', 'RedRogueXIII', '208f42ab474b40f08453ee8df016a8e6'],
  ['Рукоять РК-3', 'Zenitco RK-3', 'suspensy', '5a6f6a9ad0a848d9bdaa7985532c06da'],
  ['Цевьё M-LOK, приклад MOE SL, магазин PMAG', 'URGI AR-15 Custom', 'Rendy K', 'dcf685bde01748f5b859e7d1396c2291'],
  ['Цевья KAC и RIS II', 'Low-Poly Mk18/CQBR parts collection', 'notcplkerry', '4a838877f8d44225a6d52c14b1792b68'],
  ['Цевьё Б-10М, приклад ПТ-1, магазин АК-74', 'low-poly AK-74M Zenitco', 'D_U', '35ad8e37a513453cbbbd04064fa5fb79'],
  ['Цевьё и приклад АК-74М', 'Low-Poly AK-74M', 'notcplkerry', 'e74e7e34e8d44c12a3701aa4d3d33167'],
  ['Деревянное цевьё АК', 'AKS-74 (game ready)', 'Armored Wave', '896cdfacb60948bd89918a152d25c658'],
  ['Снайперский приклад', 'AR15 M4 M16 Sniper Rifle Stock', 'Socksthecat', '98cda92940374da49c55d62f3b2f5a2a'],
  ['Дробовик', 'Remington 870 Police Magnum 12 Gauge Shotgun', 'haoliu95 (8sianDude)', 'eea11de7e9d24b6683962b8388c319eb'],
  ['СВ-98', 'SV-98 Sniper Rifle', 'jeandiz', '9167543c8cee476a9c027dd9e6f5aee4'],
  ['ПКП «Печенег»', 'PKP_pecheneg', 'chipmunkman', 'ee7b308b1a7d45479776aa1ca57faf0f'],
  ['Мешки с песком', 'Sandbags', 'Evanz', '8cda4370170746d393aa311a7c080c50'],
  ['УАЗ-452', 'UAZ-452', 'egelsky', '4f45aa2e9180437b9687b3d567069ca9'],
  ['ГАЗ-24', 'GAZ-24', 'egelsky', '8492f930a3b64b52a24b7c4dff9f7b4f'],
  ['Москвич', 'Moskvitch', 'pinokio21', '34d6c2c308d24d6c849b1ce604dba409'],
  ['Сгоревшие машины', 'Burned-out cars', 'kryik1023', '701066df6b914fd08318524c7ccd96a7'],
];
function initCredits() {
  const lk = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  $('crl').innerHTML = CREDITS.map(c => `<li><span>${c[0]}</span>${lk('https://sketchfab.com/3d-models/x-' + c[3], c[1])}<i>${c[2]}</i></li>`).join('');
  $('bcr').onclick = () => { $('cred').hidden = false; $('crx').focus(); }; $('crx').onclick = () => { $('cred').hidden = true; }; $('cred').addEventListener('keydown', e => { if (e.key === 'Escape') $('cred').hidden = true; });
}
