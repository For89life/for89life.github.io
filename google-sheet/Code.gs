// Gerelt Solutions — Захиалга, имэйл, төлбөрийн QR. Тохиргоог ТОХИРУУЛГА.md файлаас үзнэ үү.

// Сайтын JS дотор ижил утга байх ёстой. Энэ нь жинхэнэ нууцлал БИШ —
// код нь олон нийтэд ил. Зөвхөн хаягийг санамсаргүй олсон бот
// шууд хог бичихээс сэргийлнэ.
var TOKEN = 'gerelt-2026';

// Хүснэгтийн дэд хуудасны нэр
var TAB = 'Хүсэлтүүд';

var HEADERS = ['Огноо', 'Нэр', 'Утас', 'Имэйл', 'Багц', 'Үйлчилгээ',
               'Төсөв', 'Тайлбар', 'Хуудас', 'Эх сурвалж', 'Төлөв'];

var STATUSES = ['Шинэ', 'Холбогдсон', 'Санал илгээсэн', 'Гэрээ хийсэн', 'Татгалзсан'];

// Нэг удаад буцаах хамгийн их мөр
var MAX_ROWS = 300;

// Нууц үг таах оролдлогын хязгаар ба хориглох хугацаа (секунд)
var MAX_FAILS = 10;
var LOCK_SEC = 600;


function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return json_({ ok: false, err: 'empty' });

    var p = JSON.parse(e.postData.contents);
    var action = p.action || 'lead';

    if (action === 'payment') return savePayment_(p);
    if (action === 'list')   return handleList_(p);
    if (action === 'status') return handleStatus_(p);
    if (action === 'lead')   return handleLead_(p);

    return json_({ ok: false, err: 'үйлдэл танигдсангүй' });
  } catch (err) {
    return json_({ ok: false, err: 'Серверийн алдаа' });
  }
}


// Хөтчөөр хаягийг нээж шалгахад ажиллаж байгаа эсэхийг харуулна
function doGet() {
  return json_({ ok: true, msg: 'Gerelt lead endpoint ажиллаж байна' });
}


// ── 1. ХҮСЭЛТ БҮРТГЭХ ────────────────────────────────────────

