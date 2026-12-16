// sidepanel.js - Fixed dengan input manual dan config loading yang benar
class WADataWithManualInput {
    constructor() {
        this.collectedData = [];
        this.config = {
            messageSuffixes: [],
            soaList: [],
            tsList: []
        };
        this.selectedSuffix = null;
        this.selectedSoa = null;
        this.selectedTs = null;
        this.currentEditType = 'messageSuffixes';
        this.isEditorDirty = false;
        this.MAX_COLLECTED_DATA = 1000;
        this.init();
    }

    async init() {
        console.log('🔄 WA Data with Manual Input initializing...');
        this.setupEventListeners();
        this.setupMessageListener();
        await this.loadConfig();
        await this.loadData();
        console.log('✅ WA Data with Manual Input ready');
    }

    setupEventListeners() {
        // Event listeners utama
        document.getElementById('extract-btn').addEventListener('click', () => this.extractData());
        document.getElementById('edit-config-btn').addEventListener('click', () => this.openEditor());
        document.getElementById('reload-config-btn').addEventListener('click', () => this.reloadConfig());
        const resetBtn = document.getElementById('reset-storage-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', async () => {
                if (confirm('Reset semua edit konfigurasi? Data akan kembali ke default.')) {
                    await chrome.runtime.sendMessage({ action: 'clearStorage' });
                    await this.loadConfig();
                    this.showAlert('✅ Storage direset, config default dimuat ulang', 'success');
                }
            });
        }
        
        // Event listener untuk select SOA
        document.getElementById('soa-select').addEventListener('change', (e) => {
            this.selectedSoa = e.target.value || null;
            this.updateExtractButton();
        });

        // Event listeners untuk input manual (kota & provinsi tetap input teks, format tidak diubah)
        document.getElementById('kota-input').addEventListener('input', () => this.updateExtractButton());
        document.getElementById('provinsi-input').addEventListener('input', () => this.updateExtractButton());
        
        // Event listener untuk select akhiran
        document.getElementById('suffix-select').addEventListener('change', (e) => {
            this.selectedSuffix = e.target.value ? parseInt(e.target.value) : null;
            this.updateExtractButton();
        });

        // Event listener untuk select TS
        document.getElementById('ts-select').addEventListener('change', (e) => {
            this.selectedTs = e.target.value || null;
            this.updateExtractButton();
        });

        // Event listener untuk ganti jenis data yang diedit di config editor
        const configTypeSelect = document.getElementById('config-type-select');
        if (configTypeSelect) {
            configTypeSelect.addEventListener('change', (e) => {
                if (this.isEditorDirty && !confirm('Ada perubahan yang belum disimpan. Yakin pindah kategori?')) {
                    e.target.value = this.currentEditType;
                    return;
                }
                this.currentEditType = e.target.value;
                this.isEditorDirty = false;
                this.updateEditorLabels();
                this.renderCrudTable();
            });
        }

        // Setup tombol salin semua data dan clear data
        this.setupActionButtons();

