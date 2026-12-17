'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[process.argv.find(s=>s.endsWith('/node_modules'))||__dirname]}));
const bundle=process.argv.includes('--bundle');
const dest=process.env.SCREEN_DIR||path.join(require('node:os').tmpdir(),'skydive-car-screens');
const file=bundle?'dist/Skydive-Car.html':'index.html';
const url=pathToFileURL(path.resolve(__dirname,'..',file)).href;
const errors=[];
(async()=>{
  fs.mkdirSync(dest,{recursive:true});
  const chrome=process.env.CHROME_PATH||'/usr/bin/google-chrome';
  const browser=await chromium.launch({executablePath:fs.existsSync(chrome)?chrome:undefined});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('request',req=>{if(!/^(file|blob|data):/.test(req.url()))errors.push('External '+req.url())});
    const click=selector=>page.locator(selector).click({timeout:4000});
    const shot=name=>page.screenshot({path:path.join(dest,name+'.png'),fullPage:true});
    const text=sel=>page.locator(sel).innerText();
    const action=async id=>{
      await click('[data-action="'+id+'"]');
      await page.waitForSelector('#state:not([data-kind=busy])',{timeout:4000});
    };
    const route=async seq=>{for(const id of seq.split(' '))await action(id)};
    async function layout(){
      for(const [width,height] of [[1440,900],[1920,1080],[1366,768],[1280,720],[1024,768],[960,720],[820,1180],[768,1024],[390,844],[360,800],[320,660]]){
        await page.setViewportSize({width,height});
        const measurement=await page.evaluate(()=>{
          const bottom=document.querySelector('.deck').getBoundingClientRect().bottom;
          const labels=[...document.querySelectorAll('.panel button,.result,.bar,.panel,.brand,.result strong')];
          return {docWidth:document.documentElement.scrollWidth,bottom:Math.round(bottom),
            clipped:labels.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.innerText)};
        });
        console.log(width,height,measurement);
        if([1440,1280,1024,390,320].includes(width))await shot('screen-'+width);
        assert(measurement.docWidth<=width);
        assert.deepEqual(measurement.clipped,[]);
        if(width>=1024)assert(measurement.bottom<=height);
      }
      await page.setViewportSize({width:1440,height:900});
    }
    await page.goto(url);
    assert.deepEqual(errors,[]);
    assert.equal(await text('#state'),'就绪');
    await layout();
    await click('#focusMode');
    await page.waitForSelector('.focused');
    assert(!await page.isVisible('#switch'));
    await shot('focus');
    await route('R15 F50 F50 F50 F50 L15');
    await shot('ball');
    await click('#submit');
    assert(!await page.isVisible('#review'));
    assert.equal(await text('#state'),'已到达');
    await click('#focusMode');
    await page.waitForSelector('body:not(.focused)');
    await click('#submit');
    assert.equal(await text('#verdict'),'成功到达');
    await shot('review');
    const download=page.waitForEvent('download');
    await click('#export');
    const data=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
    assert.equal(data.steps,6);assert(Math.abs(data.travelled-2)<1e-6);
    await click('#retry');
    await click('#guide');await page.keyboard.press('Escape');
    await click('#enlarge');await page.keyboard.press('Escape');
    await page.waitForSelector('.view #rgb',{timeout:2000});
    await click('#halt');
    assert(await page.isDisabled('#submit'));await click('#halt');
    await click('#submit');assert.equal(await text('#verdict'),'本轮未完成');await click('#retry');
    await click('#switch');await click('#choices button:nth-child(2)');await shot('search');
    await route('R45 R45 R45 F50 F50 F50 F50 F50 F50 F50 F25');
    await shot('lamp');
    await click('#submit');assert.equal(await text('#verdict'),'成功到达');await click('#review [data-close]');
    await click('#switch');await click('#choices button:nth-child(3)');await shot('detour');
    await route('F50 F50 F50');
    await click('#focusMode');
    await page.waitForSelector('.focused');
    await action('F50');
    assert.equal(await text('#state'),'就绪');
    assert.equal(await text('#feedback'),'等待下一步');
    await click('#focusMode');
    await page.waitForSelector('body:not(.focused)');
    assert.equal(await text('#state'),'未执行');
    await click('#restart');await click('#again');
    await route('R45 F50 F50 F50 L45 F50 F50 F50 F50 F50 F25 L45 L45 F25');
    await shot('side');
    await click('#submit');assert.equal(await text('#verdict'),'成功到达');await click('#retry');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{
      const b=document.querySelector('[data-action=F50]');
      b.click();b.click();
    });
    assert(await page.isDisabled('#submit'));
    await page.waitForTimeout(145);
    await page.keyboard.press('Escape');
    assert.equal(await text('#state'),'已停止');
    assert.equal(await text('#count'),'1');
    await click('#halt');
    await action('L15');
    assert.equal(await text('#state'),'就绪');
    await page.goto(url+'#focus');
    await page.reload();
    await page.waitForSelector('.focused');
    assert.equal(await text('#count'),'0');
    assert(!await page.isVisible('#restart'));
    assert.deepEqual(errors,[]);
    console.log('Passed',file,dest);
  }finally{await browser.close()}
})().catch(e=>{console.error(errors,e);process.exitCode=1});
