/**
 * BACKEND GOOGLE APPS SCRIPT - JURNAL KEGIATAN SISWA TK (SISTEM 3 SHEET)
 * 1. DataSiswa       : Master NIS, Nama Anak, dan Kelas
 * 2. DaftarKegiatan  : Master Daftar Kegiatan Harian
 * 3. DataKegiatan    : Hasil Pencatatan + Link Foto Auto-Rename
 */

const SHEET_KEGIATAN = "DataKegiatan";
const SHEET_SISWA = "DataSiswa";
const SHEET_MASTER_KEGIATAN = "DaftarKegiatan";
const DRIVE_FOLDER_NAME = "Foto_Kegiatan_Siswa_TK";

/**
 * Jalankan fungsi ini SEKALI di editor Apps Script untuk membuat 3 tab sheet otomatis.
 */
function setupSpreadsheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Setup Sheet Hasil Pencatatan (DataKegiatan)
  let sheetKegiatan = ss.getSheetByName(SHEET_KEGIATAN);
  if (!sheetKegiatan) {
    sheetKegiatan = ss.insertSheet(SHEET_KEGIATAN);
  }
  const headersKegiatan = [
    "Timestamp", "NIS", "Nama Anak", "Kelas", "Kegiatan", 
    "Catatan Guru", "Link Foto", "Semester", "Tanggal", 
    "Jam", "Bulan", "Tahun", "Kode Kegiatan"
  ];
  sheetKegiatan.getRange(1, 1, 1, headersKegiatan.length).setValues([headersKegiatan]);
  sheetKegiatan.getRange(1, 1, 1, headersKegiatan.length).setFontWeight("bold").setBackground("#2563eb").setFontColor("#ffffff");
  sheetKegiatan.setFrozenRows(1);

  // 2. Setup Sheet Master Siswa (DataSiswa)
  let sheetSiswa = ss.getSheetByName(SHEET_SISWA);
  if (!sheetSiswa) {
    sheetSiswa = ss.insertSheet(SHEET_SISWA);
    const headersSiswa = ["NIS", "Nama Anak", "Kelas"];
    const sampleSiswa = [
      ["202601", "Aisyah Putri", "TK A - Bintang"],
      ["202602", "Arka Pratama", "TK B - Matahari"],
      ["202603", "Bima Sakti", "TK A - Bulan"],
      ["202604", "Cinta Kirana", "TK B - Pelangi"],
      ["202605", "Daffa Alfarizi", "Kelompok Bermain (KB)"]
    ];
    sheetSiswa.getRange(1, 1, 1, headersSiswa.length).setValues([headersSiswa]);
    sheetSiswa.getRange(1, 1, 1, headersSiswa.length).setFontWeight("bold").setBackground("#0284c7").setFontColor("#ffffff");
    sheetSiswa.getRange(2, 1, sampleSiswa.length, 3).setValues(sampleSiswa);
    sheetSiswa.setFrozenRows(1);
  }

  // 3. Setup Sheet Master Daftar Kegiatan (DaftarKegiatan)
  let sheetMasterKeg = ss.getSheetByName(SHEET_MASTER_KEGIATAN);
  if (!sheetMasterKeg) {
    sheetMasterKeg = ss.insertSheet(SHEET_MASTER_KEGIATAN);
    const headersMasterKeg = ["Nama Kegiatan"];
    const sampleKegiatan = [
      ["Menyusun Balok Menara"],
      ["Melukis dengan Jari (Finger Painting)"],
      ["Mewarnai Gambar Pemandangan"],
      ["Bermain Peran & Bercerita"],
      ["Senam Ceria Pagi"],
      ["Menghitung Benda di Sekitar"],
      ["Praktik Mencuci Tangan & Gosok Gigi"]
    ];
    sheetMasterKeg.getRange(1, 1, 1, headersMasterKeg.length).setValues([headersMasterKeg]);
    sheetMasterKeg.getRange(1, 1, 1, headersMasterKeg.length).setFontWeight("bold").setBackground("#0d9488").setFontColor("#ffffff");
    sheetMasterKeg.getRange(2, 1, sampleKegiatan.length, 1).setValues(sampleKegiatan);
    sheetMasterKeg.setFrozenRows(1);
  }
}

/**
 * Generate Kode Kegiatan Unik: KEG-YYYYMMDD-XXXX
 */
function generateActivityCode() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const random4Digit = Math.floor(1000 + Math.random() * 9000);
  
  return `KEG-${yyyy}${mm}${dd}-${random4Digit}`;
}

