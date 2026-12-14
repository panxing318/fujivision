import { defaultRecipe, films, localRecipe, modelMessages, parameterRows, resolveCameraProfile, shootingSteps, validateRecipe } from './recipe.js';

const $ = id => document.getElementById(id);
const paths = {
  aperture: '<circle cx="12" cy="12" r="9"/><path d="M8 4l5 8m6-7l-5 8m7 2h-9m4 5l-5-8m-6 7l5-8M3 9h9"/>',
  scan: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M8 12h8"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  settings: '<path d="m10 3-1 3-3 1-2 3 2 2-1 3 3 3 3-1 2 2 3-2 1-3 3-1v-4l-3-1-1-3-3-2-2 2z"/><circle cx="12" cy="11" r="3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m3 17 5-4 3 2 4-4 6 6"/>',
  camera: '<path d="M4 7h4l2-3h4l2 3h4a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  upload: '<path d="M4 15v5h16v-5m-8 2V4M7 9l5-5 5 5"/>',
  sliders: '<path d="M5 3v6m0 4v8m7-18v10m0 4v4m7-18v3m0 4v11M2 9h6v4H2zm7 4h6v4H9zm7-7h6v4h-6z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1"/>',
  sparkles: '<path d="M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6zm8 11 1 3 3 1-3 1-1 3-1-3-3-1 3-1zm1-12v6m-3-3h6"/>',
  film: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v16m8-16v16M4 9h4m-4 6h4m8-6h4m-4 6h4"/>',
  usb: '<path d="M12 20V3m-3 3 3-3 3 3m-3 11-5-4v-2m5 5 5-4V8"/><circle cx="12" cy="20" r="1.6"/><circle cx="7" cy="10" r="1.3"/><rect x="16" y="6" width="2" height="2"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  dial: '<circle cx="12" cy="12" r="9"/><path d="M12 3v3m0 12v3m-9-9h3m12 0h3m-9 0 4-4"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
};
for (const el of document.querySelectorAll('[data-icon]')) {
  el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[el.dataset.icon] + '</svg>';
}

function loadStored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
const savedConfig = loadStored('fuji.config', {});
const desktop = window.FujiDesktop;
const bridge = window.FujiNative || desktop;
const config = {
  mode: savedConfig.mode ?? (desktop?.visionConfigured ? 'ai' : 'local'),
  endpoint: savedConfig.endpoint || 'https://api.deepseek.com/chat/completions',
  model: savedConfig.model || 'deepseek-flash',
  key: '',
};
let targetProfile = resolveCameraProfile(savedConfig.profileId);
let collection = loadStored('fuji.library', []);
if (!Array.isArray(collection)) collection = [];
let photo = { url: './assets/kyoto.jpg', label: '雨后街巷', example: true };
let recipe = validateRecipe(defaultRecipe, targetProfile);
let recipeSource = '示例配方';
let fresh = true;
let generation = 0;
let selectedStyle = 'auto';
let toastTimer;
let camera = null;
let cameraBusy = false;
let lastCameraMessage = '';
let liveVerification = null;
const nativePending = new Map();
let requestIndex = 0;

window.fujiReply = (id, result) => {
  const pending = nativePending.get(id);
  if (!pending) return;
  nativePending.delete(id);
  if (result.ok) pending.resolve(result.data);
  else pending.reject(new Error(result.error));
};
window.fujiDeviceDetached = () => {
  camera = null;
  lastCameraMessage = liveVerification
    ? 'USB 已断开。拍摄前，请把胶片模拟拨盘拨到 C，再按 Q 核对参数。'
    : 'USB 已断开。重新连接可读取或核验槽位。';
  updateCamera();
};
window.fujiRefreshCamera = status => {
  camera = status;
  updateCamera();
};

function nativeCall(action, data = {}) {
  return new Promise((resolve, reject) => {
    if (!bridge) {
      reject(new Error('请在 Android 应用中使用相机连接。'));
      return;
    }
    const id = ++requestIndex;
    nativePending.set(id, { resolve, reject });
    try { bridge.request(id, action, JSON.stringify(data)); }
    catch (error) { nativePending.delete(id); reject(error); }
  });
}

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { element.hidden = true; }, 3500);
}

