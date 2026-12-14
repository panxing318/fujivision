import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultRecipe, localRecipe, validateRecipe } from '../web/recipe.js';

test('accepts the built-in X-T50 recipe', () => {
  const result = validateRecipe(defaultRecipe);
  assert.equal(result.name, defaultRecipe.name);
  assert.equal(result.film, 11);
  assert.equal(result.kelvin, 5600);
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
    /超出 X-T50 范围 color/,
  );
});

test('validates custom color-temperature steps', () => {
  assert.throws(
    () => validateRecipe({ ...defaultRecipe, wb: 32775, kelvin: 5505 }),
    /色温不在 X-T50/,
  );
  const result = validateRecipe({ ...defaultRecipe, wb: 32775, kelvin: 5500 });
  assert.equal(result.kelvin, 5500);
});

test('keeps the built-in local-analysis example valid', () => {
  const result = localRecipe(new Uint8ClampedArray(), 'auto', defaultRecipe);
  assert.equal(result.name, defaultRecipe.name);
  assert.equal(result.film, defaultRecipe.film);
});
