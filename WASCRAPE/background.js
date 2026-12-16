// background.js - Fixed Config Loading dengan Input Manual
console.log('🔧 WA Data with Manual Input loaded');

// Enable side panel hanya untuk WhatsApp Web
const WA_ORIGIN = 'https://web.whatsapp.com';

// Fallback darurat — HANYA dipakai kalau fetch config.json gagal total
// (mis. file kehapus/corrupt). Sumber data yang sebenarnya dipakai untuk
// edit sehari-hari adalah config.json, bukan konstanta ini.
const FALLBACK_CONFIG = {
  messageSuffixes: [
    {
      "id": 1,
      "name": "PB",
      "text": " - Minta Katalog PB"
    },
    {
      "id": 2,
      "name": "SL",
      "text": " - Minta Katalog Smart Lock"
    },
    {
      "id": 3,
      "name": "MM",
      "text": " - Minta Katalog MEVVAH Marmer"
    },
    {
      "id": 4,
      "name": "FLT",
      "text": " - Minta Katalog MEVVAH Fluted"
    },
    {
      "id": 5,
      "name": "Wallboard",
      "text": " - Minta Katalog MEVVAH Wallboard"
    },
    {
      "id": 6,
      "name": "HLW",
      "text": " - Minta Katalog MEVVAH Hollow"
    },
    {
      "id": 7,
      "name": "ALM",
      "text": " - Minta Katalog ALUMINOS"
    },
    {
      "id": 8,
      "name": "Garasi",
      "text": " - Minta Katalog Garasi"
    },
    {
      "id": 9,
      "name": "Firedoor",
      "text": " - Minta Katalog Firedoor"
    }
  ],
  soaList: [
    { "id": 1,  "name": "SEO Robot",                     "value": "SEO Robot" },
    { "id": 2,  "name": "MPFB",                      "value": "MPFB" }
  ],
  tsList: [
    { "id": 1,  "name": "Silfi-SPV-JKT",  "value": "Silfi-SPV-JKT" },
    { "id": 2,  "name": "Ahmad-TS-JKT",    "value": "Ahmad-TS-JKT" },
    { "id": 3,  "name": "Aidil-TS-JKT",    "value": "Aidil-TS-JKT" },
    { "id": 4,  "name": "Aldio-TS-JKT",    "value": "Aldio-TS-JKT" },
    { "id": 5,  "name": "Ali-TS-JKT",      "value": "Ali-TS-JKT" },
    { "id": 6,  "name": "Anggia-TS-JKT",   "value": "Anggia-TS-JKT" },
    { "id": 7,  "name": "Dinda-TS-JKT",    "value": "Dinda-TS-JKT" },
    { "id": 8,  "name": "Dita-TS-JKT",     "value": "Dita-TS-JKT" },
    { "id": 9,  "name": "Gea-TS-JKT",      "value": "Gea-TS-JKT" },
    { "id": 10, "name": "Ilham-TS-JKT",    "value": "Ilham-TS-JKT" },
    { "id": 11, "name": "Jaka-TS-JKT",     "value": "Jaka-TS-JKT" },
    { "id": 12, "name": "Mika-TS-JKT",     "value": "Mika-TS-JKT" },
    { "id": 13, "name": "Nilam-TS-JKT",    "value": "Nilam-TS-JKT" },
    { "id": 14, "name": "Putera-TS-JKT",   "value": "Putera-TS-JKT" },
    { "id": 15, "name": "Putri-TS-JKT",    "value": "Putri-TS-JKT" },
    { "id": 16, "name": "Rio-TS-JKT",      "value": "Rio-TS-JKT" },
    { "id": 17, "name": "Sehu-TS-JKT",     "value": "Sehu-TS-JKT" },
    { "id": 18, "name": "Sintani-TS-JKT",  "value": "Sintani-TS-JKT" },
    { "id": 19, "name": "Yevi-TS-JKT",     "value": "Yevi-TS-JKT" },
    { "id": 20, "name": "Fera-TS-JKT",     "value": "Fera-TS-JKT" },
    { "id": 21, "name": "Winda-TS-JKT",    "value": "Winda-TS-JKT" }
  ]
};

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .then(() => console.log('✅ Side panel ready'))
  .catch((error) => console.log('Side panel:', error));