function node(type, text, className) {
  const element = document.createElement(type);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function renderRecipe() {
  $('parameters').replaceChildren();
  $('scene-tags').replaceChildren();
  $('manual-list').replaceChildren();
  const enabled = recipe && fresh;
  $('save').disabled = $('copy').disabled = !enabled;
  $('open-transfer').hidden = !enabled;
  $('transfer-recipe-name').textContent = enabled ? recipe.name : '等待场景配方';
  $('recipe-name').textContent = enabled ? recipe.name : '等待生成';
  $('recipe-reason').textContent = enabled ? recipe.reason : '使用当前参考图生成一套 ' + targetProfile.name + ' 配方' + (targetProfile.canWrite ? '。' : '草稿。');
  $('engine').lastChild.textContent = ' ' + (enabled ? recipeSource : (config.mode === 'ai' ? '视觉 AI' : '本地光色分析'));
  document.querySelector('.film-strip').hidden = !enabled;
  if (enabled) {
    $('scene-tags').append(...recipe.tags.map(tag => node('span', tag)));
    $('film-name').textContent = films[recipe.film][0];
    [...$('palette').children].forEach((el, index) => { el.style.background = films[recipe.film][1][index]; });
    for (const [label, value] of parameterRows(recipe)) {
      const cell = node('div', '', 'parameter');
      cell.append(node('span', label), node('strong', value));
      $('parameters').append(cell);
    }
    const slot = $('slot').value;
    const usedInLive = liveVerification?.recipe === recipe && liveVerification?.slot === slot;
    $('manual-list').append(...shootingSteps(recipe, slot, usedInLive).map(step => node('li', step)));
  } else {
    $('parameters').append(node('p', '生成后显示相机参数。', 'parameter'));
    $('manual-list').append(node('li', '生成后显示当前配方的机身设置。'));
  }
  const saved = enabled && collection.some(item => JSON.stringify(item.recipe) === JSON.stringify(recipe));
  $('save').classList.toggle('selected', Boolean(saved));
  $('save').setAttribute('aria-pressed', String(Boolean(saved)));
  updateCamera();
}

function changePhoto(next) {
  generation += 1;
  if (!photo.example && photo.url !== next.url) URL.revokeObjectURL(photo.url);
  photo = next;
  $('preview').src = next.url;
  $('preview').alt = next.example ? '雨后京都巷道，暖光映照在湿润的石板路上' : '当前场景参考图';
  $('photo-label').textContent = next.label;
  $('scene-source').textContent = next.example ? '内置示例' : '本机照片';
  $('example').hidden = next.example;
  document.querySelector('.picture').classList.toggle('user-image', !next.example);
  $('generate').disabled = false;
  $('generate').lastElementChild.textContent = '生成场景配方';
  $('result-status').hidden = true;
  fresh = next.example && $('style').value === 'auto';
  if (fresh) { recipe = validateRecipe(defaultRecipe, targetProfile); recipeSource = '示例配方'; }
  renderRecipe();
}

$('shoot').onclick = () => $('camera-input').click();
$('pick').onclick = () => $('photo-input').click();
$('example').onclick = () => changePhoto({ url: './assets/kyoto.jpg', label: '雨后街巷', example: true });
for (const id of ['camera-input', 'photo-input']) {
  $(id).onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      changePhoto({ url, label: file.name, example: false });
    } catch { URL.revokeObjectURL(url); toast('无法读取此图像，请试用 JPEG、PNG 或 WebP。'); }
  };
}

function imageCanvas(img, maxSize) {
  const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: maxSize === 100 });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

async function visionRecipe(img, style) {
  const configuredByDesktop = desktop?.supportsVision(config.endpoint, config.model);
  if (!config.endpoint || !config.model || (!config.key && !configuredByDesktop)) throw new Error('请先在设置中填写视觉模型地址、名称和本次会话的密钥。');
  const { canvas } = imageCanvas(img, 1024);
  const payload = { model: config.model, messages: modelMessages(canvas.toDataURL('image/jpeg', .84), style, targetProfile) };
  let result;
  if (window.FujiNative || configuredByDesktop) {
    result = await nativeCall('vision', { url: config.endpoint, key: config.key, payload });
  } else {
    const response = await fetch(config.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.key }, body: JSON.stringify(payload) });
    if (!response.ok) throw new Error('视觉服务返回 HTTP ' + response.status + '，请检查模型、额度和密钥。');
    result = await response.json();
  }
  const raw = result?.choices?.[0]?.message?.content;
  if (typeof raw !== 'string') throw new Error('视觉服务返回了无法识别的结果。');
  const output = raw.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, '');
  let parsed;
  try { parsed = JSON.parse(output); } catch { throw new Error('视觉模型未返回有效 JSON，请重试。'); }
  return validateRecipe(parsed, targetProfile);
}

