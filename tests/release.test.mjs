import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFileSync(join(root, name), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const content = read('content.js');

function contentEnvironment({ hostname = 'learning.hanyang.ac.kr', pathname = '/', frame = false, enabled = true } = {}) {
  const attributes = new Set();
  const properties = new Map();
  const listeners = {};
  const document = {
    documentElement: {
      setAttribute: name => attributes.add(name),
      toggleAttribute: (name, enabled) => enabled ? attributes.add(name) : attributes.delete(name),
      style: { setProperty: (name, value) => properties.set(name, value) },
    },
    addEventListener: (name, callback) => { listeners[name] = callback; },
    querySelectorAll: () => [],
  };
  const window = {};
  window.top = frame ? {} : window;
  let storageListener;
  const chrome = { storage: {
    local: { get: (defaults, callback) => callback({ enabled }) },
    onChanged: { addListener: callback => { storageListener = callback; } },
  }, runtime: { getURL: name => `test-extension://${name}` } };
  vm.runInNewContext(content, { location: { hostname, pathname }, document, window, chrome });
  return { attributes, properties, document, listeners, storageListener };
}

test('dark mode defaults to enabled and follows saved preferences', () => {
  const env = contentEnvironment();
  assert.ok(env.attributes.has('data-hanyang-dark'));
  assert.ok(!contentEnvironment({ enabled: false }).attributes.has('data-hanyang-dark'));
  env.storageListener({ enabled: { newValue: false } }, 'local');
  assert.ok(!env.attributes.has('data-hanyang-dark'));
  env.storageListener({ enabled: { newValue: true } }, 'local');
  assert.ok(env.attributes.has('data-hanyang-dark'));
});

test('My Page uses its own theme without the generic frame overrides', () => {
  const env = contentEnvironment({ pathname: '/learningx/lti/dashboard', frame: true });
  assert.ok(env.attributes.has('data-hanyang-dashboard-dark'));
  assert.ok(!env.attributes.has('data-hanyang-dark'));
  env.storageListener({ enabled: { newValue: false } }, 'local');
  assert.ok(!env.attributes.has('data-hanyang-dashboard-dark'));
  env.storageListener({ enabled: { newValue: true } }, 'local');
  assert.ok(env.attributes.has('data-hanyang-dashboard-dark'));
});

test('native popup restores and saves the toggle preference', () => {
  const checkbox = { disabled: true };
  let change;
  let saved;
  checkbox.addEventListener = (event, callback) => { assert.equal(event, 'change'); change = callback; };
  vm.runInNewContext(read('popup.js'), {
    document: { getElementById: () => checkbox },
    chrome: { storage: { local: {
      get: (defaults, callback) => callback({ enabled: false }),
      set: value => { saved = value.enabled; },
    } } },
  });
  assert.equal(checkbox.checked, false);
  assert.equal(checkbox.disabled, false);
  checkbox.checked = true;
  change();
  assert.equal(saved, true);
});

test('login and LearningX frames receive the correct theme scopes', () => {
  assert.ok(contentEnvironment({ hostname: 'api.hanyang.ac.kr', pathname: '/oauth/login' }).attributes.has('data-hanyang-login'));
  assert.ok(contentEnvironment({ pathname: '/learningx/course', frame: true }).attributes.has('data-hanyang-frame'));
  assert.ok(!contentEnvironment({ pathname: '/learningx/course' }).attributes.has('data-hanyang-frame'));
  assert.ok(!contentEnvironment({ pathname: '/courses/123', frame: true }).attributes.has('data-hanyang-frame'));
});

test('store packages include only runtime assets and the license', () => {
  const expected = ['LICENSE', 'content.js', 'dark-mode.css', 'hanyang-symbol.svg', 'hy-on.svg', 'hy-mooc.svg',
    'icons/icon-16.png', 'icons/icon-32.png', 'icons/icon-48.png', 'icons/icon-128.png',
    'manifest.json', 'popup.html', 'popup.js'].sort();
  for (const browser of ['chrome', 'firefox']) {
    const archive = join(root, 'dist', `HYU-LMS-dark-${browser}-${manifest.version}.zip`);
    const entries = execFileSync('python3', ['-c',
      'import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps(sorted(z.namelist())))', archive], { encoding: 'utf8' });
    assert.deepEqual(JSON.parse(entries), expected);
    const packaged = JSON.parse(read(`dist/${browser}/manifest.json`));
    assert.equal(packaged.version, manifest.version);
    assert.deepEqual(packaged.permissions, ['storage']);
    assert.equal(packaged.action.default_popup, 'popup.html');
    assert.ok(!packaged.host_permissions);
    assert.deepEqual(packaged.content_scripts.flatMap(script => script.matches),
      ['https://learning.hanyang.ac.kr/*', 'https://api.hanyang.ac.kr/oauth/*']);
    if (browser === 'firefox') {
      assert.equal(packaged.browser_specific_settings.gecko.id, 'hyu-lms-dark@kmbzn');
      assert.deepEqual(packaged.browser_specific_settings.gecko.data_collection_permissions.required, ['none']);
    } else {
      assert.ok(!packaged.browser_specific_settings);
    }
  }
});

test('store metadata uses the configured public contacts and existing assets', () => {
  const listing = JSON.parse(read('store/listing.json'));
  assert.equal(listing.support_email, 'kmbzn24@gmail.com');
  assert.equal(listing.homepage_url, manifest.homepage_url);
  assert.equal(listing.firefox.addon_id, manifest.browser_specific_settings.gecko.id);
  for (const asset of [listing.chrome.icon, ...listing.chrome.screenshots]) {
    assert.ok(readFileSync(join(root, asset)).length > 0, `Missing release asset: ${asset}`);
  }
  for (const [asset, width, height] of [
    [listing.chrome.icon, 128, 128],
    [listing.chrome.screenshots[0], 1280, 800],
  ]) {
    const png = readFileSync(join(root, asset));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', asset);
    assert.equal(png.readUInt32BE(16), width, asset);
    assert.equal(png.readUInt32BE(20), height, asset);
  }
  for (const file of ['content.js', 'popup.js']) {
    execFileSync(process.execPath, ['--check', join(root, file)]);
  }
  assert.equal(readdirSync(join(root, 'dist')).filter(name => name.endsWith('.zip')).length, 2);
});