// Enable side panel hanya di WhatsApp Web
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (!tab.url) return;
  
  try {
    const url = new URL(tab.url);
    
    if (url.origin === WA_ORIGIN) {
      await chrome.sidePanel.setOptions({
        tabId,
        path: 'sidepanel.html',
        enabled: true
      });
    } else {
      await chrome.sidePanel.setOptions({
        tabId,
        enabled: false
      });
    }
  } catch (error) {
    console.log('Error setting side panel:', error);
  }
});

// Handle messages dari side panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📨 Message received:', message.action);
  
  if (message.action === "extractWAData") {
    extractDataFromActiveTab(message.manualData, message.selectedSuffix);
    sendResponse({ status: "extraction_started" });
    return true;
  }
  else if (message.action === "getConfig") {
    getConfig().then(config => {
      console.log('📋 Sending config to side panel:', config);
      sendResponse({ config: config });
    }).catch(error => {
      console.error('❌ Get config error:', error);
      sendResponse({ config: null, error: error.message });
    });
    return true; // Important: return true to indicate async response
  }
  else if (message.action === "saveConfig") {
    saveEditedConfigList(message.configType, message.data).then(success => {
      sendResponse({ success: success });
    }).catch(error => {
      console.error('❌ Save config error:', error);
      sendResponse({ success: false, error: error.message });
    });
    return true; // Important: return true to indicate async response
  }
  else if (message.action === "clearStorage") {
    chrome.storage.local.remove(['editedConfig'], () => {
      console.log('🗑️ Storage cleared');
      sendResponse({ success: true });
    });
    return true;
  }

  // Action tidak dikenali listener ini — JANGAN sendResponse di sini.
  // Kalau ikut sendResponse untuk semua action, ini bakal balapan sama
  // listener lain (di bawah) dan bikin respons ke sidepanel jadi salah,
  // walau proses sebenarnya (mis. saveConfig) masih jalan di background.
  return false;
});

// Function untuk extract data dari tab aktif dengan input manual
async function extractDataFromActiveTab(manualData, selectedSuffix) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || !tab.url.includes('web.whatsapp.com')) {
      sendResultToSidePanel({ 
        success: false, 
        error: "Buka WhatsApp Web terlebih dahulu" 
      });
      return;
    }

    console.log('🔍 Extracting WA data from tab:', tab.id);
    
    // Ambil config dari storage (hanya untuk akhiran pesan)
    const config = await getConfig();
    
    // Execute extraction script di ISOLATED world (aman, tidak bentrok dengan JS halaman WA)
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractWADataWithManual,
      args: [config, manualData, selectedSuffix]
    });

    if (results && results[0] && results[0].result) {
      const extractedData = results[0].result;
      console.log('📊 WA Data extracted:', {
        success: extractedData.success,
        xpathResults: extractedData.xpathResults
      });
      
      // Kirim data ke side panel
      sendResultToSidePanel(extractedData);
    } else {
      sendResultToSidePanel({ 
        success: false, 
        error: "Tidak ada data yang berhasil di-extract dari WhatsApp" 
      });
    }
    
  } catch (error) {
    console.error('❌ Extraction error:', error);
    sendResultToSidePanel({ 
      success: false, 
      error: "Error: " + error.message 
    });
  }
}

function sendResultToSidePanel(data) {
  chrome.runtime.sendMessage({
    action: "waDataResult",
    data: data
  }).catch((error) => {
    // Sidepanel mungkin sudah ditutup saat ekstraksi selesai
    console.warn('⚠️ Sidepanel tidak aktif, hasil tidak terkirim:', error?.message || error);
  });
}

