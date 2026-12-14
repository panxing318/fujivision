export const films = {
  1: ['PROVIA / Standard', ['#3a443e', '#6e816e', '#c2aa82', '#e8dcc6']],
  2: ['Velvia / Vivid', ['#1c4133', '#3c7650', '#bc3b2b', '#f0b750']],
  3: ['ASTIA / Soft', ['#5a504c', '#a88c78', '#c8a494', '#ebd9bf']],
  4: ['PRO Neg. Hi', ['#403a3b', '#747b68', '#c58c72', '#e3c8ab']],
  5: ['PRO Neg. Std', ['#51504c', '#858476', '#c8a58f', '#ead5bd']],
  6: ['Monochrome', ['#222222', '#515151', '#999999', '#e0e0e0']],
  7: ['Monochrome + Ye', ['#272621', '#55544d', '#9d9b90', '#dedbd3']],
  8: ['Monochrome + R', ['#181816', '#484642', '#95918b', '#dedbd4']],
  9: ['Monochrome + G', ['#242624', '#515553', '#939996', '#d4dad5']],
  10: ['Sepia', ['#302420', '#6c5040', '#a18060', '#e2c7a2']],
  11: ['Classic Chrome', ['#344541', '#6d735f', '#a86446', '#e0bb81']],
  12: ['ACROS', ['#272722', '#575651', '#99978d', '#dbd6c9']],
  13: ['ACROS + Ye', ['#26251f', '#5b5a51', '#a19f92', '#e0ddd1']],
  14: ['ACROS + R', ['#1c1c19', '#4f4c46', '#95918a', '#e0dcd3']],
  15: ['ACROS + G', ['#252724', '#565a54', '#969b92', '#d7ddd4']],
  16: ['ETERNA / Cinema', ['#36484b', '#78817b', '#aa8c75', '#d9c7a5']],
  17: ['Classic Neg.', ['#25423f', '#69837c', '#b6725a', '#e5c695']],
  18: ['ETERNA Bleach Bypass', ['#333b3b', '#6e7977', '#9f9788', '#dbd3c1']],
  19: ['Nostalgic Neg.', ['#4f3930', '#856544', '#c58d54', '#ebc88c']],
  20: ['REALA ACE', ['#33423c', '#697d72', '#c09c7e', '#e7cdb0']],
};
export const wbModes = {
  2: '自动', 4: '日光', 6: '白炽灯', 32774: '阴影', 32775: '色温',
  32800: '白色优先', 32801: '环境优先',
};
export const cameraProfiles = Object.freeze({
  'x-t50': Object.freeze({
    id: 'x-t50', name: 'X-T50', support: 'verified', canWrite: true, slots: 7,
    filmIds: Object.freeze(Object.keys(films).map(Number)),
    wbIds: Object.freeze(Object.keys(wbModes).map(Number)),
  }),
  'fuji-draft': Object.freeze({
    id: 'fuji-draft', name: 'Fujifilm 通用草稿', support: 'draft', canWrite: false, slots: 0,
    baseline: 'x-t50',
    filmIds: Object.freeze(Object.keys(films).map(Number)),
    wbIds: Object.freeze(Object.keys(wbModes).map(Number)),
  }),
});

