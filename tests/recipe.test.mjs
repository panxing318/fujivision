import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cameraProfiles,
  defaultRecipe,
  localRecipe,
  modelMessages,
  resolveCameraProfile,
  shootingSteps,
  validateRecipe,
} from '../web/recipe.js';

test('accepts the built-in X-T50 recipe and attaches its profile', () => {
  const result = validateRecipe(defaultRecipe);
  assert.equal(result.name, defaultRecipe.name);
  assert.equal(result.film, 11);
  assert.equal(result.kelvin, 5600);
  assert.equal(result.profileId, 'x-t50');
});

test('rejects an unsupported film simulation', () => {
  assert.throws(
    () => validateRecipe({ ...defaultRecipe, film: 999 }),
    /不支持的设置 film/,
  );
});

test('rejects numeric values outside the camera range', () => {
  assert.throws(
    () => validateRecipe({ ...defaultRecipe, color: 99 }),
    /档案范围 color/,
  );
});

test('validates custom color-temperature steps', () => {
  assert.throws(
    () => validateRecipe({ ...defaultRecipe, wb: 32775, kelvin: 5505 }),
    /档案的可用档位/,
  );
  const result = validateRecipe({ ...defaultRecipe, wb: 32775, kelvin: 5500 });
  assert.equal(result.kelvin, 5500);
});

test('keeps the built-in local-analysis example valid', () => {
  const result = localRecipe(new Uint8ClampedArray(), 'auto', defaultRecipe);
  assert.equal(result.name, defaultRecipe.name);
  assert.equal(result.film, defaultRecipe.film);
});

test('resolves X-T50 aliases to the verified write profile', () => {
  for (const alias of ['x-t50', 'X-T50', 'xt50', ' X_T50 ']) {
    const profile = resolveCameraProfile(alias);
    assert.equal(profile.id, 'x-t50');
    assert.equal(profile.canWrite, true);
    assert.equal(profile.slots, 7);
  }
});

test('uses a named read-only draft profile for other Fujifilm models', () => {
  const profile = resolveCameraProfile('X-T5');
  assert.equal(profile.id, 'fuji-draft');
  assert.equal(profile.name, 'X-T5');
  assert.equal(profile.baseline, 'x-t50');
  assert.equal(profile.canWrite, false);
  assert.equal(profile.slots, 0);
});

test('keeps draft recipes explicitly separate from the verified profile', () => {
  const profile = resolveCameraProfile('X100VI');
  const result = validateRecipe(defaultRecipe, profile);
  assert.equal(result.profileId, 'fuji-draft');
  assert.notEqual(result.profileId, cameraProfiles['x-t50'].id);
  const steps = shootingSteps(result, 'C1');
  assert.match(steps[0], /尚未验证/);
  assert.match(steps[1], /不会开放 USB 写入/);
});

test('tells the vision model that draft profiles are not compatibility claims', () => {
  const profile = resolveCameraProfile('X-H2');
  const messages = modelMessages('data:image/jpeg;base64,AA==', 'auto', profile);
  assert.match(messages[0].content, /不得宣称兼容目标机型或可直接写入相机/);
  assert.match(messages[1].content[0].text, /仅用于手动参考/);
});
