import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {mock} from '../supabase/functions/rpm-ai-lab/lab.mjs';

const require=createRequire(import.meta.url);
let chromium;
if(process.env.PLAYWRIGHT_MODULE) ({chromium}=require(process.env.PLAYWRIGHT_MODULE));
const source=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const fixtureHTML='<html><body><aside id="sidebar"></aside><main id="content"></main></body></html>';
const response={success:true,mode:'simulation',output:mock(),usage:{requests:0,input_tokens:0,output_tokens:0}};
test('RPM Beta browser: Admin menu, read-only TP, fixed mock, quiz, downloads, live lock, denied and guru roles', {skip:!chromium?'Run the dedicated workflow / set PLAYWRIGHT_MODULE to run Chromium checks':false}, async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const context=await browser.newContext({acceptDownloads:true});
  const page=await context.newPage();
  const errors=[],calls=[];
  page.on('pageerror',e=>errors.push(e.message));
  let mode='ok';
  await page.route('https://fixture.invalid/**',async route=>{
    const url=route.request().url();
    if(url.endsWith('/')) return route.fulfill({contentType:'text/html',body:fixtureHTML});
    if(url.includes('/functions/v1/rpm-ai-lab')){
      const req=route.request(),payload=req.postDataJSON();
      calls.push(payload);assert.equal(req.headers()['x-session-token'],'fixture-token');
      const d=mode==='denied'?{success:false,error:'admin_only'}:
       payload.action==='status'?{success:true,model:'claude-sonnet-4-6',live:true}:
       payload.action==='objectives'?{success:true,year:'Simulasi',items:[{subject:'Matematika',description:'TP simulasi',topic:'Diagram batang'}]}:
       payload.action==='mock'?response:{success:false,error:'unexpected_action'};
      return route.fulfill({status:mode==='denied'?403:200,contentType:'application/json',body:JSON.stringify(d)})
    }
    return route.fulfill({contentType:'text/javascript',body:''});
  });
  await page.goto('https://fixture.invalid/');
  await page.evaluate(()=>{window.currentUser={role:'admin'};window.activeModule='dashboard';window.SUPABASE_URL='https://fixture.invalid';window.SUPABASE_PUBLISHABLE_KEY='fixture-public';window.getAuthToken=()=> 'fixture-token';});
  await page.addScriptTag({content:source('admin-rpm-ai-lab.js')});
  await page.addScriptTag({content:source('admin-sidebar-clean.js')});
  await page.evaluate(()=>window.__cqRenderAdminSidebar());
  await page.getByRole('button',{name:'RPM AI Lab Beta'}).click();
  await page.locator('#rl-status').filter({hasText:'simulasi saja'}).waitFor();
  assert.equal(await page.locator('#rl-mock').isEnabled(),true);
  await page.locator('#rl-confirm').check();
  assert.equal(await page.locator('#rl-live').isDisabled(),true);
  await page.locator('#rl-live').evaluate(el=>el.onclick()); // programmatic call also blocked
  assert.equal(calls.some(c=>c.action==='generate'),false);
  await page.locator('#rl-sem').selectOption('2');
  await page.locator('#rl-tp-load').click();
  await page.locator('#rl-status').filter({hasText:'tanpa perubahan data'}).waitFor();
  await page.locator('#rl-tp-select').selectOption('0');
  assert.equal(await page.locator('#rl-tp').inputValue(),'TP simulasi');
  assert.deepEqual(calls.find(c=>c.action==='objectives'),{action:'objectives',grade:4,semester_no:2});
  await page.locator('#rl-mock').click();
  await page.locator('#rl-result h2').filter({hasText:'Hasil simulasi tetap'}).waitFor();
  assert.equal(await page.locator('#rl-result ol li').count(),15);
  assert.match(await page.locator('#rl-result pre').first().textContent(),/60 menit/);
  assert.equal(await page.locator('#rl-requests').textContent(),'0');
  assert.equal(await page.locator('#rl-in').textContent(),'0');
  assert.equal(await page.locator('#rl-out').textContent(),'0');
  for(const q of response.output.quiz) await page.locator('.rl-quiz button').nth(q.answer).click();
  assert.equal(await page.locator('.rl-quiz').textContent(),'Skor 5/5');
  for(const [action,filename,needle] of [['text','RPM-LKPD-Asesmen.txt','60 menit'],['slides','RPM-Slide-16x9.html','<section>'],['game','RPM-Game.html','Game Pembelajaran']]){
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action="'+action+'"]').click()]);
    assert.equal(download.suggestedFilename(),filename);
    assert.ok(readFileSync(await download.path(),'utf8').includes(needle));
  }
  assert.equal(calls.some(c=>c.action==='generate'),false);
  mode='denied';
  await page.evaluate(()=>window.openCleanAdminRpmAiLab());
  await page.locator('#rl-status').filter({hasText:'admin_only'}).waitFor();
  assert.equal(await page.locator('#rl-mock').isDisabled(),true);
  assert.equal(await page.locator('#rl-tp-load').isDisabled(),true);
  assert.equal(await page.locator('#rl-live').isDisabled(),true);
  await page.evaluate(()=>{window.currentUser={role:'guru_mapel'};document.getElementById('sidebar').replaceChildren();document.getElementById('content').replaceChildren()});
  const before=calls.length;
  await page.evaluate(()=>{window.__cqRenderAdminSidebar();window.openCleanAdminRpmAiLab();window.renderAdminRpmAiLab(document.getElementById('content'))});
  assert.equal(await page.locator('[data-admin-nav="rpm-ai-lab"]').count(),0);
  assert.equal(await page.locator('.rpm-lab').count(),0);
  assert.equal(calls.length,before);
  assert.deepEqual(errors,[]);
  assert.match(source('index.html'),/admin-rpm-ai-lab\.js\?v=20261222-beta1/);
 }finally{await browser.close()}
});