        // Setup event listeners untuk tombol config editor
        this.setupConfigEditorButtons();
    }

    setupActionButtons() {
        // Tombol Copy All
        const copyAllBtn = document.getElementById('copy-all-btn');
        if (copyAllBtn) {
            copyAllBtn.addEventListener('click', () => this.copyAllData());
        }
        
        // Tombol Clear Data
        const clearDataBtn = document.getElementById('clear-data-btn');
        if (clearDataBtn) {
            clearDataBtn.addEventListener('click', () => this.clearAllData());
        }
    }

    setupConfigEditorButtons() {
        document.addEventListener('click', (e) => {
            if (e.target.closest('.btn-save-config')) {
                e.preventDefault();
                this.saveConfigToFile();
            }
            else if (e.target.closest('.btn-cancel-editor')) {
                e.preventDefault();
                this.closeEditor();
            }
            else if (e.target.closest('#crud-add-btn')) {
                e.preventDefault();
                this.crudAddRow();
            }
        });
    }

    // ===== CRUD Table Editor (Barantum-style) =====

    getCrudColumns(type) {
        if (type === 'messageSuffixes') return [
            { key: 'name',  label: 'Nama (Singkat)', cls: 'crudNamaInput',  placeholder: 'mis. PB' },
            { key: 'text',  label: 'Teks Akhiran',   cls: 'crudTextInput',  placeholder: 'mis. - Minta Katalog PB' }
        ];
        if (type === 'soaList') return [
            { key: 'name',  label: 'Label SOA',  cls: 'crudNamaInput',  placeholder: 'mis. SOA Robot' },
            { key: 'value', label: 'Value',       cls: 'crudValueInput', placeholder: 'mis. SOA Robot' }
        ];
        if (type === 'tsList') return [
            { key: 'name',  label: 'Label TS', cls: 'crudNamaInput',  placeholder: 'mis. TS 1' },
            { key: 'value', label: 'Value',     cls: 'crudValueInput', placeholder: 'mis. TS 1' }
        ];
        return [];
    }

    renderCrudTable() {
        const type  = this.currentEditType;
        const cols  = this.getCrudColumns(type);
        const data  = this.config[type] || [];

        // Header
        const thead = document.getElementById('crud-thead');
        const headerCells = cols.map(c => `<th>${c.label}</th>`).join('');
        thead.innerHTML = `<tr>${headerCells}<th style="width:36px;"></th></tr>`;

        // Body — DOM per baris, persis Barantum
        const tbody = document.getElementById('crud-tbody');
        tbody.innerHTML = '';
        data.forEach(item => this._appendCrudRow(tbody, cols, item));

        this.crudCheckEmpty();
    }

    _appendCrudRow(tbody, cols, item) {
        const tr = document.createElement('tr');

        cols.forEach(c => {
            const td  = document.createElement('td');
            const inp = document.createElement('input');
            inp.type        = 'text';
            inp.className   = c.cls;
            inp.placeholder = c.placeholder;
            // soaList/tsList lama mungkin pakai 'text' instead of 'value'
            inp.value = item[c.key] !== undefined ? item[c.key]
                      : (c.key === 'value' && item['text'] !== undefined) ? item['text']
                      : '';
            inp.addEventListener('input', () => { this.isEditorDirty = true; });
            td.appendChild(inp);
            tr.appendChild(td);
        });

        const tdDel = document.createElement('td');
        const delBtn = document.createElement('button');
        delBtn.type      = 'button';
        delBtn.className = 'crud-delete-btn';
        delBtn.title     = 'Hapus baris';
        delBtn.setAttribute('aria-label', 'Hapus baris');
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => {
            tr.remove();
            this.isEditorDirty = true;
            this.crudCheckEmpty();
        });
        tdDel.appendChild(delBtn);
        tr.appendChild(tdDel);
        tbody.appendChild(tr);
        return tr;
    }

    crudAddRow() {
        const cols  = this.getCrudColumns(this.currentEditType);
        const tbody = document.getElementById('crud-tbody');
        const emptyItem = {};
        cols.forEach(c => emptyItem[c.key] = '');
        const tr = this._appendCrudRow(tbody, cols, emptyItem);
        this.isEditorDirty = true;
        // Focus first input
        const first = tr.querySelector('input');
        if (first) first.focus();
        this.crudCheckEmpty();
    }

    crudCheckEmpty() {
        const tbody = document.getElementById('crud-tbody');
        const empty = document.getElementById('crud-empty');
        if (!tbody || !empty) return;
        empty.style.display = tbody.querySelectorAll('tr').length > 0 ? 'none' : 'block';
    }

    crudReadRows() {
        const cols = this.getCrudColumns(this.currentEditType);
        const rows = Array.from(document.querySelectorAll('#crud-tbody tr'));
        const result = [];
        rows.forEach((tr, i) => {
            const item = { id: i + 1 };
            cols.forEach(c => {
                const inp = tr.querySelector('.' + c.cls);
                item[c.key] = inp ? inp.value.trim() : '';
            });
            // Skip baris yang semua kolomnya kosong
            if (cols.some(c => item[c.key].length > 0)) {
                result.push(item);
            }
        });
        return result;
    }

    copyAllData() {
        if (this.collectedData.length === 0) {
            this.showAlert('❌ Tidak ada data untuk disalin', 'error');
            return;
        }

        try {
            const headers = ['No', 'Tanggal', 'SOA', 'Nama', 'Email', 'Nomor', 'Kota', 'Provinsi', 'Pesan', 'TS'];
            let tsvData = headers.join('\t') + '\n';
            
            this.collectedData.forEach((item, index) => {
                const row = [
                    index + 1,
                    item.tanggal || '-',
                    item.soa || '-',
                    item.nama || '-',
                    item.email || '-',
                    item.nomor || '-',
                    item.kota || '-',
                    item.provinsi || '-',
                    item.pesan || '-',
                    item.ts || '-'
                ].map(field => this.escapeTSV(field)).join('\t');
                
                tsvData += row + '\n';
            });

            navigator.clipboard.writeText(tsvData).then(() => {
                this.showAlert(`✅ ${this.collectedData.length} data berhasil disalin ke clipboard!`, 'success');
            }).catch(err => {
                console.error('❌ Gagal menyalin data:', err);
                this.showAlert('❌ Gagal menyalin data: ' + err.message, 'error');
            });

        } catch (error) {
            console.error('❌ Copy all error:', error);
            this.showAlert('❌ Error: ' + error.message, 'error');
        }
    }

    clearAllData() {
        if (this.collectedData.length === 0) {
            this.showAlert('❌ Tidak ada data untuk dihapus', 'error');
            return;
        }

        if (confirm(`Apakah Anda yakin ingin menghapus semua data (${this.collectedData.length} data)?`)) {
            this.collectedData = [];
            this.saveData();
            this.displayCollection();
            this.showAlert(`✅ Semua data berhasil dihapus`, 'success');
        }
    }

    escapeTSV(text) {
        if (!text) return '';
        return String(text)
            .replace(/\t/g, ' ')
            .replace(/\n/g, ' ')
            .replace(/\r/g, ' ')
            .replace(/"/g, '""');
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.action === "waDataResult") {
                this.handleResult(request.data);
                sendResponse({ status: "processed" });
                return true;
            }
            return false;
        });
    }

    updateExtractButton() {
        const extractBtn = document.getElementById('extract-btn');
        const soaSelect = document.getElementById('soa-select');
        const soaValue = soaSelect ? soaSelect.value : '';
        const isReady = soaValue && this.selectedSuffix;
        extractBtn.disabled = !isReady;
        
        if (isReady) {
            extractBtn.title = "Klik untuk mengambil data WA";
        } else {
            extractBtn.title = "Pilih SOA dan akhiran pesan terlebih dahulu";
        }
    }

    async extractData() {
        const soaSelect = document.getElementById('soa-select');
        const tsSelect = document.getElementById('ts-select');
        const soaValue = soaSelect.value;
        const tsValue = tsSelect.value;
        const kotaInput = document.getElementById('kota-input').value.trim();
        const provinsiInput = document.getElementById('provinsi-input').value.trim();

        if (!soaValue || !this.selectedSuffix) {
            this.showAlert('❌ Pilih SOA dan akhiran pesan terlebih dahulu!', 'error');
            return;
        }

        const resultContainer = document.getElementById('result-container');
        
        resultContainer.innerHTML = `
            <div class="result-waiting">
                <div class="result-title waiting">⏳ Mengambil Data WA...</div>
                <p>Sedang mengambil data dari WhatsApp Web...</p>
                <p>SOA: ${this.escapeHtml(soaValue)} | Akhiran: ${this.escapeHtml(this.getSuffixName(this.selectedSuffix))}</p>
                ${tsValue ? `<p>TS: ${this.escapeHtml(tsValue)}</p>` : ''}
                ${kotaInput ? `<p>Kota: ${this.escapeHtml(kotaInput)}</p>` : ''}
                ${provinsiInput ? `<p>Provinsi: ${this.escapeHtml(provinsiInput)}</p>` : ''}
            </div>
        `;

        try {
            await chrome.runtime.sendMessage({ 
                action: "extractWAData",
                manualData: {
                    soa: soaValue,
                    kota: kotaInput,
                    provinsi: provinsiInput,
                    ts: tsValue
                },
                selectedSuffix: this.selectedSuffix
            });
        } catch (error) {
            console.error('❌ Extract error:', error);
            this.showResult({ 
                success: false, 
                error: 'Gagal mengirim request: ' + error.message 
            });
        }
    }

    handleResult(data) {
        this.showResult(data);
        
        if (data.success && (data.nomor || data.nama)) {
            this.addToCollection(data);
        }
    }

    showResult(data) {
        const resultContainer = document.getElementById('result-container');
        
        if (!data) {
            resultContainer.innerHTML = `
                <div class="result-error">
                    <div class="result-title error">❌ Error</div>
                    <p>Tidak ada data yang diterima</p>
                </div>
            `;
            return;
        }

        if (data.error || !data.success) {
            resultContainer.innerHTML = `
                <div class="result-error">
                    <div class="result-title error">❌ Gagal</div>
                    <div class="data-item">
                        <div class="data-label">Error:</div>
                        <div class="data-value">${this.escapeHtml(data.error || 'Unknown error')}</div>
                    </div>
                    ${data.timestamp ? `
                    <div class="data-item">
                        <div class="data-label">Waktu:</div>
                        <div class="data-value">${this.escapeHtml(data.timestamp)}</div>
                    </div>
                    ` : ''}
                </div>
            `;
            return;
        }

        const xpathResults = data.xpathResults || {};
        
        resultContainer.innerHTML = `
            <div class="result-success">
                <div class="result-title success">
                    ✅ Data Ditemukan
                    ${xpathResults.usedDataIdFallback ? ' <span style="font-size: 12px; color: #f39c12;">(Fallback)</span>' : ''}
                </div>
                
                <div class="data-grid">
                    <div class="data-item">
                        <div class="data-label">Tanggal:</div>
                        <div class="data-value">${this.escapeHtml(data.tanggal || '-')}</div>
                    </div>
                    <div class="data-item">
                        <div class="data-label">SOA:</div>
                        <div class="data-value">${this.escapeHtml(data.soa || '-')}</div>
                    </div>
                    <div class="data-item">
                        <div class="data-label">Nama:</div>
                        <div class="data-value">${this.escapeHtml(data.nama || '-')}</div>
                    </div>
                    <div class="data-item">
                        <div class="data-label">Nomor:</div>
                        <div class="data-value">
                            ${this.escapeHtml(data.nomor || '-')}
                            ${xpathResults.usedDataIdFallback ? ' <span style="color: #f39c12; font-size: 10px;">(dari data-id)</span>' : ''}
                        </div>
                    </div>
                    <div class="data-item">
                        <div class="data-label">Kota:</div>
                        <div class="data-value">${this.escapeHtml(data.kota || '-')}</div>
                    </div>
                    <div class="data-item">
                        <div class="data-label">Provinsi:</div>
                        <div class="data-value">${this.escapeHtml(data.provinsi || '-')}</div>
                    </div>
                    <div class="data-item">
                        <div class="data-label">TS:</div>
                        <div class="data-value">${this.escapeHtml(data.ts || '-')}</div>
                    </div>
                </div>
                
                <div class="data-item">
                    <div class="data-label">Pesan:</div>
                    <div class="data-value">${this.escapeHtml(data.pesan || 'Tidak ada pesan')}</div>
                </div>
                
                <div class="data-item">
                    <div class="data-label">Konfigurasi:</div>
                    <div class="data-value">
                        Akhiran: ${this.escapeHtml(this.getSuffixName(data.selectedConfig?.suffixId))}
                    </div>
                </div>
                
                <div class="xpath-results">
                    <div class="xpath-item">
                        <div class="xpath-status ${xpathResults.foundNomor ? 'success' : 'error'}">
                            ${xpathResults.foundNomor ? '✅' : '❌'}
                        </div>
                        <div>Nomor</div>
                        ${xpathResults.usedDataIdFallback ? '<div style="font-size: 9px; color: #f39c12;">Fallback</div>' : ''}
                    </div>
                    <div class="xpath-item">
                        <div class="xpath-status ${xpathResults.foundNama ? 'success' : 'error'}">
                            ${xpathResults.foundNama ? '✅' : '❌'}
                        </div>
                        <div>Nama</div>
                    </div>
                    <div class="xpath-item">
                        <div class="xpath-status ${xpathResults.foundPesan ? 'success' : 'error'}">
                            ${xpathResults.foundPesan ? '✅' : '❌'}
                        </div>
                        <div>Pesan</div>
                    </div>
                    <div class="xpath-item">
                        <div class="xpath-status ${xpathResults.foundTanggal ? 'success' : 'error'}">
                            ${xpathResults.foundTanggal ? '✅' : '❌'}
                        </div>
                        <div>Tanggal</div>
                    </div>
                </div>
                
                <button type="button" class="copy-btn" id="copy-single-btn">
                    📋 Salin Data (Semua Kolom)
                </button>
            </div>
        `;

        const copySingleBtn = document.getElementById('copy-single-btn');
        if (copySingleBtn) {
            copySingleBtn.addEventListener('click', () => {
                const rowText = [
                    data.tanggal || '',
                    data.soa || '',
                    data.nama || '',
                    '-',
                    data.nomor || '',
                    data.kota || '',
                    data.provinsi || '',
                    data.pesan || '',
                    data.ts || ''
                ].map(field => this.escapeTSV(field)).join('\t');

                navigator.clipboard.writeText(rowText).then(() => {
                    this.showAlert('✅ Data baris berhasil disalin ke clipboard!', 'success');
                }).catch(err => {
                    this.showAlert('❌ Gagal menyalin data: ' + err.message, 'error');
                });
            });
        }
    }

    addToCollection(data) {
        const isDuplicate = this.collectedData.some(item => 
            item.nomor === data.nomor && 
            item.pesan === data.pesan
        );

        if (!isDuplicate) {
            this.collectedData.unshift({
                id: Date.now(),
                tanggal: data.tanggal,
                soa: data.soa,
                nama: data.nama,
                email: '', // Kolom email kosong
                nomor: data.nomor,
                kota: data.kota || '',
                provinsi: data.provinsi || '',
                ts: data.ts || '',
                pesan: data.pesan,
                config: {
                    suffixId: data.selectedConfig?.suffixId
                },
                collectedAt: data.timestamp
            });

            // Batas aman agar chrome.storage.local (kuota 10MB) tidak penuh diam-diam
            if (this.collectedData.length > this.MAX_COLLECTED_DATA) {
                this.collectedData = this.collectedData.slice(0, this.MAX_COLLECTED_DATA);
                this.showAlert(`⚠️ Batas ${this.MAX_COLLECTED_DATA} data tercapai, data terlama dipangkas otomatis. Salin & hapus data lama secara berkala.`, 'warning');
            }

            this.saveData();
            this.displayCollection();
        }
    }

    displayCollection() {
        const tableBody = document.getElementById('table-body');
        const emptyTable = document.getElementById('empty-table');
        const copyAllBtn = document.getElementById('copy-all-btn');
        const clearDataBtn = document.getElementById('clear-data-btn');

        if (this.collectedData.length === 0) {
            tableBody.innerHTML = '';
            emptyTable.style.display = 'block';
            if (copyAllBtn) copyAllBtn.style.display = 'none';
            if (clearDataBtn) clearDataBtn.style.display = 'none';
            return;
        }

        emptyTable.style.display = 'none';
        if (copyAllBtn) {
            copyAllBtn.style.display = 'inline-block';
            copyAllBtn.textContent = `📋 Salin Semua Data (${this.collectedData.length})`;
        }
        if (clearDataBtn) {
            clearDataBtn.style.display = 'inline-block';
            clearDataBtn.textContent = `🗑️ Hapus Semua Data (${this.collectedData.length})`;
        }
        
        const fragment = document.createDocumentFragment();
        this.collectedData.forEach((item, index) => {
            const tr = document.createElement('tr');
            const cells = [
                String(index + 1),
                item.tanggal || '-',
                item.soa || '-',
                item.nama || '-',
                item.email || '-',
                item.nomor || '-',
                item.kota || '-',
                item.provinsi || '-',
                this.truncateText(item.pesan, 30),
                item.ts || '-'
            ];
            cells.forEach((val, colIdx) => {
                const td = document.createElement('td');
                td.textContent = val;
                if (colIdx === 8 && item.pesan) {
                    td.title = item.pesan;
                }
                tr.appendChild(td);
            });
            fragment.appendChild(tr);
        });

        tableBody.innerHTML = '';
        tableBody.appendChild(fragment);
    }

    // Config Management (hanya untuk akhiran pesan)
    // Kirim getConfig ke background, retry beberapa kali kalau responsnya
    // kosong. Ini buat jaga-jaga race condition sesaat pas side panel baru
    // dibuka dan service worker-nya masih "bangun" — biasanya percobaan
    // kedua/ketiga udah berhasil tanpa perlu jatuh ke config default.
    async requestConfigWithRetry(maxAttempts = 5, delayMs = 400) {
        let lastError = null;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                const response = await chrome.runtime.sendMessage({ action: "getConfig" });
                if (response && response.config) {
                    return response.config;
                }
                lastError = new Error(response?.error || 'Tidak ada config yang diterima dari background');
            } catch (error) {
                lastError = error;
            }
            console.warn(`⚠️ getConfig percobaan ${attempt}/${maxAttempts} gagal:`, lastError.message);
            if (attempt < maxAttempts) {
                await new Promise(resolve => setTimeout(resolve, delayMs * attempt));
            }
        }
        throw lastError;
    }

    async loadConfig() {
        try {
            console.log('🔄 Loading config from background...');

            const config = await this.requestConfigWithRetry();

            this.config = {
                messageSuffixes: config.messageSuffixes || [],
                soaList: config.soaList || [],
                tsList: config.tsList || []
            };
            this.renderSuffixSelect();
            this.renderSoaSelect();
            this.renderTsSelect();
            console.log('✅ Config loaded successfully:', this.config);
            this.showAlert('✅ Config berhasil dimuat', 'success');
        } catch (error) {
            console.error('❌ Load config error, background tidak merespons:', error);

            // Semua percobaan getConfig ke background gagal (mis. service worker
            // baru "bangun" lagi abis tab di-switch dan panel-nya reload).
            // JANGAN pakai config hardcode basi di sini — itu sumber bug lama
            // (soaList kosong, messageSuffixes beda dari config.json) yang bikin
            // dropdown SOA kosong dan kelihatan kayak "config gak kemuat".
            // Sebagai gantinya, coba baca config.json langsung dari package
            // extension ini (sama seperti yang dilakukan background.js),
            // jadi urutannya tetap: storage (via background) -> config.json.
            try {
                console.log('🔄 Fallback: baca chrome.storage.local, lalu config.json langsung...');

                // 1. config.json yang dibundle di extension (base config)
                const configUrl = chrome.runtime.getURL('config.json');
                const response = await fetch(configUrl);
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const fileConfig = await response.json();

                // 2. Hasil edit user di chrome.storage.local — override per-key kalau ada
                const storageResult = await chrome.storage.local.get(['editedConfig']);
                const storageConfig = storageResult.editedConfig || {};

                const pick = (key) =>
                    (Array.isArray(storageConfig[key]) && storageConfig[key].length > 0)
                        ? storageConfig[key]
                        : (Array.isArray(fileConfig[key]) ? fileConfig[key] : []);

                this.config = {
                    messageSuffixes: pick('messageSuffixes'),
                    soaList: pick('soaList'),
                    tsList: pick('tsList')
                };

                this.renderSuffixSelect();
                this.renderSoaSelect();
                this.renderTsSelect();
                console.log('✅ Config dimuat langsung (storage/config.json, tanpa lewat background):', this.config);
                this.showAlert('⚠️ Background tidak merespons, config dimuat langsung dari storage/config.json.', 'warning');
            } catch (fileError) {
                console.error('❌ Gagal juga baca config.json langsung:', fileError);
                this.config = { messageSuffixes: [], soaList: [], tsList: [] };
                this.renderSuffixSelect();
                this.renderSoaSelect();
                this.renderTsSelect();
                this.showAlert('❌ Gagal memuat config sama sekali. Klik "Reload Config" untuk coba lagi.', 'error');
            }
        }
    }

    async reloadConfig() {
        await this.loadConfig();
    }

    renderSuffixSelect() {
        const suffixSelect = document.getElementById('suffix-select');

        if (!suffixSelect) {
            console.error('❌ Suffix select element not found');
            return;
        }

        suffixSelect.innerHTML = '<option value="">-- Pilih Akhiran --</option>';
        
        if (this.config.messageSuffixes && Array.isArray(this.config.messageSuffixes)) {
            this.config.messageSuffixes.forEach(suffix => {
                const option = document.createElement('option');
                option.value = suffix.id;
                option.textContent = `${suffix.name} (${suffix.text})`;
                suffixSelect.appendChild(option);
            });
            
            console.log(`✅ Loaded ${this.config.messageSuffixes.length} message suffixes`);
        } else {
            console.warn('⚠️ No message suffixes found in config');
        }

        this.selectedSuffix = null;
        this.updateExtractButton();
    }

    getSuffixName(suffixId) {
        if (!this.config.messageSuffixes) return 'Unknown';
        const suffix = this.config.messageSuffixes.find(s => s.id === suffixId);
        return suffix ? suffix.name : 'Unknown';
    }

    renderSoaSelect() {
        const soaSelect = document.getElementById('soa-select');

        if (!soaSelect) {
            console.error('❌ SOA select element not found');
            return;
        }

        soaSelect.innerHTML = '<option value="">-- Pilih SOA --</option>';

        if (this.config.soaList && Array.isArray(this.config.soaList)) {
            this.config.soaList.forEach(soa => {
                const option = document.createElement('option');
                option.value = soa.value || soa.text || '';
                option.textContent = soa.name;
                soaSelect.appendChild(option);
            });

            console.log(`✅ Loaded ${this.config.soaList.length} SOA options`);
        } else {
            console.warn('⚠️ No SOA list found in config');
        }

        this.selectedSoa = null;
        this.updateExtractButton();
    }

    renderTsSelect() {
        const tsSelect = document.getElementById('ts-select');

        if (!tsSelect) {
            console.error('❌ TS select element not found');
            return;
        }

        tsSelect.innerHTML = '<option value="">-- Pilih TS --</option>';

        if (this.config.tsList && Array.isArray(this.config.tsList)) {
            this.config.tsList.forEach(ts => {
                const option = document.createElement('option');
                option.value = ts.value || ts.text || '';
                option.textContent = ts.name;
                tsSelect.appendChild(option);
            });

            console.log(`✅ Loaded ${this.config.tsList.length} TS options`);
        } else {
            console.warn('⚠️ No TS list found in config');
        }

        this.selectedTs = null;
        this.updateExtractButton();
    }

    // Config Editor Functions (bisa untuk Akhiran Pesan, SOA, dan TS)
    // Deskripsi tiap jenis konfigurasi yang bisa diedit
    getConfigTypeMeta(type) {
        const meta = {
            messageSuffixes: {
                label: 'Akhiran Pesan',
                requiredFields: ['id', 'name', 'text'],
                instruction: '• "messageSuffixes": array of {id, name, text}<br>• Pastikan format JSON benar sebelum save'
            },
            soaList: {
                label: 'SOA',
                requiredFields: ['id', 'name', 'value'],
                instruction: '• "soaList": array of {id, name, value}<br>• "value" adalah teks yang akan dipakai sebagai data SOA<br>• Pastikan format JSON benar sebelum save'
            },
            tsList: {
                label: 'TS',
                requiredFields: ['id', 'name', 'value'],
                instruction: '• "tsList": array of {id, name, value}<br>• "value" adalah teks yang akan dipakai sebagai data TS<br>• Pastikan format JSON benar sebelum save'
            }
        };
        return meta[type] || meta.messageSuffixes;
    }

    updateEditorLabels() {
        const meta = this.getConfigTypeMeta(this.currentEditType);
        const title = document.getElementById('editor-title');
        const instruction = document.getElementById('editor-instruction');
        if (title) title.textContent = `📝 Edit ${meta.label}`;
        if (instruction) {
            instruction.innerHTML = `<strong>Format JSON yang valid:</strong><br>${meta.instruction}`;
        }
    }

    openEditor() {
        const panel = document.getElementById('config-editor');
        const typeSelect = document.getElementById('config-type-select');
        if (!panel) return;
        panel.style.display = 'block';
        if (typeSelect) typeSelect.value = this.currentEditType;
        this.isEditorDirty = false;
        this.renderCrudTable();
        // Scroll editor into view
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    closeEditor() {
        const panel = document.getElementById('config-editor');
        if (panel) panel.style.display = 'none';
        this.isEditorDirty = false;
    }

    loadCurrentConfig() {
        this.renderCrudTable();
    }

    validateJSON() {
        // With CRUD table, data is always structured — just check no blank name fields
        const rows = this.crudReadRows();
        if (rows.length === 0) {
            this.showAlert('⚠️ Tidak ada data. Tambah minimal satu baris.', 'warning');
            return false;
        }
        const cols = this.getCrudColumns(this.currentEditType);
        for (let i = 0; i < rows.length; i++) {
            const firstCol = cols[0];
            if (!rows[i][firstCol.key]) {
                this.showAlert(`❌ Baris ${i + 1}: kolom "${firstCol.label}" tidak boleh kosong.`, 'error');
                return false;
            }
        }
        return true;
    }

    async saveConfigToFile() {
        if (!this.validateJSON()) return;

        const type = this.currentEditType;
        const meta = this.getConfigTypeMeta(type);
        const updatedList = this.crudReadRows();

        try {
            this.showAlert(`⏳ Menyimpan ${meta.label}...`, 'warning');

            const response = await chrome.runtime.sendMessage({
                action: 'saveConfig',
                configType: type,
                data: updatedList
            });

            if (response && response.success) {
                this.config[type] = updatedList;
                if (type === 'messageSuffixes') this.renderSuffixSelect();
                if (type === 'soaList') this.renderSoaSelect();
                if (type === 'tsList') this.renderTsSelect();
                this.closeEditor();
                this.showAlert(`✅ ${meta.label} berhasil disimpan!`, 'success');
            } else {
                throw new Error(response?.error || 'Gagal menyimpan');
            }
        } catch (error) {
            this.showAlert(`❌ Error: ${error.message}`, 'error');
        }
    }

    // Helper function untuk show alert
    showAlert(message, type = 'info') {
        const existingAlerts = document.querySelectorAll('.custom-alert');
        existingAlerts.forEach(alert => alert.remove());
        
        const alertDiv = document.createElement('div');
        alertDiv.className = 'custom-alert';
        alertDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            left: 20px;
            padding: 12px;
            border-radius: 6px;
            color: white;
            font-weight: 500;
            text-align: center;
            z-index: 10000;
            font-size: 12px;
            background: ${type === 'success' ? '#27ae60' : type === 'error' ? '#e74c3c' : type === 'warning' ? '#f39c12' : '#3498db'};
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        `;
        alertDiv.textContent = message;
        
        document.body.appendChild(alertDiv);
        
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.parentNode.removeChild(alertDiv);
            }
        }, 5000);
    }

    async saveData() {
        try {
            await chrome.storage.local.set({ waCollectedData: this.collectedData });
        } catch (error) {
            console.error('❌ Save error:', error);
            this.showAlert('❌ Gagal menyimpan data ke storage (kuota mungkin penuh): ' + error.message, 'error');
        }
    }

    async loadData() {
        try {
            const result = await chrome.storage.local.get(['waCollectedData']);
            this.collectedData = result.waCollectedData || [];
            this.displayCollection();
        } catch (error) {
            console.error('❌ Load error:', error);
        }
    }

    escapeHtml(text) {
        if (text === null || text === undefined) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    truncateText(text, maxLength) {
        if (!text) return '-';
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('📄 DOM loaded, initializing WA Data with Manual Input...');
    window.app = new WADataWithManualInput();
});