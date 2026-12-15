/**
 * Gerelt Solutions — хүсэлтийн бүртгэлийн сан
 *
 * Сайтын «Илгээх» товч энэ скрипт рүү JSON илгээж, хариултыг
 * Google Sheet-ийн мөр болгон бүртгэнэ.
 *
 * Имэйл мэдэгдлийг Web3Forms хариуцдаг тул энд имэйл явуулахгүй —
 * тэгэхгүй бол хүсэлт болгонд хоёр имэйл ирнэ. Web3Forms-оос
 * татгалзвал доорх notify_() функцийн тайлбарыг авч идэвхжүүлнэ.
 *
 * Тохируулах заавар: google-sheet/ТОХИРУУЛГА.md
 */

// Сайтын JS дотор ижил утга байх ёстой. Энэ нь жинхэнэ нууцлал БИШ —
// код нь олон нийтэд ил. Зөвхөн хаягийг санамсаргүй олсон бот
// шууд хог бичихээс сэргийлнэ.
var TOKEN = 'gerelt-2026';

// Хүснэгтийн дэд хуудасны нэр
var TAB = 'Хүсэлтүүд';

var HEADERS = ['Огноо', 'Нэр', 'Утас', 'Имэйл', 'Багц', 'Үйлчилгээ',
               'Төсөв', 'Тайлбар', 'Хуудас', 'Эх сурвалж', 'Төлөв'];

var STATUSES = ['Шинэ', 'Холбогдсон', 'Санал илгээсэн', 'Гэрээ хийсэн', 'Татгалзсан'];


function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return json_({ ok: false, err: 'empty' });

    var p = JSON.parse(e.postData.contents);

    if (p.token !== TOKEN) return json_({ ok: false, err: 'token' });

    // Зөгийн урхи: жинхэнэ хүн энэ талбарыг хардаггүй тул хоосон ирнэ.
    // Бот бөглөсөн бол амжилттай гэж хариулаад мөрийг бичихгүй —
    // алдаа буцаавал бот дахин оролддог.
    if (p.botcheck) return json_({ ok: true });

    var name = cut_(p.name);
    var contact = cut_(p.contact);
    if (!name && !contact) return json_({ ok: false, err: 'blank' });

    var isMail = contact.indexOf('@') !== -1;

    appendLead_([
      new Date(),
      name,
      isMail ? '' : contact,
      isMail ? contact : '',
      cut_(p.pkg),
      cut_(p.service),
      cut_(p.budget),
      cut_(p.message, 4000),
      cut_(p.page, 500),
      cut_(p.referrer, 500) || 'Шууд',
      'Шинэ'
    ]);

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, err: String(err) });
  }
}


// Хөтчөөр хаягийг нээж шалгахад ажиллаж байгаа эсэхийг харуулна
function doGet() {
  return json_({ ok: true, msg: 'Gerelt lead endpoint ажиллаж байна' });
}


function appendLead_(row) {
  var sh = sheet_();
  sh.appendRow(row);
  // Огноог уншигдахаар хэлбэржүүлнэ
  sh.getRange(sh.getLastRow(), 1).setNumberFormat('yyyy-MM-dd HH:mm');
}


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
  sh.getRange(2, HEADERS.length, 2000, 1).setDataValidation(rule);
}


function cut_(v, n) {
  return String(v == null ? '' : v).trim().slice(0, n || 300);
}


function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}


/**
 * Web3Forms-оос татгалзвал ЭНЭ ФУНКЦИЙГ идэвхжүүлж, doPost доторх
 * appendLead_-ийн дараа notify_(p) гэж дуудна. Тэгэхгүй бол хүсэлт
 * болгонд хоёр имэйл ирнэ.
 *
function notify_(p) {
  MailApp.sendEmail({
    to: 'ganboldamarbold1@gmail.com',
    subject: 'Gerelt — шинэ хүсэлт: ' + cut_(p.name),
    body: [
      'Нэр: ' + cut_(p.name),
      'Холбоо барих: ' + cut_(p.contact),
      'Багц: ' + cut_(p.pkg),
      'Үйлчилгээ: ' + cut_(p.service),
      'Төсөв: ' + cut_(p.budget),
      '',
      cut_(p.message, 4000)
    ].join('\n')
  });
}
*/