// Load config - config.json (dibundle di extension) sebagai sumber utama,
// hardcode di bawah cuma fallback darurat kalau fetch config.json gagal,
// storage (hasil edit user via CRUD editor) override di atas semuanya.
async function getConfig() {
  try {
    console.log('🔄 Loading config...');

    // 1. Coba baca config.json dari dalam package extension.
    //    Ini file yang sama yang kamu edit manual — jadi ini SATU-SATUNYA
    //    tempat yang perlu diubah kalau mau ganti default messageSuffixes/
    //    soaList/tsList, gak perlu edit dua tempat lagi.
    let defaultConfig = null;
    try {
      const configUrl = chrome.runtime.getURL('config.json');
      const response = await fetch(configUrl);
      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }
      defaultConfig = await response.json();
      console.log('✅ config.json berhasil dimuat sebagai base config');
    } catch (fetchError) {
      console.warn('⚠️ Gagal fetch config.json, pakai fallback hardcode:', fetchError.message);
      defaultConfig = FALLBACK_CONFIG;
    }

    // Jaga-jaga kalau config.json ada tapi salah satu key-nya kosong/hilang —
    // isi dari fallback hardcode per key, bukan seluruh config.
    defaultConfig = {
      messageSuffixes: Array.isArray(defaultConfig.messageSuffixes) && defaultConfig.messageSuffixes.length > 0
        ? defaultConfig.messageSuffixes : FALLBACK_CONFIG.messageSuffixes,
      soaList: Array.isArray(defaultConfig.soaList) && defaultConfig.soaList.length > 0
        ? defaultConfig.soaList : FALLBACK_CONFIG.soaList,
      tsList: Array.isArray(defaultConfig.tsList) && defaultConfig.tsList.length > 0
        ? defaultConfig.tsList : FALLBACK_CONFIG.tsList
    };

    // 2. Baca storage (hasil edit user via CRUD editor) — override per-key jika ada
    const storageResult = await chrome.storage.local.get(['editedConfig']);
    const storageConfig = storageResult.editedConfig || {};

    const finalConfig = {
      messageSuffixes: (Array.isArray(storageConfig.messageSuffixes) && storageConfig.messageSuffixes.length > 0)
        ? storageConfig.messageSuffixes : defaultConfig.messageSuffixes,
      soaList: (Array.isArray(storageConfig.soaList) && storageConfig.soaList.length > 0)
        ? storageConfig.soaList : defaultConfig.soaList,
      tsList: (Array.isArray(storageConfig.tsList) && storageConfig.tsList.length > 0)
        ? storageConfig.tsList : defaultConfig.tsList
    };

    console.log('✅ Config ready:', {
      messageSuffixes: finalConfig.messageSuffixes.length,
      soaList: finalConfig.soaList.length,
      tsList: finalConfig.tsList.length
    });
    return finalConfig;

  } catch (error) {
    console.error('❌ getConfig error:', error);
    throw error;
  }
}

