// node --test google-sheet/orders.test.cjs — Google болон имэйлд хандахгүй.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {chromium} = require('playwright');

test('Захиалга, QR, мэдэгдэл, төлөв', async t => {
  const settings = {ADMIN_PASS:'test', NOTIFY_EMAIL:'test@example.invalid, other@example.invalid'};
  const sent = [], rows = [[]];
  const props = {getProperty:k=>settings[k], setProperty:(k,v)=>settings[k]=v};
  const sheet = {
    getLastRow:()=>rows.length,
    getRange:(r,c,n=1,w=1)=>({
      setNumberFormat(){return this},
      getValue:()=>rows[r-1]?.[c-1],
      setValue:v=>rows[r-1][c-1]=v,
      setValues:([vs])=>vs.forEach((v,i)=>(rows[r-1]??=[])[c-1+i]=v),
      getValues:()=>rows.slice(r-1,r-1+n).map(row=>row.slice(c-1,c-1+w))
    })
  };
  const api = vm.createContext({
    PropertiesService:{getScriptProperties:()=>props},
    CacheService:{getScriptCache:()=>({get(){},put(){},remove(){}})},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    Utilities:{getUuid:()=>crypto.randomUUID(),sleep(){}},
    SpreadsheetApp:{flush(){}}, MailApp:{sendEmail:m=>sent.push(m)}
  });
  vm.runInContext(fs.readFileSync('google-sheet/Code.gs','utf8'),api);
  Object.assign(api,{json_:v=>v, sheet_:()=>sheet, ssUrl_:()=>'',fmtDate_:()=>''});
  const post = data=>api.doPost({postData:{contents:JSON.stringify(data)}});
  const defaults = post({action:'list',pass:'test'});
  assert.equal(defaults.payment.bank,'TDB');
  assert.equal(defaults.payment.owner,'Амарболд');
  assert.equal(defaults.payment.account,'220004000453202866');
  assert.ok(!JSON.stringify(defaults).includes('@example.invalid'));
  assert.equal(post({action:'payment',clear:true}).ok,false);
  assert.equal(post({action:'list'}).ok,false);
  assert.equal(post({action:'payment',pass:'test',account:'invalid',owner:'X',bank:'B'}).ok,false);
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:375,height:812}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', route=>{
    const req = route.request();
    const url = new URL(req.url());
    if(url.hostname==='script.google.com') return route.fulfill({
      headers:{'access-control-allow-origin':'*'},json:post(req.postDataJSON())
    });
    if(['/', '/orders.js','/account-qr.js','/vendor/qrcode.js'].includes(url.pathname) && url.hostname==='site.test')
      return route.fulfill({path:url.pathname==='/'?'index.html':url.pathname.slice(1)});
    return route.abort();
  });
  await page.goto('https://site.test/');
  const login = async ()=>{
    await page.evaluate(()=>openAdmin());
    await page.fill('#aP','test');
    await page.press('#aP','Enter');
    await page.waitForSelector('#aDash');
  };
  await login();
  await page.click('#paymentSettings summary');
  await page.fill('#bankName','Банк');
  await page.fill('#bankOwner','Туршилт');
  await page.fill('#bankAccount','0012 3456');
  await page.click('#bankForm .dark');
  await page.waitForSelector('#bankNote:text("Хадгаллаа")');
  const png = await page.getAttribute('#previewQR a','href');
  assert.match(png,/^data:image\/png;base64,/);
  await page.evaluate(()=>closeAdmin());
  assert.equal(await page.evaluate(()=>adminPass()),'');
  await page.evaluate(()=>openRequest('Тест',''));
  await page.fill('#rName','=1+2');
  await page.fill('#rContact','00123456');
  await page.click('#orderFields .sbtn');
  const checkReceipt = async code => {
    await page.waitForSelector('#receipt h3');
    assert.equal(await page.textContent('#orderCode'),code ? 'Захиалгын код · '+code : '');
    assert.equal(await page.locator('#receipt img, #receipt canvas, #transfer').count(),0);
    assert.doesNotMatch(await page.innerText('#receipt'),/данс|шилжүүлэг|QR/i);
  };
  await checkReceipt(rows[1][11]);
  assert.equal(rows[1][1],"'=1+2");
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,'test@example.invalid');
  assert.equal(sent[0].bcc,'other@example.invalid');
  assert.ok(!JSON.stringify(post({action:'list',pass:'test'})).includes('@example.invalid'));
  assert.ok(sent[0].subject.includes(rows[1][11]));
  await page.evaluate(()=>closeRequest());
  await login();
  await page.selectOption('.status-sel','Холбогдсон');
  await page.waitForSelector('.status-sel:enabled');
  assert.equal(rows[1][10],'Холбогдсон');
  assert.equal(post({action:'payment',pass:'test',clear:true}).payment,null);
  api.MailApp.sendEmail=()=>{throw Error('mail')};
  const order = post({name:'N',contact:'123456',serverMail:true,token:api.TOKEN});
  assert.equal(order.ok,true);
  assert.equal(order.payment,null);
  assert.equal(rows[2][12],'Илгээж чадсангүй');
  await page.evaluate(()=>closeAdmin());
  let fallbackCount=0;
  const legacyReply = json=>route=>route.fulfill({
    headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type'},json
  });
  await page.route('https://script.google.com/**',legacyReply({ok:true}));
  await page.route('https://api.web3forms.com/**',route=>{
    if(route.request().method()==='POST') fallbackCount++;
    return legacyReply({success:true})(route);
  });
  await page.evaluate(()=>openRequest('Тест',''));
  await page.fill('#rName','Тест');
  await page.fill('#rContact','00123456');
  await page.click('#orderFields .sbtn');
  await checkReceipt(null);
  assert.equal(fallbackCount,1);
  assert.deepEqual(errors,[]);
});