$('generate').onclick = async () => {
  const token = ++generation;
  const mode = config.mode;
  const style = $('style').value;
  $('generate').disabled = true;
  $('generate').lastElementChild.textContent = '正在分析参考图…';
  $('result-status').hidden = true;
  try {
    await $('preview').decode();
    if (token !== generation) return;
    let next;
    if (mode === 'ai') {
      next = await visionRecipe($('preview'), style);
    } else {
      const { canvas, ctx } = imageCanvas($('preview'), 100);
      next = localRecipe(ctx.getImageData(0, 0, canvas.width, canvas.height).data, style, photo.example, targetProfile);
    }
    if (token !== generation) return;
    recipe = next;
    recipeSource = mode === 'ai' ? '视觉 AI' : '本地光色分析';
    selectedStyle = style;
    fresh = true;
    renderRecipe();
  } catch (error) {
    if (token !== generation) return;
    $('result-status').textContent = error instanceof TypeError ? '无法访问视觉服务。请检查网络、地址或服务的浏览器跨域权限。' : error.message;
    $('result-status').hidden = false;
  } finally {
    if (token === generation) {
      $('generate').disabled = false;
      $('generate').lastElementChild.textContent = '生成场景配方';
    }
  }
};
$('style').onchange = () => {
  generation += 1;
  $('generate').disabled = false;
  $('generate').lastElementChild.textContent = '生成场景配方';
  $('result-status').hidden = true;
  fresh = Boolean(recipe && selectedStyle === $('style').value && fresh);
  renderRecipe();
};

function showView(view) {
  $('main').dataset.screen = view;
  $('workspace').hidden = view === 'library';
  $('studio').hidden = view !== 'studio';
  $('library').hidden = view !== 'library';
  for (const button of document.querySelectorAll('.nav-link')) {
    const active = button.dataset.view === view;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
  }
  if (view === 'library') renderLibrary();
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-view]').forEach(button => {
  button.onclick = () => {
    showView(button.dataset.view);
    if (button.dataset.focus) {
      const target = $(button.dataset.focus);
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    }
  };
});

function renderLibrary() {
  const list = $('library-list');
  list.replaceChildren();
  if (!collection.length) {
    const empty = node('article', '', 'panel library-card');
    empty.append(node('h2', '还没有收藏'), node('p', '用配方旁的收藏按钮保存喜欢的直出配方。'));
    list.append(empty);
  }
  for (const entry of collection) {
    let usable;
    try { usable = validateRecipe(entry.recipe, resolveCameraProfile(entry.recipe.profileId)); } catch { continue; }
    const card = node('article', '', 'panel library-card');
    const actions = node('div');
    const use = node('button', '载入配方', 'button ghost');
    const del = node('button', '移除', 'text-button');
    use.onclick = () => {
      generation += 1;
      $('generate').disabled = false;
      $('generate').lastElementChild.textContent = '生成场景配方';
      $('result-status').hidden = true;
      recipe = usable;
      fresh = true;
      selectedStyle = $('style').value;
      recipeSource = '已收藏配方';
      showView('studio');
      renderRecipe();
    };
    del.onclick = () => {
      collection = collection.filter(item => item.id !== entry.id);
      localStorage.setItem('fuji.library', JSON.stringify(collection));
      renderLibrary();
      renderRecipe();
    };
    actions.append(use, del);
    card.append(node('h2', usable.name), node('p', resolveCameraProfile(usable.profileId).name + ' · ' + films[usable.film][0] + ' · ' + usable.tags.join(' / ')), actions);
    list.append(card);
  }
}
$('save').onclick = () => {
  if (!fresh) return;
  const same = collection.find(item => JSON.stringify(item.recipe) === JSON.stringify(recipe));
  if (same) { toast('此配方已在配方库中'); return; }
  collection.unshift({ id: Date.now(), recipe });
  localStorage.setItem('fuji.library', JSON.stringify(collection));
  renderRecipe();
  toast('已收藏配方');
};