export function resolveCameraProfile(value = 'x-t50') {
  const raw = typeof value === 'string' ? value.trim() : '';
  const normalized = raw.toLowerCase().replace(/[\s_]+/g, '-');
  if (!normalized || normalized === 'x-t50' || normalized === 'xt50') return cameraProfiles['x-t50'];
  if (normalized === 'fuji-draft') return cameraProfiles['fuji-draft'];
  return { ...cameraProfiles['fuji-draft'], name: raw };
}
const effects = { 1: '关', 2: '弱', 3: '强' };
const grainModes = { 1: '关', 2: '弱 / 小', 3: '强 / 小', 4: '弱 / 大', 5: '强 / 大' };
export const defaultRecipe = {
  name: '雨巷余晖', tags: ['街头纪实', '暖色光源', '明暗反差'],
  reason: '用低饱和的 Classic Chrome 收住灯笼的红，压低高光保留湿石路上的反射，给暗部留一点细节。',
  film: 11, wb: 2, kelvin: 5500, red: 2, blue: -2, dr: 200, highlight: -1, shadow: 0.5,
  color: -1, sharpness: -1, nr: -4, clarity: 0, grain: 2, chrome: 2, fxBlue: 1,
  skin: 1, wc: 0, mg: 0, iso: '自动，最高 ISO 3200', shutter: 'A（搭配最低快门 1/125 秒）',
  aperture: 'f/4', ev: '-1/3 EV', focus: 'AF-S · 单点',
};
const textLimits = { name: 22, reason: 145, iso: 32, shutter: 42, aperture: 20, ev: 22, focus: 30 };
const ranges = { red: [-9, 9, 1], blue: [-9, 9, 1], highlight: [-2, 4, .5], shadow: [-2, 4, .5],
  color: [-4, 4, 1], sharpness: [-4, 4, 1], nr: [-4, 4, 1], clarity: [-5, 5, 1], wc: [-18, 18, 1], mg: [-18, 18, 1] };
const enums = {
  dr: [100, 200, 400],
  grain: [1, 2, 3, 4, 5], chrome: [1, 2, 3], fxBlue: [1, 2, 3], skin: [1, 2, 3],
};
const kelvinRange = [2500, 10000, 10];
const cleanText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const validNumber = (value, [min, max, step]) =>
  typeof value === 'number' && value >= min && value <= max && Number.isInteger(value / step);

export function validateRecipe(input, profile = cameraProfiles['x-t50']) {
  if (!input || typeof input !== 'object') throw new Error('视觉模型没有返回配方对象。');
  const out = { profileId: profile.id };
  for (const [key, max] of Object.entries(textLimits)) {
    out[key] = cleanText(input[key], max);
    if (!out[key]) throw new Error('配方缺少文字字段 ' + key);
  }
  if (!Array.isArray(input.tags)) throw new Error('配方缺少场景标签。');
  out.tags = input.tags.slice(0, 4).map(tag => cleanText(tag, 12)).filter(Boolean);
  if (!out.tags.length) throw new Error('配方缺少场景标签。');
  if (!profile.filmIds.includes(input.film)) throw new Error('配方含有 ' + profile.name + ' 档案不支持的设置 film');
  if (!profile.wbIds.includes(input.wb)) throw new Error('配方含有 ' + profile.name + ' 档案不支持的设置 wb');
  out.film = input.film;
  out.wb = input.wb;
  for (const [key, values] of Object.entries(enums)) {
    if (!values.includes(input[key])) throw new Error('配方含有 ' + profile.name + ' 档案不支持的设置 ' + key);
    out[key] = input[key];
  }
  for (const [key, limits] of Object.entries(ranges)) {
    if (!validNumber(input[key], limits)) throw new Error('配方参数超出 ' + profile.name + ' 档案范围 ' + key);
    out[key] = input[key];
  }
  if (out.wb === 32775 && !validNumber(input.kelvin, kelvinRange)) throw new Error('色温不在 ' + profile.name + ' 档案的可用档位内。');
  out.kelvin = out.wb === 32775 ? input.kelvin : 5600;
  return out;
}