/**
 * Membaca seluruh data: Master Siswa, Master Kegiatan, dan Hasil Pencatatan
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    
    // 1. Ambil Master Siswa
    const students = [];
    const sheetSiswa = ss.getSheetByName(SHEET_SISWA);
    if (sheetSiswa && sheetSiswa.getLastRow() > 1) {
      const rowsSiswa = sheetSiswa.getDataRange().getValues();
      for (let i = 1; i < rowsSiswa.length; i++) {
        if (rowsSiswa[i][1]) {
          students.push({
            nis: String(rowsSiswa[i][0] || "NONIS").trim(),
            nama: String(rowsSiswa[i][1]).trim(),
            kelas: String(rowsSiswa[i][2] || "").trim()
          });
        }
      }
    }

    // 2. Ambil Master Daftar Kegiatan
    const activities = [];
    const sheetMasterKeg = ss.getSheetByName(SHEET_MASTER_KEGIATAN);
    if (sheetMasterKeg && sheetMasterKeg.getLastRow() > 1) {
      const rowsKeg = sheetMasterKeg.getDataRange().getValues();
      for (let i = 1; i < rowsKeg.length; i++) {
        if (rowsKeg[i][0]) {
          activities.push(String(rowsKeg[i][0]).trim());
        }
      }
    }

    // 3. Ambil Data Hasil Pencatatan Kegiatan
    const records = [];
    const sheetKegiatan = ss.getSheetByName(SHEET_KEGIATAN);
    if (sheetKegiatan && sheetKegiatan.getLastRow() > 1) {
      const rowsData = sheetKegiatan.getDataRange().getValues();
      for (let i = 1; i < rowsData.length; i++) {
        const row = rowsData[i];
        records.push({
          id: String(i),
          timestamp: row[0],
          nis: String(row[1] || "NONIS"),
          namaAnak: row[2],
          kelas: row[3],
          kegiatan: row[4],
          catatan: row[5],
          linkFoto: row[6],
          semester: row[7],
          tanggal: row[8] || "",
          jam: row[9] || "",
          bulan: row[10] || "",
          tahun: row[11] || "",
          kodeKegiatan: row[12] || ""
        });
      }
    }
    
    return createJsonResponse({ 
      status: "success", 
      students: students,
      activities: activities,
      data: records 
    });
    
  } catch (error) {
    return createJsonResponse({ status: "error", message: error.toString() });
  }
}

/**
 * Menyimpan data baru & upload foto dengan rename otomatis ke Google Drive
 */
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_KEGIATAN);
    
    if (!sheet) {
      setupSpreadsheet();
      sheet = ss.getSheetByName(SHEET_KEGIATAN);
    }
    
    const kodeKegiatan = generateActivityCode();
    const nisSiswa = payload.nis || "NONIS";
    
    let photoUrl = "";
    let savedFileName = "";
    
    if (payload.photoBase64 && payload.photoBase64.startsWith("data:image")) {
      const uploadResult = saveImageToDrive(
        payload.photoBase64, 
        nisSiswa, 
        payload.namaAnak, 
        payload.kegiatan, 
        kodeKegiatan
      );
      photoUrl = uploadResult.url;
      savedFileName = uploadResult.fileName;
    }
    
    const newRow = [
      payload.timestamp,
      nisSiswa,
      payload.namaAnak,
      payload.kelas,
      payload.kegiatan,
      payload.catatan,
      photoUrl,
      payload.semester,
      payload.tanggal,
      payload.jam,
      payload.bulan,
      payload.tahun,
      kodeKegiatan
    ];
    
    sheet.appendRow(newRow);
    
    return createJsonResponse({
      status: "success",
      message: "Data berhasil disimpan",
      photoUrl: photoUrl,
      kodeKegiatan: kodeKegiatan,
      fileName: savedFileName
    });
    
  } catch (error) {
    return createJsonResponse({ status: "error", message: error.toString() });
  }
}

/**
 * Rename file foto: [NIS]_[Nama_Anak]_[Kegiatan]_[Kode_Kegiatan].jpg
 */
function saveImageToDrive(base64Data, nis, namaAnak, kegiatan, kodeKegiatan) {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  let folder;
  if (folders.hasNext()) {
    folder = folders.next();
  } else {
    folder = DriveApp.createFolder(DRIVE_FOLDER_NAME);
  }
  
  const parts = base64Data.split(",");
  const mimeType = parts[0].match(/:(.*?);/)[1];
  const byteCharacters = Utilities.base64Decode(parts[1]);
  
  const cleanNis = String(nis).trim().replace(/[^a-zA-Z0-9-]/g, "");
  const cleanNama = String(namaAnak).trim().replace(/[^a-zA-Z0-9]+/g, "_");
  const cleanKegiatan = String(kegiatan).trim().replace(/[^a-zA-Z0-9]+/g, "_").substring(0, 25);
  
  const fileName = `${cleanNis}_${cleanNama}_${cleanKegiatan}_${kodeKegiatan}.jpg`;
  
  const blob = Utilities.newBlob(byteCharacters, mimeType, fileName);
  const file = folder.createFile(blob);
  
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Access.VIEW);
  
  return {
    url: `https://lh3.googleusercontent.com/d/${file.getId()}`,
    fileName: fileName
  };
}

function createJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}