// Merge satu list yang diedit (messageSuffixes / soaList / tsList) ke config lengkap, lalu simpan
async function saveEditedConfigList(configType, data) {
  const validTypes = ['messageSuffixes', 'soaList', 'tsList'];

  if (!validTypes.includes(configType)) {
    throw new Error('Jenis konfigurasi tidak dikenal: ' + configType);
  }
  if (!Array.isArray(data)) {
    throw new Error(configType + ' harus berupa array');
  }

  const currentConfig = await getConfig();
  const mergedConfig = {
    messageSuffixes: currentConfig.messageSuffixes || [],
    soaList: currentConfig.soaList || [],
    tsList: currentConfig.tsList || []
  };
  mergedConfig[configType] = data;

  return saveConfigWithDownload(mergedConfig);
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
// Download file config.json dipisah supaya TIDAK ikut nge-block / nge-gagalin
// proses simpan kalau chrome.downloads bermasalah (mis. blob URL service worker
// yang kadang gak reliable, atau setting "ask where to save each file").
async function saveConfigWithDownload(newConfig) {
  // Validasi config: minimal salah satu list harus ada & berupa array
  const listKeys = ['messageSuffixes', 'soaList', 'tsList'];
  const hasAnyList = newConfig && listKeys.some(key => Array.isArray(newConfig[key]));
  if (!hasAnyList) {
    throw new Error('Config tidak valid: minimal satu dari messageSuffixes, soaList, atau tsList harus berupa array');
  }
  listKeys.forEach(key => {
    if (newConfig[key] !== undefined && !Array.isArray(newConfig[key])) {
      throw new Error(`Config tidak valid: ${key} harus berupa array`);
    }
  });

  // 1. Simpan ke chrome.storage.local — INI yang menentukan sukses/gagalnya save.
  await new Promise((resolve, reject) => {
    chrome.storage.local.set({ editedConfig: newConfig }, () => {
      if (chrome.runtime.lastError) {
        console.error('❌ Storage error:', chrome.runtime.lastError);
        reject(new Error('Gagal menyimpan ke storage: ' + chrome.runtime.lastError.message));
        return;
      }
      console.log('✅ Config saved to storage');
      resolve();
    });
  });

  // 2. Download config.json sebagai backup — best effort, TIDAK menunggu/menggagalkan
  //    proses save di atas. Pakai data: URL (base64) karena blob: URL yang dibuat
  //    di dalam service worker MV3 kadang gak bisa diakses oleh chrome.downloads
  //    sehingga callback-nya gak pernah kepanggil (itu penyebab spinner nge-hang).
  try {
    const configString = JSON.stringify(newConfig, null, 2);
    const base64 = utf8ToBase64(configString);
    const dataUrl = 'data:application/json;base64,' + base64;

    chrome.downloads.download({
      url: dataUrl,
      filename: 'config.json',
      saveAs: false,
      conflictAction: 'overwrite'
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        // Cuma log — jangan ganggu status "berhasil simpan" yang sudah resolve duluan
        console.warn('⚠️ Backup download gagal (config tetap tersimpan di storage):', chrome.runtime.lastError.message);
      } else {
        console.log('✅ Backup download started, downloadId:', downloadId);
      }
    });
  } catch (downloadError) {
    console.warn('⚠️ Backup download error (config tetap tersimpan di storage):', downloadError);
  }

  return true;
}