$('copy').onclick = async () => {
  const lines = [recipe.name + ' · FUJIFILM ' + resolveCameraProfile(recipe.profileId).name, ...parameterRows(recipe).map(row => row.join('　')), ...shootingSteps(recipe, $('slot').value)];
  const content = lines.join('\n');
  try {
    if (window.FujiNative) await nativeCall('copy', { text: content });
    else await navigator.clipboard.writeText(content);
    toast('已复制配方与机身提示');
  } catch { toast('无法访问剪贴板'); }
};

function toggleSettings() {
  const cloud = $('engine-mode').value === 'ai';
  $('ai-settings').hidden = !cloud;
  $('local-description').hidden = cloud;
  for (const id of ['endpoint', 'model-name', 'api-key']) {
    $(id).disabled = !cloud;
    $(id).required = cloud;
  }
  const usesDesktopKey = cloud && desktop?.supportsVision($('endpoint').value, $('model-name').value.trim());
  $('api-key').required = cloud && !usesDesktopKey;
  $('api-key').placeholder = usesDesktopKey ? 'PC 测试会话已配置' : '仅当前会话';
}
function showSettings() {
  $('camera-profile').value = targetProfile.id;
  $('profile-note').textContent = targetProfile.canWrite
    ? 'X-T50 已验证：支持配方生成、槽位写入、备份与恢复。'
    : '通用草稿使用 X-T50 参数集，仅供手动参考，不代表已兼容所选机型。';
  $('engine-mode').value = config.mode;
  $('endpoint').value = config.endpoint;
  $('model-name').value = config.model;
  $('api-key').value = config.key;
  toggleSettings();
  $('settings').showModal();
}
$('settings-open').onclick = showSettings;
$('camera-profile').onchange = () => {
  const profile = resolveCameraProfile($('camera-profile').value);
  $('profile-note').textContent = profile.canWrite
    ? 'X-T50 已验证：支持配方生成、槽位写入、备份与恢复。'
    : '通用草稿使用 X-T50 参数集，仅供手动参考，不代表已兼容所选机型。';
};
$('ai-setup').onclick = () => { showSettings(); $('engine-mode').value = 'ai'; toggleSettings(); };
$('engine-mode').onchange = toggleSettings;
$('endpoint').oninput = () => { $('endpoint').setCustomValidity(''); toggleSettings(); };
$('model-name').oninput = toggleSettings;
$('settings-form').onsubmit = event => {
  event.preventDefault();
  if ($('engine-mode').value === 'ai') {
    const url = new URL($('endpoint').value);
    if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
      $('endpoint').setCustomValidity('请输入 HTTPS 服务地址，省略地址中的认证信息或页面锚点。');
      $('endpoint').reportValidity();
      return;
    }
    config.endpoint = url.href;
    config.model = $('model-name').value.trim();
    config.key = $('api-key').value.trim();
  } else {
    config.key = '';
  }
  config.mode = $('engine-mode').value;
  const nextProfile = resolveCameraProfile($('camera-profile').value);
  if (nextProfile.id !== targetProfile.id) {
    targetProfile = nextProfile;
    fresh = false;
  }
  const { mode, endpoint, model } = config;
  localStorage.setItem('fuji.config', JSON.stringify({ mode, endpoint, model, profileId: targetProfile.id }));
  generation += 1;
  $('generate').disabled = false;
  $('generate').lastElementChild.textContent = '生成场景配方';
  $('result-status').hidden = true;
  $('ai-setup').hidden = mode === 'ai';
  $('api-key').value = '';
  $('settings').close();
  renderRecipe();
  toast('设置已保存');
};