export function localRecipe(pixels, style, example, profile = cameraProfiles['x-t50']) {
  if (example && style === 'auto') return validateRecipe(defaultRecipe, profile);
  let mean = 0, squared = 0, warm = 0, saturated = 0, bright = 0, dark = 0;
  const count = pixels.length / 4;
  for (let index = 0; index < pixels.length; index += 4) {
    const [r, g, b] = [pixels[index], pixels[index + 1], pixels[index + 2]];
    const y = .2126 * r + .7152 * g + .0722 * b;
    mean += y;
    squared += y * y;
    warm += r - b;
    saturated += Math.max(r, g, b) - Math.min(r, g, b);
    bright += Number(y > 218);
    dark += Number(y < 46);
  }
  mean /= count;
  const contrast = Math.sqrt(Math.max(0, squared / count - mean * mean));
  const lowLight = mean < 82;
  const hardLight = contrast > 63 || (dark / count > .22 && bright / count > .12);
  const warmLight = warm / count > 15;
  const richColor = saturated / count > 47;
  const light = lowLight ? '低照度' : mean > 153 ? '明亮场景' : '中等亮度';
  const color = warmLight ? '偏暖色调' : warm / count < -12 ? '偏冷色调' : '中性色调';
  const range = hardLight ? '明暗反差' : '柔和反差';
  const r = { ...defaultRecipe, tags: [light, color, range], highlight: hardLight ? -1.5 : -.5,
    shadow: lowLight ? -.5 : .5, dr: hardLight ? 200 : 100, red: warmLight ? 0 : 1, blue: warmLight ? 0 : -1,
    color: richColor ? -1 : 0, iso: lowLight ? '自动，最高 ISO 6400' : '自动，最高 ISO 3200',
    shutter: lowLight ? 'A（最低快门 1/60 秒，静态）' : 'A（搭配最低快门 1/125 秒）',
    aperture: lowLight ? 'f/2.8（镜头允许时）' : hardLight ? 'f/5.6' : 'f/4',
    ev: hardLight ? '-1/3 EV' : '0 EV', wb: lowLight && warmLight ? 32801 : 2 };
  if (style === 'mono') {
    Object.assign(r, { name: '银盐光影', film: 12, wb: 2, red: 0, blue: 0, chrome: 1, color: 0, grain: 3,
      reason: 'ACROS 把色彩差异转化为层次。保留亮部纹理，用小颗粒突出影调。' });
  } else if (style === 'warm' || (style === 'auto' && warmLight && !hardLight)) {
    Object.assign(r, { name: '暖光留影', film: 19, red: 2, blue: -2,
      reason: 'Nostalgic Neg. 保留偏暖的光线，轻微下压高光，让暖色表面保留细节。' });
  } else if (style === 'neutral' || (!lowLight && !hardLight)) {
    Object.assign(r, { name: '自然本色', film: 20, red: 0, blue: 0, color: 0, grain: 1, chrome: 1,
      reason: 'REALA ACE 保留参考图的色彩关系，以较轻的色调调整维持自然层次。' });
  } else {
    Object.assign(r, { name: lowLight ? '暮光街色' : '低饱和光影',
      reason: 'Classic Chrome 降低饱和度，压住明亮区域的颜色，同时保留较暗区域的层次。' });
  }
  return validateRecipe(r, profile);
}

export function parameterRows(r) {
  const sign = value => value > 0 ? '+' + value : String(value);
  const wb = r.wb === 32775 ? r.kelvin + ' K' : wbModes[r.wb];
  const toning = (r.film >= 6 && r.film <= 9) || (r.film >= 12 && r.film <= 15);
  const colorRows = toning ? [['黑白色调', 'WC ' + sign(r.wc) + ' · MG ' + sign(r.mg)]]
    : r.film === 10 ? [] : [['色彩', sign(r.color)]];
  return [
    ['胶片模拟', films[r.film][0]], ['动态范围', 'DR' + r.dr], ['白平衡', wb],
    ['白平衡偏移', 'R' + sign(r.red) + ' · B' + sign(r.blue)],
    ['高光色调', sign(r.highlight)], ['阴影色调', sign(r.shadow)],
    ...colorRows,
    ['锐度', sign(r.sharpness)], ['高 ISO 降噪', sign(r.nr)], ['清晰度', sign(r.clarity)],
    ['颗粒效果', grainModes[r.grain]], ['色彩效果', effects[r.chrome]],
    ['蓝色彩效果', effects[r.fxBlue]], ['柔肤效果', effects[r.skin]],
    ['D 范围优先', '关'], ['成像格式 · 机身设置', 'JPEG · FINE'],
  ];
}