function handleLead_(p) {
  if (p.token !== TOKEN) return json_({ ok: false, err: 'token' });

  // Зөгийн урхи: жинхэнэ хүн энэ талбарыг хардаггүй тул хоосон ирнэ.
  // Бот бөглөсөн бол амжилттай гэж хариулаад мөрийг бичихгүй —
  // алдаа буцаавал бот дахин оролддог.
  if (p.botcheck) return json_({ ok: true });

  var name = cut_(p.name);
  var contact = cut_(p.contact);
  if (!name || !contact) return json_({ ok: false, err: 'blank' });

  var isMail = contact.indexOf('@') !== -1;
  var id = Utilities.getUuid().slice(0, 8).toUpperCase();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  var sh, row;
  try {
    sh = sheet_();
    if (!sh.getRange(1, 12).getValue()) {
      sh.getRange(1, 12, 1, 2).setValues([['Захиалгын код', 'Мэдэгдэл']]);
    }
    row = sh.getLastRow() + 1;
    var fields = [name, isMail ? '' : contact, isMail ? contact : '',
      cut_(p.pkg), cut_(p.service), cut_(p.budget), cut_(p.message, 4000),
      cut_(p.page, 500), cut_(p.referrer, 500) || 'Шууд'];
    // Google Sheets томьёо болон утасны дугаар болгон хувиргахаас хамгаална.
    sh.getRange(row, 2, 1, 12).setNumberFormat('@');
    sh.getRange(row, 1, 1, 13).setValues([[new Date()].concat(
      fields.map(function(v) { return /^[=+@'-]/.test(v) ? "'" + v : v; }),
      ['Шинэ', id, 'Хүлээгдэж байна'])]);
    sh.getRange(row, 1).setNumberFormat('yyyy-MM-dd HH:mm');
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  // Хуучин сайт өөрөө Web3Forms руу илгээдэг.
  var mail = 'Web3Forms';
  if (p.serverMail) {
    try {
      notify_(p, id);
      mail = 'Илгээсэн';
    } catch (err) {
      mail = 'Илгээж чадсангүй';
    }
  }
  var payment = null;
  try {
    if (sh.getRange(row, 12).getValue() === id) sh.getRange(row, 13).setValue(mail);
    payment = payment_();
  } catch (err) { console.warn('Захиалгын нэмэлт мэдээллийг уншиж чадсангүй'); }
  return json_({ok:true, id:id, mail:mail, payment:payment});
}


// ── 2. АДМИН: ЖАГСААЛТ ───────────────────────────────────────

function handleList_(p) {
  var err = auth_(p);
  if (err) return json_({ ok: false, err: err });

  var sh = sheet_();
  var last = sh.getLastRow();
  if (last < 2) return json_({ ok: true, rows: [], total: 0, url: ssUrl_(), payment: payment_() });

  var n = Math.min(last - 1, MAX_ROWS);
  var start = last - n + 1;
  var vals = sh.getRange(start, 1, n, 13).getValues();

  // Шинэ нь эхэндээ байхаар эргүүлнэ
  var rows = [];
  for (var i = vals.length - 1; i >= 0; i--) {
    var v = vals[i];
    rows.push({
      row: start + i,            // хүснэгтийн жинхэнэ мөрийн дугаар
      date: fmtDate_(v[0]),
      name: String(v[1]),
      phone: String(v[2]),
      email: String(v[3]),
      pkg: String(v[4]),
      service: String(v[5]),
      budget: String(v[6]),
      message: String(v[7]),
      referrer: String(v[9]),
      status: String(v[10]), id: String(v[11]), mail: String(v[12])
    });
  }

  return json_({ ok: true, rows: rows, total: last - 1, url: ssUrl_(), payment: payment_() });
}


// ── 3. АДМИН: ТӨЛӨВ СОЛИХ ────────────────────────────────────

function handleStatus_(p) {
  var err = auth_(p);
  if (err) return json_({ ok: false, err: err });

  var sh = sheet_();
  var row = Number(p.row);
  // Толгой мөрийг (1) хөндүүлэхгүй
  if (!(row >= 2 && row <= sh.getLastRow())) return json_({ ok: false, err: 'мөр буруу' });
  if (STATUSES.indexOf(p.status) === -1) return json_({ ok: false, err: 'төлөв буруу' });

  if (p.id && sh.getRange(row, 12).getValue() !== p.id) {
    return json_({ok:false, err:'Жагсаалтыг шинэчилнэ үү'});
  }
  sh.getRange(row, HEADERS.length).setValue(p.status);
  return json_({ ok: true });
}


// ── НУУЦ ҮГ ШАЛГАХ ───────────────────────────────────────────
// Алдаа гарвал мөр, үгүй бол null буцаана.

function auth_(p) {
  var want = PropertiesService.getScriptProperties().getProperty('ADMIN_PASS');
  if (!want) return 'ADMIN_PASS тохируулаагүй байна';

  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails') || 0);
  if (fails >= MAX_FAILS) return 'Хэт олон буруу оролдлого. 10 минутын дараа дахин үзнэ үү.';

  if (String(p.pass || '') !== want) {
    cache.put('fails', String(fails + 1), LOCK_SEC);
    Utilities.sleep(1000);        // таах оролдлогыг удаашруулна
    return 'Нууц үг буруу';
  }

  cache.remove('fails');
  return null;
}


// ── ТУСЛАХ ФУНКЦУУД ──────────────────────────────────────────

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(TAB);
  if (!sh) sh = ss.insertSheet(TAB);
  if (sh.getLastRow() === 0) initHeader_(sh);
  return sh;
}


function initHeader_(sh) {
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    .setFontWeight('bold')
    .setBackground('#f1f3f4');
  sh.setFrozenRows(1);

  // Өргөнийг агуулгад тохируулна — Тайлбар хамгийн өргөн
  var widths = [140, 150, 120, 200, 160, 160, 160, 320, 200, 140, 130];
  for (var i = 0; i < widths.length; i++) sh.setColumnWidth(i + 1, widths[i]);

  // Төлөв баганыг сонголттой болгоно — гараар бичихэд алдаа гардаг
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUSES, true).setAllowInvalid(false).build();
  sh.getRange(2, HEADERS.length, sh.getMaxRows() - 1, 1).setDataValidation(rule);
}


// Зөвхөн getUrl() буцаавал хүснэгтийн ХАМГИЙН ЭХНИЙ таб нээгддэг.
// Тэр нь Google-ийн үүсгэсэн хоосон Sheet1 байдаг тул «хүснэгт хоосон
// байна» гэсэн сэтгэгдэл төрүүлнэ. gid нэмж яг Хүсэлтүүд таб руу
// чиглүүлнэ.
function ssUrl_() {
  return SpreadsheetApp.getActiveSpreadsheet().getUrl()
       + '#gid=' + sheet_().getSheetId();
}


function fmtDate_(v) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  }
  return String(v);
}


function cut_(v, n) {
  return String(v == null ? '' : v).trim().slice(0, n || 300);
}


function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}


function notify_(p, id) {
  var recipients = (PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || '')
    .split(',').map(function(address) { return address.trim(); }).filter(Boolean);
  if (!recipients.length) throw new Error('NOTIFY_EMAIL');
  MailApp.sendEmail({
    to: recipients[0],
    ...(recipients.length > 1 ? {bcc: recipients.slice(1).join(',')} : {}),
    subject: 'Gerelt Solutions — Шинэ захиалга #' + id,
    body: [
      'Захиалгын код: ' + id,
      'Нэр: ' + cut_(p.name),
      'Холбоо барих: ' + cut_(p.contact),
      'Багц: ' + cut_(p.pkg),
      'Үйлчилгээ: ' + cut_(p.service),
      'Төсөв: ' + cut_(p.budget),
      '', cut_(p.message, 4000)
    ].join('\n')
  });
}

function payment_() {
  var stored = PropertiesService.getScriptProperties().getProperty('PAYMENT');
  // Админ дансыг нуух үед 'null' хадгалагдана.
  if (stored == null) return {bank:'TDB', owner:'Амарболд', account:'220004000453202866'};
  return JSON.parse(stored);
}

function savePayment_(p) {
  var err = auth_(p);
  if (err) return json_({ok:false, err:err});
  var value = null;
  if (p.clear !== true) {
    var account = cut_(p.account, 100).replace(/\s/g, '').toUpperCase();
    var bank = cut_(p.bank, 80), owner = cut_(p.owner, 120);
    if (!bank || !owner || !/^(?:\d{6,34}|MN\d{18})$/.test(account)) {
      return json_({ok:false, err:'Банк, хүлээн авагч болон дансны дугаараа шалгана уу.'});
    }
    value = {bank:bank, owner:owner, account:account};
  }
  PropertiesService.getScriptProperties().setProperty('PAYMENT', JSON.stringify(value));
  return json_({ok:true, payment:value});
}