function updateCamera() {
  const model = camera?.model || '富士相机';
  const readOnly = Boolean(camera && !camera.canWrite);
  const matching = !camera || recipe?.profileId === camera.profileId;
  $('camera-status').classList.toggle('connected', Boolean(camera));
  $('camera-status').lastElementChild.textContent = camera ? model + (readOnly ? ' · 仅识别' : ' 已连接') : '相机未连接';
  $('transfer-status').classList.toggle('connected', Boolean(camera?.canWrite));
  $('transfer-status').textContent = camera ? (readOnly ? '草稿模式' : '已连接') : '未连接';
  $('camera-action').children[1].textContent = !camera ? '连接富士相机'
    : readOnly ? '当前机型仅识别' : !matching ? '请生成匹配机型配方' : '读取并预览写入';
  $('camera-action').disabled = cameraBusy || Boolean(camera?.canWrite && !fresh);
  $('slot').disabled = cameraBusy || readOnly;
  $('apply-live').disabled = cameraBusy || readOnly;
  const hint = !matching ? '当前配方与相机档案不一致，请按 ' + model + ' 重新生成草稿。'
    : fresh ? '将先读取 ' + $('slot').value + ' 的原设置。' : '请在取景页生成配方，或在配方库载入收藏。';
  $('camera-hint').textContent = lastCameraMessage || (readOnly ? camera.message : camera ? hint : '连接富士相机后识别机型；仅已验证档案开放写入。');
  $('restore').hidden = readOnly || !camera?.backups?.includes(Number($('slot').value.slice(1)));
  $('restore').disabled = cameraBusy;
  $('restore-live').hidden = readOnly || !camera?.liveBackup;
  $('restore-live').disabled = cameraBusy;
}

function dialog(title, lines, label, handler) {
  $('camera-title').textContent = title;
  $('camera-details').replaceChildren(...lines.map(line => node('p', line)));
  $('camera-confirm').textContent = label;
  $('camera-confirm').disabled = false;
  $('camera-confirm').onclick = handler;
  if (!$('camera-dialog').open) $('camera-dialog').showModal();
}

async function cameraWork(task, context) {
  if (cameraBusy) return;
  cameraBusy = true;
  $('camera-confirm').disabled = true;
  updateCamera();
  try { await task(); }
  catch (error) {
    if (desktop && camera) {
      try { camera = await nativeCall('connect'); } catch { camera = null; }
    }
    lastCameraMessage = error.message;
    dialog(context, [error.message], '关闭', () => $('camera-dialog').close());
  } finally {
    cameraBusy = false;
    $('camera-confirm').disabled = false;
    updateCamera();
  }
}

function connectionDialog() {
  dialog('连接富士相机', [
    'X-T50：在「网络／USB 设置 → 连接模式」选择「USB RAW 转换／备份恢复」。其他机型：选择其支持 PTP 的 USB 连接模式。',
    '未验证机型仅建立识别与草稿档案，不会开放槽位或当前拍摄写入。',
    desktop ? '打开相机并用 USB 数据线直连这台电脑。' : '用支持数据传输的 USB-C OTG 线直连 Android 手机和相机，打开相机并允许 USB 访问。',
    ...(!bridge ? ['当前是网页预览。请安装 Android APK 以访问 USB。'] : []),
  ], bridge ? (desktop ? '连接电脑上的相机' : '授权并连接') : '关闭', bridge ? () => cameraWork(async () => {
    camera = await nativeCall('connect');
    targetProfile = resolveCameraProfile(camera.profileId === 'x-t50' ? 'x-t50' : camera.model);
    lastCameraMessage = '';
    $('camera-dialog').close();
    toast(camera.canWrite ? camera.model + ' 已连接' : camera.model + ' 已识别 · 草稿模式');
  }, '连接未完成') : () => $('camera-dialog').close());
}

