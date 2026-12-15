// Run from the project root with Chrome and playwright-core installed: node tests/montage.cjs
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 820 } });
    page.setDefaultTimeout(3500);
    page.on('pageerror', e => console.error(e));
    await page.route('https://example.test/', route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }));
    await page.goto('https://example.test/');
    await page.setContent(['red', 'blue', 'lime'].map((fill,i) =>
      `<svg id="test${i}" width="${16+i*4}" height="16"><rect width="100%" height="100%" fill="${fill}"/></svg>`
    ).join(' '));
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {value: {
        async write([item]) {
          const image = await createImageBitmap(await item.getType('image/png'));
          window.copiedSize = [image.width, image.height];
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          canvas.getContext('2d').drawImage(image, 0, 0);
          window.copied = canvas;
          image.close();
        }
      }});
    });
    await page.addScriptTag({path: 'svg-png-extension/content.js'});
    const click = selector => page.locator(selector).click();
    const slot = n => page.locator('.slot').nth(n);
    async function download(width, height, samples) {
      const [file] = await Promise.all([page.waitForEvent('download'), click('#save')]);
      const data = fs.readFileSync(await file.path()).toString('base64');
      const pixels = await page.evaluate(async ({url, points}) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return [img.width, img.height, ...points.map(([x,y]) => [...ctx.getImageData(x,y,1,1).data])];
      }, {url: 'data:' + (file.suggestedFilename().endsWith('.svg') ? 'image/svg+xml' : 'image/png') + ';base64,' + data, points: samples});
      assert.deepEqual(pixels, [width,height,...samples.map(s => s[2])]);
      console.log('Passed', file.suggestedFilename(), width, height);
    }
    const red = [255,0,0,255], blue = [0,0,255,255], empty = [0,0,0,0];
    assert(await page.isHidden('#layouts'));
    assert.equal(await page.locator('.pick-row button').count(), 2);
    await click('#pick');
    assert(await page.isVisible('#layouts'));
    assert(await page.isHidden('#composer'));
    await click('[data-mode=grid]');
    await click('#test0');
    await click('#pick'); // Finish picking, then resume.
    await click('#pick');
    await click('#test1');
    assert.equal(await page.locator('.slot canvas').count(), 2);
    await page.keyboard.press('Escape');
    await click('#pick');
    await click('#test2');
    await click('#pick');
    await click('#pick');
    await click('#test2');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.slot canvas').count(), 4);
    await slot(3).locator('button').click();
    assert.equal(await slot(2).locator('canvas').count(), 1);
    await slot(2).locator('button').click();
    assert.equal(await page.locator('.slot canvas').count(), 2);
    await click('[data-scale="1"]');
    await click('[data-bg=transparent]');
    await click('[data-pad="0"]');
    await slot(0).dragTo(slot(3));
    await click('[data-mode=single]');
    await click('[data-mode=grid]');
    assert.equal(await page.locator('.slot canvas').count(), 2);
    await click('#pick');
    // A virtualized page can unmount a chart between picking sessions.
    await page.evaluate(() => {
      const first = document.querySelector('#test0');
      first.replaceWith(first.cloneNode(true));
    });
    await click('#pick');
    await click('#test2');
    assert(await page.isEnabled('#save'));
    await slot(0).locator('button').click();
    await page.keyboard.press('Escape');
    const samples = [[10,8,empty],[30,8,blue],[30,24,red]];
    await download(40,32,samples);
    await click('#copy');
    await page.waitForFunction(() => window.copiedSize);
    assert.deepEqual(await page.evaluate(() => window.copiedSize), [40,32]);
    await click('[data-format=svg]');
    await download(40,32,samples);
    await click('[data-format=png]');
    await click('[data-mode=row]');
    await slot(0).dragTo(slot(1));
    await download(36,16,[[8,8,red],[26,8,blue]]);
    await click('[data-mode=column]');
    await slot(0).dragTo(slot(1));
    await click('[data-pad="16"]');
    await click('[data-scale="2"]');
    await download(104,128,[[0,0,empty],[52,48,blue],[52,80,red]]);
    await click('[data-mode=grid]');
    await page.selectOption('#grid-size', '3');
    await download(184,160,[[52,48,blue],[92,48,red],[132,112,empty]]);
    await click('#clear-all');
    assert(await page.isDisabled('#save'));
    await page.evaluate(() => {
      for (let i = 3; i < 5; i++) {
        const icon = document.querySelector('#test0').cloneNode(true);
        icon.id = 'test' + i;
        document.body.append(icon);
      }
    });
    for (let i = 0; i < 5; i++) await click('#test' + i);
    assert.equal(await page.locator('.slot').count(), 9);
    await click('.slot:nth-child(1) button');
    await page.selectOption('#grid-size', '2');
    assert.equal(await page.locator('.slot canvas').count(), 4);
    await click('[data-mode=single]');
    await download(112,96,[[48,48,[0,255,0,255]]]);
    await click('#pick');
    await page.keyboard.press('Escape');
    await click('[data-mode=grid]');
    await click('#clear-all');
    await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.id = 'chart';
      canvas.width = canvas.height = 24;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'red';
      ctx.fillRect(0, 0, 24, 24);
      document.body.append(canvas);
    });
    await click('#chart');
    await click('#pick');
    await page.locator('.slot canvas[width="48"]').waitFor();
    await page.locator('#chart').evaluate(el => {
      const ctx = el.getContext('2d');
      ctx.fillStyle = 'blue';
      ctx.fillRect(0, 0, 24, 24);
    });
    await click('#pick');
    await click('#chart');
    await click('#pick');
    await download(160,160,[[56,56,red],[104,56,blue]]);
    await slot(1).locator('button').click();
    await download(160,160,[[56,56,red],[104,56,empty]]);
    await page.locator('#chart').evaluate(el => el.remove());
    await click('#pick');
    await click('#test1');
    await page.keyboard.press('Escape');
    await download(160,160,[[56,56,red],[104,56,blue]]);
    for (const mode of ['row', 'column']) {
      await click('[data-mode=' + mode + ']');
      await click('#clear-all');
      for (let i = 0; i < 10; i++) {
        await click('#test0');
        if (i === 4) {
          await click('#pick');
          await click('#pick');
        }
      }
      await click('#test1');
      await click('#pick');
      assert.equal(await page.locator('.slot canvas').count(), 11);
      await slot(4).locator('button').click();
      assert.equal(await page.locator('.slot canvas').count(), 10);
      if (mode === 'row') await download(392,96,[[48,48,red],[340,48,blue]]);
      else await download(104,384,[[52,48,red],[52,336,blue]]);
    }
    // Two states of one iframe must survive a later redraw and a scale change.
    await click('#clear-all');
    await click('[data-mode=row]');
    await click('[data-pad="0"]');
    await click('[data-scale="1"]');
    await page.evaluate(() => {
      const frame = document.createElement('iframe');
      frame.style.cssText = 'position:absolute;left:20px;top:150px;width:200px;height:100px;border:0';
      document.body.append(frame);
      window.frameColor = 'red';
      window.captureCount = 0;
      window.chrome.runtime = {sendMessage: async () => {
        window.captureCount++;
        const shot = document.createElement('canvas');
        shot.width = innerWidth;
        shot.height = innerHeight;
        const ctx = shot.getContext('2d');
        ctx.fillStyle = window.frameColor;
        ctx.fillRect(0,0,innerWidth,innerHeight);
        return {ok:true, dataUrl:shot.toDataURL()};
      }};
      window.copied = null;
    });
    await page.mouse.click(100,200);
    await page.waitForFunction(() => document.querySelector('#local-svg-png-host').shadowRoot
      .querySelector('#preview-img').naturalWidth === 300);
    await click('#pick');
    await page.evaluate(() => { window.frameColor = 'blue'; });
    await click('#pick');
    await page.mouse.click(100,200);
    await page.waitForFunction(() => document.querySelector('#local-svg-png-host').shadowRoot
      .querySelector('#preview-img').naturalWidth === 420);
    await click('#pick');
    const preview = await page.evaluate(() => {
      const img = document.querySelector('#local-svg-png-host').shadowRoot.querySelector('#preview-img');
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img,0,0);
      return [105,315].map(x => [...ctx.getImageData(x,50,1,1).data]);
    });
    assert.deepEqual(preview, [red,blue]);
    await page.evaluate(() => { window.frameColor = 'lime'; });
    await click('[data-scale="2"]');
    await click('#copy');
    await page.waitForFunction(() => window.copied);
    assert.deepEqual(await page.evaluate(() => [200,600].map(x =>
      [...window.copied.getContext('2d').getImageData(x,100,1,1).data])), preview);
    await download(800,200,[[200,100,red],[600,100,blue]]);
    await click('[data-format=svg]');
    await download(400,100,[[100,50,red],[300,50,blue]]);
    assert.equal(await page.evaluate(() => window.captureCount), 2);

    await page.setContent(['red', 'blue'].map(fill =>
      `<svg width="100" height="80"><rect width="100%" height="100%" fill="${fill}"/></svg>`
    ).join(' '));
    await page.evaluate(() => localStorage.clear());
    await page.addScriptTag({path: 'svg-png-extension/content.js'});
    await click('#auto-pick');
    assert(await page.isVisible('#layouts'));
    assert.equal(await page.getAttribute('[data-mode=single]', 'aria-pressed'), 'true');
    await click('[data-scale="1"]');
    await click('[data-pad="0"]');
    await download(100,80,[[50,40,blue]]);
    await click('#auto-pick');
    await download(100,80,[[50,40,red]]);
    await click('[data-mode=row]');
    await click('#auto-pick');
    await download(200,80,[[50,40,red],[150,40,blue]]);
  } finally {
    await browser.close();
  }
})();
