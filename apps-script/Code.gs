const CONFIG = {
  ADMIN_EMAIL: 'GANTI_DENGAN_EMAIL_ADMIN@gmail.com',
  GOOGLE_OAUTH_CLIENT_ID: 'GANTI_DENGAN_CLIENT_ID.apps.googleusercontent.com',
  SPREADSHEET_ID_PROPERTY: 'MAINTENANCE_SPREADSHEET_ID',
  SHEET_NAME: 'Laporan'
};

const HEADERS = ['id','level','status','date','hostname','model','serial','event','createdAt','updatedAt'];

function setup() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty(CONFIG.SPREADSHEET_ID_PROPERTY);
  let ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('Database Laporan Pemeliharaan IT Infrastructure');
    props.setProperty(CONFIG.SPREADSHEET_ID_PROPERTY, ss.getId());
  }
  let sh = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) sh = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
  sh.setFrozenRows(1);
  sh.getRange(1,1,1,HEADERS.length).setFontWeight('bold');
  Logger.log('Spreadsheet: ' + ss.getUrl());
  return ss.getUrl();
}

function doGet(e) {
  const callback = (e && e.parameter && e.parameter.callback) || '';
  if (!/^[a-zA-Z_$][0-9a-zA-Z_$\.]*$/.test(callback)) {
    return ContentService.createTextOutput('Callback JSONP tidak valid').setMimeType(ContentService.MimeType.TEXT);
  }
  try {
    const rows = readRows_();
    const body = JSON.stringify({ ok:true, data:rows });
    return ContentService.createTextOutput(callback + '(' + body + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  } catch (err) {
    const body = JSON.stringify({ ok:false, error:String(err.message || err) });
    return ContentService.createTextOutput(callback + '(' + body + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.parameter && e.parameter.payload) || '{}');
    const email = verifyAdmin_(payload.idToken);
    const action = String(payload.action || '');
    const item = payload.item || {};
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sh = getSheet_();
      const values = sh.getDataRange().getValues();
      const idCol = HEADERS.indexOf('id');
      if (action === 'add') {
        const now = new Date().toISOString();
        const id = Utilities.getUuid();
        sh.appendRow([id,item.level,item.status,item.date,item.hostname || '',item.model || '',item.serial || '',item.event,now,now]);
        return output_({ok:true,id:id,by:email});
      }
      if (action === 'update' || action === 'delete') {
        const id = String(item.id || '');
        const rowIndex = values.findIndex((r,i) => i > 0 && String(r[idCol]) === id);
        if (rowIndex < 1) throw new Error('Data tidak ditemukan.');
        if (action === 'delete') {
          sh.deleteRow(rowIndex + 1);
        } else {
          const old = values[rowIndex];
          sh.getRange(rowIndex + 1,1,1,HEADERS.length).setValues([[
            id,item.level,item.status,item.date,item.hostname || '',item.model || '',item.serial || '',item.event,old[8],new Date().toISOString()
          ]]);
        }
        return output_({ok:true,by:email});
      }
      throw new Error('Aksi tidak dikenal.');
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return output_({ok:false,error:String(err.message || err)});
  }
}

function verifyAdmin_(idToken) {
  if (!idToken) throw new Error('Silakan login dengan akun administrator.');
  if (CONFIG.ADMIN_EMAIL.indexOf('GANTI_') === 0 || CONFIG.GOOGLE_OAUTH_CLIENT_ID.indexOf('GANTI_') === 0) {
    throw new Error('Konfigurasi administrator belum dilengkapi.');
  }
  const response = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), {muteHttpExceptions:true});
  if (response.getResponseCode() !== 200) throw new Error('Token login tidak valid atau kedaluwarsa.');
  const claims = JSON.parse(response.getContentText());
  if (claims.aud !== CONFIG.GOOGLE_OAUTH_CLIENT_ID) throw new Error('Aplikasi OAuth tidak cocok.');
  if (String(claims.email || '').toLowerCase() !== CONFIG.ADMIN_EMAIL.toLowerCase() || claims.email_verified !== 'true') {
    throw new Error('Akun ini tidak memiliki hak administrator.');
  }
  return claims.email;
}

function readRows_() {
  const sh = getSheet_();
  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];
  return data.slice(1).filter(r => r[0]).map(r => ({
    id:String(r[0]), level:String(r[1]), status:String(r[2]),
    date:toDateInput_(r[3]), hostname:String(r[4] || ''),
    model:String(r[5] || ''), serial:String(r[6] || ''), event:String(r[7] || '')
  }));
}

function toDateInput_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm");
  }
  return String(value || '');
}

function getSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_ID_PROPERTY);
  if (!id) throw new Error('Database belum dibuat. Jalankan fungsi setup() terlebih dahulu.');
  const sh = SpreadsheetApp.openById(id).getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) throw new Error('Sheet database tidak ditemukan.');
  return sh;
}

function output_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