$('camera-action').onclick = () => {
  if (!camera) { connectionDialog(); return; }
  if (!camera.canWrite) {
    dialog(camera.model + ' · 草稿模式', [camera.message, '为避免把 X-T50 属性地址写入未验证机型，当前已禁用 USB 写入。'], '关闭', () => $('camera-dialog').close());
    return;
  }
  if (recipe?.profileId !== camera.profileId) {
    dialog('配方档案不匹配', ['当前相机档案为 ' + camera.model + '，请重新生成对应配方的通用草稿。'], '关闭', () => $('camera-dialog').close());
    return;
  }
  if (!fresh) return;
  const slot = Number($('slot').value.slice(1));
  const incoming = recipe;
  const applyLive = $('apply-live').checked;
  dialog('正在读取 C' + slot, ['正在读取相机内的配方。'], '读取中', () => {});
  cameraWork(async () => {
    const current = await nativeCall('inspect', { slot, recipe: incoming });
    dialog('写入 C' + slot + '？', [
      '当前槽位：' + (current.name || '未命名') + ' · ' + (films[current.film]?.[0] || '胶片模拟 ' + current.film),
      '新配方：' + incoming.name + ' · ' + films[incoming.film][0],
      applyLive ? '将保存到槽位并应用到当前拍摄。两处设置分别备份并读回核验。' : '将保存到槽位并核验。拔线后，需在机身按 Q 选用该槽位。',
      ...(applyLive ? ['为使胶片模拟生效，请将机身左侧胶片模拟拨盘拨到 C，并退出 AUTO。'] : []),
      ...(incoming.dr > 100 ? ['若机身拒绝 DR' + incoming.dr + '，请核对' + (applyLive ? '槽位和当前拍摄' : '槽位') + '的 ISO。'] : []),
    ], '确认写入 C' + slot, () => cameraWork(async () => {
      const result = await nativeCall('write', { slot, recipe: incoming, applyLive });
      camera = result.camera;
      if (result.liveCount) {
        liveVerification = { slot: 'C' + slot, recipe: incoming };
        lastCameraMessage = 'C' + slot + ' 已保存。当前拍摄 ' + result.liveCount + ' 项参数已读回核验。拔线后按 Q 核对。';
      } else if (result.liveError) {
        liveVerification = null;
        lastCameraMessage = 'C' + slot + ' 已保存并核验。当前拍摄应用未完成。' + result.liveError;
      } else {
        lastCameraMessage = 'C' + slot + ' 已保存并核验。拔线后，请在机身按 Q 选用 C' + slot + '。';
      }
      $('camera-dialog').close();
      renderRecipe();
      toast(result.liveCount ? '槽位与当前拍摄已核验' : 'C' + slot + ' 已保存 · ' + result.count + ' 项');
    }, '写入未完成'));
  }, '读取未完成');
};
$('camera-status').onclick = () => {
  if (!camera) { connectionDialog(); return; }
  dialog(camera.model + (camera.canWrite ? ' 已连接' : ' · 仅识别'), [
    camera.message,
    camera.canWrite ? 'USB RAW 转换／备份恢复模式' : '未验证机型不会执行 USB 写入。',
    '固件信息：' + (camera.version || '相机未报告'),
  ], '断开连接', () => cameraWork(async () => {
    await nativeCall('disconnect');
    camera = null;
    lastCameraMessage = '';
    $('camera-dialog').close();
  }, '断开连接未完成'));
};
$('slot').onchange = () => { lastCameraMessage = ''; renderRecipe(); };
$('restore').onclick = () => {
  const slot = Number($('slot').value.slice(1));
  dialog('恢复 C' + slot + '？', ['把此机身该槽位受本应用影响的配方参数恢复到最近一次写入前的状态。'], '确认恢复', () => cameraWork(async () => {
    const result = await nativeCall('restore', { slot });
    camera = result.camera;
    lastCameraMessage = 'C' + slot + ' 的备份参数已恢复并读回。';
    $('camera-dialog').close();
    toast(lastCameraMessage);
  }, '恢复未完成'));
};
$('restore-live').onclick = () => {
  dialog('恢复当前拍摄设置？', ['将用最近备份恢复当前拍摄参数。'], '确认恢复', () => cameraWork(async () => {
    const result = await nativeCall('restoreLive');
    camera = result.camera;
    liveVerification = null;
    lastCameraMessage = '当前拍摄设置已恢复并读回。';
    $('camera-dialog').close();
    renderRecipe();
    toast(lastCameraMessage);
  }, '恢复未完成'));
};
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => {
    if (button.closest('dialog') === $('camera-dialog') && cameraBusy) return;
    button.closest('dialog').close();
  };
});
$('camera-dialog').oncancel = event => { if (cameraBusy) event.preventDefault(); };
$('ai-setup').hidden = config.mode === 'ai';
$('recipe-panel').open = matchMedia('(min-width: 821px)').matches;
renderRecipe();