// Function extractWAData dengan input manual
function extractWADataWithManual(config, manualData, selectedSuffix) {
  // NOMOR / USERNAME - diambil dari attribute aria-label pada compose box
  // Formatnya: aria-label="Ketik pesan ke +62 812-9000-8785" (nomor)
  //         atau aria-label="Ketik pesan ke @abdjalily60" (username, fitur baru WA)
  const xpath1 = "//div[@data-testid='conversation-compose-box-input']";
  const xpath1Fallback = "//div[@aria-owns='emoji-suggestion']";
  // NAMA — dibatasi pencariannya cuma di dalam conversation-panel-wrapper,
  // biar gak kepancing nama dari sidebar/daftar kontak lain di halaman
  // (ini penyebab munculnya nama asing kayak "Caesarr" yang gak nyambung
  // sama chat yang lagi dibuka).
  const xpath2 = "//div[@data-testid='conversation-panel-wrapper']//span[starts-with(text(), '~')]";
  // PESAN
  const xpathText4 = "//div[@class='copyable-text']/div/span[@data-testid='selectable-text']";
  // Ambil TANGGAL (dari atribut data-pre-plain-text di elemen pertama)
  const xpathDate = "(//div[@class='copyable-text'])[1]";

  function getText(xpath) {
    try {
      const element = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      ).singleNodeValue;
      return element ? element.textContent.trim() : "";
    } catch (error) {
      console.log('XPath error:', error);
      return "";
    }
  }

  // Ambil sebuah attribute (bukan textContent) dari elemen hasil XPath.
  // Dipakai buat baca aria-label compose box, karena textContent div itu
  // isinya pesan yang lagi diketik, bukan target chat-nya.
  function getAttribute(xpath, attrName) {
    try {
      const element = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      ).singleNodeValue;
      return element ? (element.getAttribute(attrName) || "") : "";
    } catch (error) {
      console.log('XPath attr error:', error);
      return "";
    }
  }

  // Parse target (nomor atau username) dari aria-label compose box.
  // Contoh input: "Ketik pesan ke +62 812-1080-9763" -> "+62 812-1080-9763"
  //               "Ketik pesan ke @abdjalily60"       -> "@abdjalily60"
  function extractTargetFromAriaLabel(label) {
    if (!label) return "";
    // Pola Indonesia: "... ke <target>"
    let match = label.match(/ke\s+(.+)$/i);
    if (match) return match[1].trim();
    // Pola Inggris jaga-jaga (kalau WA Web disetel bahasa Inggris): "... to <target>"
    match = label.match(/to\s+(.+)$/i);
    if (match) return match[1].trim();
    // Fallback: pakai apa adanya kalau pola gak ketemu
    return label.trim();
  }

  function getAllTexts(xpath) {
    try {
      const snapshot = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
        null
      );
      const texts = [];
      for (let i = 0; i < snapshot.snapshotLength; i++) {
        const node = snapshot.snapshotItem(i);
        if (node && node.textContent.trim()) {
          texts.push(node.textContent.trim());
        }
      }
      return texts;
    } catch (error) {
      console.log('XPath error:', error);
      return [];
    }
  }

  // Function untuk ambil nomor dari atribut data-id atau data-pre-plain-text (fallback)
  function getNumberFromDataId() {
    try {
      // 1. Coba dari atribut @data-id pesan masuk di dalam conversation panel
      const dataIdNode = document.evaluate(
        "(//div[@data-testid='conversation-panel-wrapper']//*[@data-id and contains(@data-id, '@c.us')])[1]",
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      ).singleNodeValue;

      if (dataIdNode) {
        const dataId = dataIdNode.getAttribute('data-id') || '';
        const match = dataId.match(/(?:true|false)_(\d+)@c\.us_/);
        if (match && match[1]) {
          return match[1];
        }
      }

      // 2. Fallback kedua: parse nomor dari atribut data-pre-plain-text (mis. "[14.30, 12/05/2026] +62 812-3456-7890: ")
      const prePlainNode = document.evaluate(
        "(//div[@data-testid='conversation-panel-wrapper']//*[contains(@data-pre-plain-text, '] +') and contains(@data-pre-plain-text, ': ')])[1]",
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      ).singleNodeValue;

      if (prePlainNode) {
        const prePlain = prePlainNode.getAttribute('data-pre-plain-text') || '';
        const match = prePlain.match(/\]\s*(\+[\d\s-]+):\s*$/);
        if (match && match[1]) {
          return match[1].trim();
        }
      }
    } catch (error) {
      console.warn('Data-id extraction error:', error);
    }
    return "";
  }

  function isPhoneOrUsername(val) {
    if (!val) return false;
    const trimmed = val.trim();
    // Username WA (@username) atau nomor telepon (min 7 digit, boleh +, spasi, -, ())
    if (/^@\S+$/.test(trimmed)) return true;
    const digitsOnly = trimmed.replace(/\D/g, '');
    return /^[\+\d][\d\s\-()]+$/.test(trimmed) && digitsOnly.length >= 7;
  }

  const composeAriaLabel = getAttribute(xpath1, 'aria-label') || getAttribute(xpath1Fallback, 'aria-label');
  const text1Raw = extractTargetFromAriaLabel(composeAriaLabel);
  const text2Raw = getText(xpath2);

  // Jika kontak sudah di-save, aria-label compose box berisi NAMA kontak (bukan nomor).
  // Cek apakah text1Raw benar-benar nomor/@username; kalau bukan, ambil nomor dari data-id / data-pre-plain-text.
  let text1Clean = text1Raw;
  let usedDataIdFallback = false;
  let savedContactName = "";

  if (!text1Clean || !isPhoneOrUsername(text1Clean)) {
    if (text1Raw && !isPhoneOrUsername(text1Raw)) {
      savedContactName = text1Raw;
    }
    const fallbackNumber = getNumberFromDataId();
    if (fallbackNumber) {
      text1Clean = fallbackNumber;
      usedDataIdFallback = true;
    } else if (savedContactName) {
      // Tidak ketemu nomor di data-id/data-pre-plain-text; kosongkan nomor biar gak ketukar sama nama
      text1Clean = "";
    }
  }

  const text2Clean = text2Raw ? text2Raw.replace(/~/g, "") : savedContactName;
  const allText4 = getAllTexts(xpathText4);
  let text4Joined = allText4
    .map((text) => text.replace(/\n/g, " - "))
    .join(" - ");

  // --- Ambil tanggal dari atribut data-pre-plain-text (dukung format ID 14.30 & EN 14:30 / 2:30 PM) ---
  const dateNode = document.evaluate(
    xpathDate,
    document,
    null,
    XPathResult.FIRST_ORDERED_NODE_TYPE,
    null
  ).singleNodeValue;
  let chatDate = "";
  if (dateNode) {
    const attr = dateNode.getAttribute("data-pre-plain-text") || "";
    const match = attr.match(/\[(?:\d{1,2}[.:]\d{2}(?:\s*[AP]M)?),\s*(\d{1,2}\/\d{1,2}\/\d{2,4})\]/i);
    if (match) {
      chatDate = match[1];
    }
  }

  // Gunakan data dari input manual
  let selectedSOAValue = manualData?.soa || "SOA Manual";
  const kotaValue = manualData?.kota || "";
  const provinsiValue = manualData?.provinsi || "";
  const tsValue = manualData?.ts || "";

  // Tambahkan akhiran pesan yang dipilih user
  if (selectedSuffix && config && config.messageSuffixes) {
    const foundSuffix = config.messageSuffixes.find(suffix => suffix.id === selectedSuffix);
    if (foundSuffix) {
      text4Joined += foundSuffix.text;
    }
  }

  // Validasi - minimal harus ada nomor atau nama
  const hasValidData = Boolean(text1Clean || text2Clean);

  // Return sebagai object dengan semua data termasuk manual input
  const result = {
    success: hasValidData,
    tanggal: chatDate,
    soa: selectedSOAValue,
    nama: text2Clean,
    nomor: text1Clean,
    kota: kotaValue,
    provinsi: provinsiValue,
    ts: tsValue,
    pesan: text4Joined,
    selectedConfig: {
      suffixId: selectedSuffix
    },
    rawData: {
      text1Raw: text1Raw,
      text2Raw: text2Raw,
      allText4: allText4,
      usedFallback: !text1Raw && !!text1Clean
    },
    xpathResults: {
      foundNomor: !!text1Clean,
      foundNama: !!text2Clean,
      foundPesan: allText4.length > 0,
      foundTanggal: !!chatDate,
      usedDataIdFallback: usedDataIdFallback
    },
    timestamp: new Date().toLocaleString('id-ID')
  };

  if (!hasValidData) {
    result.error = "Tidak ada data nomor atau nama yang ditemukan di WhatsApp";
  }

  return result;
}

// Auto-inject content-wa.js dinonaktifkan karena fitur auto-collect belum
// memiliki konsumen data dan sebelumnya menyebabkan multi-injection memory leak.

// Handle installation
chrome.runtime.onInstalled.addListener((details) => {
  console.log('🔧 Extension installed/updated:', details.reason);
  
  // Clear existing config storage pada install baru
  if (details.reason === 'install') {
    chrome.storage.local.remove(['editedConfig', 'waCollectedData'], () => {
      console.log('✅ Clean storage on fresh install');
    });
  }
});

// Handle extension startup
chrome.runtime.onStartup.addListener(() => {
  console.log('🔧 Extension started');
});