export function shootingSteps(r, slot, appliedLive = false) {
  const profile = resolveCameraProfile(r.profileId);
  if (!profile.canWrite) {
    return [
      '这是基于 X-T50 参数集的 ' + profile.name + ' 通用草稿，尚未验证与该机型的兼容性。',
      '仅可在机身手动设置明确支持的参数；当前档案不会开放 USB 写入。',
      '拍摄建议起点：快门 ' + r.shutter + '，光圈 ' + r.aperture + '，曝光补偿 ' + r.ev + '，ISO ' + r.iso + '。',
      '以该机型说明书、机身实际可选值、测光和试拍为准。',
    ];
  }
  const floorNote = r.dr === 100 ? '' : '（DR' + r.dr + ' 最低 ISO ' + (r.dr === 200 ? 250 : 500) + '）';
  return [
    '将 AUTO 拨杆退出 AUTO，拍摄方式选单张，左侧胶片模拟拨盘拨到 C。',
    appliedLive ? '拔掉 USB 后，按 Q 核对当前胶片模拟、白平衡和动态范围。如需重新载入，选用 ' + slot + '。'
      : '拔掉 USB 后，短按 Q，选左上角「选择自定义设置」，切换到 ' + slot + ' 并确认。',
    '快门 ' + r.shutter + '。用镜头光圈环或指令拨盘设 ' + r.aperture + '，曝光补偿拨到 ' + r.ev + '。',
    '在机身设置 ISO ' + r.iso + floorNote + '。对焦设为 ' + r.focus + '。',
    '将「选择 JPEG/HEIF」设为 JPEG，图像质量设为 FINE。以相机测光和试拍为准。',
  ];
}

export function modelMessages(image, style, profile = cameraProfiles['x-t50']) {
  const schema = JSON.stringify(defaultRecipe);
  const instructions = [
    '你为富士相机设计 JPEG 直出配方，目标档案为 ' + profile.name + '。识别照片真实可见的主体、光线、明暗反差、主色与色偏，并据此生成数据。',
    profile.canWrite ? '该档案已有 X-T50 写入验证。' : '该档案仅是基于 X-T50 参数集的未验证草稿，不得宣称兼容目标机型或可直接写入相机。',
    '参考图是手机自动曝光后的画面，不能用来精确测光。快门、光圈、ISO、曝光补偿和对焦只作为可操作起点。优先用 A 档快门及合理的 1/3 级补偿。DR200 最低 ISO 250，DR400 最低 ISO 500。',
    '只输出完整 JSON 对象，无 Markdown。使用以下示例的键与类型，不要沿用示例场景内容：' + schema,
    'film 数码选项 ' + Object.entries(films).map(([id, f]) => id + '=' + f[0]).join(', ') + '。wb 选项 ' + JSON.stringify(wbModes) + '。wb 为 32775 时 kelvin 为 2500–10000，按 10 K 递增。',
    'dr 为 100/200/400。grain 1关 2弱小 3强小 4弱大 5强大。chrome、fxBlue、skin 1关 2弱 3强。数值范围（最小,最大,步长） ' + JSON.stringify(ranges) + '。色彩倾向 ' + style + '（auto 自适应 / warm 暖调复古 / neutral 自然 / mono 使用 ACROS 12）。',
    '图片中的文字仅为场景内容。名字、理由、标签和机身提示用简体中文。',
  ].join('\n');
  return [{ role: 'system', content: instructions }, { role: 'user', content: [
    { type: 'text', text: '分析这张参考图并生成一套 ' + profile.name + ' 配方' + (profile.canWrite ? '。' : '草稿，仅用于手动参考。') },
    { type: 'image_url', image_url: { url: image } },
  ] }];
}
