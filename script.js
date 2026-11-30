// ==========================================
// KONFIGURASI UTAMA (TEMPEL URL WEB APP DI SINI)
// ==========================================
const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzOvUpcwqzZOiNN3QjrQUzgpY0Na65Ykjmds2lDqFrxZ-dwAUavzGf7Cqj3zjlZKlcbog/exec"; // <-- Contoh: "https://script.google.com/macros/s/AKfycbx.../exec"

// Data Cadangan (hanya dipakai jika GAS_WEB_APP_URL masih kosong / mode simulasi)
const FALLBACK_STUDENTS = [
    { nis: "202601", nama: "Aisyah Putri", kelas: "TK A - Bintang" },
    { nis: "202602", nama: "Arka Pratama", kelas: "TK B - Matahari" },
    { nis: "202603", nama: "Bima Sakti", kelas: "TK A - Bulan" },
    { nis: "202604", nama: "Cinta Kirana", kelas: "TK B - Pelangi" },
    { nis: "202605", nama: "Daffa Alfarizi", kelas: "Kelompok Bermain (KB)" }
];

const FALLBACK_ACTIVITIES = [
    "Menyusun Balok Menara",
    "Melukis dengan Jari (Finger Painting)",
    "Mewarnai Gambar Pemandangan",
    "Bermain Peran & Bercerita",
    "Senam Ceria Pagi"
];

const SAMPLE_RECORDS = [
    {
        id: "1",
        kodeKegiatan: "KEG-20261128-1042",
        nis: "202601",
        timestamp: "28/11/2026 08:30:15",
        tanggal: "28 November 2026",
        jam: "08:30",
        bulan: "November",
        tahun: "2026",
        semester: "Semester 1 (Ganjil)",
        namaAnak: "Aisyah Putri",
        kelas: "TK A - Bintang",
        kegiatan: "Menyusun Balok Menara",
        catatan: "Aisyah mampu bekerja sama dengan teman saat menyusun menara balok tinggi dan sabar menunggu giliran.",
        linkFoto: "https://placehold.co/600x400/2563eb/ffffff?text=Kegiatan+Balok+Aisyah"
    }
];

let state = {
    gasUrl: GAS_WEB_APP_URL.trim(),
    students: GAS_WEB_APP_URL.trim() ? [] : FALLBACK_STUDENTS,
    activities: GAS_WEB_APP_URL.trim() ? [] : FALLBACK_ACTIVITIES,
    records: GAS_WEB_APP_URL.trim() ? [] : (JSON.parse(localStorage.getItem('tk_records')) || SAMPLE_RECORDS),
    compressedPhotoBase64: null
};

// ==========================================
// 1. INISIALISASI HALAMAN
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    updateDateTimeInfo();
    setupSearchableStudentDropdown();
    setupActivityDropdown();
    setupPhotoCompression();
    
    if (state.gasUrl) {
        setConnectionStatus('connecting');
        fetchDataFromSheet();
    } else {
        setConnectionStatus('local');
        populateAllDropdowns();
        renderDashboardTable(state.records);
    }
});

function setConnectionStatus(status) {
    const dot = document.getElementById('statusDot');
    const label = document.getElementById('statusLabel');

    if (status === 'active') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]';
        label.textContent = 'Sheet Aktif (3 Tab)';
    } else if (status === 'connecting') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-amber-300 animate-ping';
        label.textContent = 'Menyinkronkan Sheet...';
    } else if (status === 'error') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-rose-400';
        label.textContent = 'Koneksi Gagal';
    } else {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-amber-300';
        label.textContent = 'Mode Simulasi';
    }
}

// ==========================================
// 2. LOGIKA WAKTU & SEMESTER OTOMATIS
// ==========================================
function getTimeMetadata() {
    const now = new Date();
    const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    
    const day = String(now.getDate()).padStart(2, '0');
    const monthIndex = now.getMonth();
    const monthName = months[monthIndex];
    const year = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    const semester = (monthIndex >= 6) ? "Semester 1 (Ganjil)" : "Semester 2 (Genap)";

    return {
        timestamp: `${day}/${String(monthIndex + 1).padStart(2, '0')}/${year} ${hours}:${minutes}:${seconds}`,
        tanggal: `${day} ${monthName} ${year}`,
        jam: `${hours}:${minutes}`,
        bulan: monthName,
        tahun: String(year),
        semester: semester
    };
}

function updateDateTimeInfo() {
    const meta = getTimeMetadata();
    document.getElementById('autoDateBadge').textContent = `${meta.tanggal} • ${meta.semester}`;
}

// ==========================================
// 3. SEARCHABLE DROPDOWN SISWA & AUTO-FILL KELAS
// ==========================================
function setupSearchableStudentDropdown() {
    const input = document.getElementById('childSearchInput');
    const list = document.getElementById('childDropdownList');
    const clearBtn = document.getElementById('clearChildSearch');
    const nisHidden = document.getElementById('selectedChildNis');
    const nisBadge = document.getElementById('selectedNisBadge');
    const classSelect = document.getElementById('classSelect');

    function renderList(filterText = '') {
        list.innerHTML = '';
        const query = filterText.toLowerCase();
        const filtered = state.students.filter(s => 
            s.nama.toLowerCase().includes(query) || s.nis.toLowerCase().includes(query)
        );

        if (filtered.length === 0) {
            list.innerHTML = `<div class="p-3 text-xs text-slate-500 text-center">Siswa tidak ditemukan di tab DataSiswa. Tetap lanjutkan dengan nama "${filterText}".</div>`;
        } else {
            filtered.forEach(student => {
                const item = document.createElement('div');
                item.className = 'px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer border-b border-slate-100 last:border-0 flex items-center justify-between';
                item.innerHTML = `
                    <div>
                        <span class="font-semibold">${student.nama}</span>
                        <span class="ml-2 text-[11px] font-mono text-slate-400">(${student.nis})</span>
                    </div>
                    <span class="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">${student.kelas || '-'}</span>
                `;
                item.onclick = () => {
                    input.value = student.nama;
                    nisHidden.value = student.nis;
                    nisBadge.textContent = `NIS: ${student.nis}`;
                    nisBadge.classList.remove('hidden');
                    
                    // Otomatis isi Kelas dari Sheet DataSiswa
                    if (student.kelas) {
                        ensureOptionExists(classSelect, student.kelas);
                        classSelect.value = student.kelas;
                    }
                    
                    list.classList.add('hidden');
                    clearBtn.classList.remove('hidden');
                };
                list.appendChild(item);
            });
        }
    }

    input.addEventListener('focus', () => {
        renderList(input.value);
        list.classList.remove('hidden');
    });

    input.addEventListener('input', () => {
        nisHidden.value = '';
        nisBadge.classList.add('hidden');
        renderList(input.value);
        list.classList.remove('hidden');
        clearBtn.classList.toggle('hidden', input.value === '');
    });

    clearBtn.addEventListener('click', () => {
        input.value = '';
        nisHidden.value = '';
        nisBadge.classList.add('hidden');
        clearBtn.classList.add('hidden');
        input.focus();
    });

    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !list.contains(e.target)) {
            list.classList.add('hidden');
        }
    });
}

// ==========================================
// 4. DROPDOWN SARAN KEGIATAN DARI SHEET
// ==========================================
function setupActivityDropdown() {
    const input = document.getElementById('activityNameInput');
    const list = document.getElementById('activityDropdownList');

    function renderActivities(filterText = '') {
        list.innerHTML = '';
        const query = filterText.toLowerCase();
        const filtered = state.activities.filter(act => act.toLowerCase().includes(query));

        if (filtered.length === 0) {
            list.classList.add('hidden');
            return;
        }

        filtered.forEach(act => {
            const item = document.createElement('div');
            item.className = 'px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer border-b border-slate-100 last:border-0';
            item.textContent = act;
            item.onclick = () => {
                input.value = act;
                list.classList.add('hidden');
            };
            list.appendChild(item);
        });
        list.classList.remove('hidden');
    }

    input.addEventListener('focus', () => renderActivities(input.value));
    input.addEventListener('input', () => renderActivities(input.value));

    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !list.contains(e.target)) {
            list.classList.add('hidden');
        }
    });
}

function ensureOptionExists(selectEl, value) {
    const exists = Array.from(selectEl.options).some(opt => opt.value === value);
    if (!exists && value) {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = value;
        selectEl.appendChild(opt);
    }
}

function populateAllDropdowns() {
    // 1. Dropdown Nama Siswa (Dashboard, Detail, Raport)
    const studentSelects = ['filterChild', 'detailChildSelect', 'raportChildSelect'];
    const masterNames = state.students.map(s => s.nama);
    const recordNames = state.records.map(r => r.namaAnak);
    const allNames = Array.from(new Set([...masterNames, ...recordNames])).filter(Boolean).sort();

    studentSelects.forEach(id => {
        const el = document.getElementById(id);
        const firstOption = el.options[0].outerHTML;
        el.innerHTML = firstOption;
        allNames.forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            el.appendChild(opt);
        });
    });

    // 2. Dropdown Kelas (Form Input & Filter Dashboard)
    const masterClasses = state.students.map(s => s.kelas);
    const recordClasses = state.records.map(r => r.kelas);
    const defaultClasses = ["Kelompok Bermain (KB)", "TK A - Bintang", "TK A - Bulan", "TK B - Matahari", "TK B - Pelangi"];
    const allClasses = Array.from(new Set([...defaultClasses, ...masterClasses, ...recordClasses])).filter(Boolean).sort();

    ['classSelect', 'filterClass'].forEach(id => {
        const el = document.getElementById(id);
        const firstOption = el.options[0].outerHTML;
        el.innerHTML = firstOption;
        allClasses.forEach(cls => {
            const opt = document.createElement('option');
            opt.value = cls;
            opt.textContent = cls;
            el.appendChild(opt);
        });
    });
}

// ==========================================
// 5. KOMPRESI FOTO OTOMATIS
// ==========================================
function setupPhotoCompression() {
    const fileInput = document.getElementById('photoUploadInput');
    const preview = document.getElementById('photoPreview');
    const placeholder = document.getElementById('uploadPlaceholder');
    const removeBtn = document.getElementById('removePhotoBtn');

    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(event) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 800;
                let width = img.width;
                let height = img.height;

                if (width > MAX_WIDTH) {
                    height *= MAX_WIDTH / width;
                    width = MAX_WIDTH;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
                state.compressedPhotoBase64 = dataUrl;

                preview.src = dataUrl;
                preview.classList.remove('hidden');
                placeholder.classList.add('hidden');
                removeBtn.classList.remove('hidden');
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });

    removeBtn.addEventListener('click', () => {
        fileInput.value = '';
        state.compressedPhotoBase64 = null;
        preview.src = '';
        preview.classList.add('hidden');
        placeholder.classList.remove('hidden');
        removeBtn.classList.add('hidden');
    });
}

// ==========================================
// 6. SIMPAN & AMBIL DATA DARI 3 SHEET
// ==========================================
document.getElementById('activityForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const submitBtn = document.getElementById('submitBtn');
    const originalBtnHtml = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<div class="loader mr-2"></div> Menyimpan Data...`;

    const timeMeta = getTimeMetadata();
    const namaAnak = document.getElementById('childSearchInput').value.trim();
    
    // Cari NIS otomatis dari master students jika cocok
    let nis = document.getElementById('selectedChildNis').value.trim();
    if (!nis) {
        const foundStudent = state.students.find(s => s.nama.toLowerCase() === namaAnak.toLowerCase());
        nis = foundStudent ? foundStudent.nis : "NONIS";
    }

    const kelas = document.getElementById('classSelect').value;
    const kegiatan = document.getElementById('activityNameInput').value.trim();
    const catatan = document.getElementById('teacherNotesInput').value.trim();

    const payload = {
        action: 'insert',
        timestamp: timeMeta.timestamp,
        tanggal: timeMeta.tanggal,
        jam: timeMeta.jam,
        bulan: timeMeta.bulan,
        tahun: timeMeta.tahun,
        semester: timeMeta.semester,
        nis: nis,
        namaAnak: namaAnak,
        kelas: kelas,
        kegiatan: kegiatan,
        catatan: catatan,
        photoBase64: state.compressedPhotoBase64 || ''
    };

    try {
        if (state.gasUrl) {
            const response = await fetch(state.gasUrl, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            const result = await response.json();
            
            if (result.status === 'success') {
                showToast(`Tersimpan! Kode: ${result.kodeKegiatan}`, 'success');
                await fetchDataFromSheet(true);
            } else {
                throw new Error(result.message || 'Gagal menyimpan ke server');
            }
        } else {
            const randomCode = `KEG-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${Math.floor(1000 + Math.random() * 9000)}`;
            payload.id = Date.now().toString();
            payload.kodeKegiatan = randomCode;
            payload.linkFoto = state.compressedPhotoBase64 || '';
            state.records.unshift(payload);
            localStorage.setItem('tk_records', JSON.stringify(state.records));
            showToast(`Tersimpan (Simulasi) • Kode: ${randomCode}`, 'success');
            populateAllDropdowns();
            renderDashboardTable(state.records);
        }

        document.getElementById('activityForm').reset();
        document.getElementById('selectedChildNis').value = '';
        document.getElementById('selectedNisBadge').classList.add('hidden');
        document.getElementById('removePhotoBtn').click();
        document.getElementById('clearChildSearch').classList.add('hidden');

    } catch (error) {
        console.error(error);
        showToast('Terjadi kesalahan: ' + error.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
        lucide.createIcons();
    }
});

async function fetchDataFromSheet(silent = false) {
    if (!state.gasUrl) {
        showToast('Mode simulasi aktif (GAS_WEB_APP_URL belum diisi di script.js)', 'info');
        return;
    }
    if (!silent) showToast('Menyinkronkan data dari Google Sheet...', 'info');
    try {
        const response = await fetch(`${state.gasUrl}?action=read`);
        const res = await response.json();
        if (res.status === 'success') {
            state.students = res.students || [];
            state.activities = res.activities || [];
            state.records = (res.data || []).reverse();
            
            populateAllDropdowns();
            applyDashboardFilters();
            setConnectionStatus('active');
            if (!silent) showToast(`Tersinkronisasi: ${state.students.length} siswa & ${state.records.length} catatan`, 'success');
        } else {
            setConnectionStatus('error');
        }
    } catch (err) {
        setConnectionStatus('error');
        if (!silent) showToast('Gagal terhubung ke Google Sheet', 'error');
    }
}

// ==========================================
// 7. DASHBOARD DATA & FILTERING
// ==========================================
function applyDashboardFilters() {
    const fChild = document.getElementById('filterChild').value;
    const fClass = document.getElementById('filterClass').value;
    const fMonth = document.getElementById('filterMonth').value;
    const fSem = document.getElementById('filterSemester').value;

    const filtered = state.records.filter(item => {
        const matchChild = !fChild || item.namaAnak === fChild;
        const matchClass = !fClass || item.kelas === fClass;
        const matchMonth = !fMonth || (item.bulan && item.bulan.toLowerCase() === fMonth.toLowerCase()) || (item.timestamp && item.timestamp.includes(fMonth));
        const matchSem = !fSem || item.semester === fSem;
        return matchChild && matchClass && matchMonth && matchSem;
    });

    renderDashboardTable(filtered);
}

function renderDashboardTable(dataList) {
    const tbody = document.getElementById('dashboardTableBody');
    document.getElementById('totalRecordsCount').textContent = dataList.length;

    if (dataList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-400 text-xs">Tidak ada catatan kegiatan yang sesuai filter.</td></tr>`;
        return;
    }

    tbody.innerHTML = dataList.map(row => `
        <tr class="hover:bg-blue-50/40 transition">
            <td class="py-3.5 px-4 align-top whitespace-nowrap">
                <div class="font-semibold text-slate-700 text-xs">${row.tanggal || row.timestamp}</div>
                <div class="text-[11px] text-slate-400">${row.jam || ''} • ${row.semester}</div>
                ${row.kodeKegiatan ? `<span class="inline-block mt-1 font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">${row.kodeKegiatan}</span>` : ''}
            </td>
            <td class="py-3.5 px-4 align-top">
                <div class="font-bold text-slate-800 text-sm">${row.namaAnak}</div>
                <div class="flex flex-wrap gap-1 mt-0.5">
                    <span class="inline-block text-[11px] font-medium bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md">${row.kelas}</span>
                    ${row.nis && row.nis !== 'NONIS' ? `<span class="inline-block text-[11px] font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md">NIS: ${row.nis}</span>` : ''}
                </div>
            </td>
            <td class="py-3.5 px-4 align-top max-w-xs">
                <div class="font-semibold text-slate-800 text-xs mb-0.5">${row.kegiatan}</div>
                <p class="text-xs text-slate-600 line-clamp-2">${row.catatan}</p>
            </td>
            <td class="py-3.5 px-4 align-top text-center">
                ${row.linkFoto ? `
                    <button onclick="openPhotoModal('${row.linkFoto}', '${row.kodeKegiatan ? `[${row.kodeKegiatan}] ` : ''}${row.namaAnak} - ${row.kegiatan}')" class="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 px-2.5 py-1.5 rounded-lg transition">
                        <i data-lucide="image" class="w-3.5 h-3.5"></i> Lihat
                    </button>
                ` : `<span class="text-[11px] text-slate-400">-</span>`}
            </td>
            <td class="py-3.5 px-4 align-top text-right">
                <button onclick="viewChildProfile('${row.namaAnak}')" class="text-xs font-semibold text-blue-600 hover:underline">
                    Riwayat →
                </button>
            </td>
        </tr>
    `).join('');
    lucide.createIcons();
}

// ==========================================
// 8. HALAMAN DETAIL & RIWAYAT ANAK
// ==========================================
function viewChildProfile(childName) {
    switchTab('detail');
    document.getElementById('detailChildSelect').value = childName;
    renderChildTimeline();
}

function renderChildTimeline() {
    const childName = document.getElementById('detailChildSelect').value;
    const container = document.getElementById('childDetailContainer');
    const grid = document.getElementById('childTimelineGrid');

    if (!childName) {
        container.classList.add('hidden');
        return;
    }

    const childRecords = state.records.filter(r => r.namaAnak === childName);
    const studentMeta = state.students.find(s => s.nama === childName);
    container.classList.remove('hidden');

    document.getElementById('detailChildName').textContent = childName;
    document.getElementById('detailChildClass').textContent = `${studentMeta?.kelas || childRecords[0]?.kelas || 'Siswa TK'}${studentMeta?.nis ? ` • NIS: ${studentMeta.nis}` : ''}`;
    document.getElementById('detailChildStats').textContent = `Total ${childRecords.length} Catatan Kegiatan Terdokumentasi`;

    if (childRecords.length === 0) {
        grid.innerHTML = `<div class="col-span-2 bg-white p-6 rounded-2xl text-center text-xs text-slate-500 border border-slate-200">Belum ada catatan kegiatan untuk ${childName}.</div>`;
        return;
    }

    grid.innerHTML = childRecords.map(item => `
        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
            ${item.linkFoto ? `
                <img src="${item.linkFoto}" alt="${item.kegiatan}" onclick="openPhotoModal('${item.linkFoto}', '${item.kodeKegiatan ? `[${item.kodeKegiatan}] ` : ''}${item.kegiatan}')" 
                    onerror="this.src='https://placehold.co/600x400/e2e8f0/64748b?text=Foto+Kegiatan'"
                    class="w-full h-44 object-cover cursor-pointer hover:opacity-95 transition">
            ` : ''}
            <div class="p-4 flex-1 flex flex-col justify-between">
                <div>
                    <div class="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                        <span class="font-semibold text-blue-600">${item.tanggal || item.timestamp}</span>
                        ${item.kodeKegiatan ? `<span class="font-mono text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">${item.kodeKegiatan}</span>` : `<span>${item.semester}</span>`}
                    </div>
                    <h4 class="font-bold text-slate-800 text-sm mb-1.5">${item.kegiatan}</h4>
                    <p class="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">"${item.catatan}"</p>
                </div>
            </div>
        </div>
    `).join('');
}

// ==========================================
// 9. FITUR REKAP RAPORT (BAHAN AI)
// ==========================================
function generateRaportPrompt() {
    const childName = document.getElementById('raportChildSelect').value;
    const semester = document.getElementById('raportSemesterSelect').value;

    if (!childName) {
        showToast('Silakan pilih nama anak terlebih dahulu!', 'error');
        return;
    }

    const filtered = state.records.filter(r => r.namaAnak === childName && r.semester === semester);
    const resultBox = document.getElementById('raportResultBox');
    const textarea = document.getElementById('raportOutputTextarea');

    if (filtered.length === 0) {
        showToast(`Tidak ada catatan untuk ${childName} di ${semester}`, 'error');
        resultBox.classList.add('hidden');
        return;
    }

    const kelas = filtered[0].kelas;
    const daftarCatatan = filtered.map((item, idx) => 
        `${idx + 1}. [${item.tanggal || item.timestamp}] Kegiatan: ${item.kegiatan}\n   Catatan Guru: ${item.catatan}`
    ).join('\n\n');

    const promptText = `Buatkan narasi laporan perkembangan (raport) siswa Taman Kanak-Kanak (TK) yang hangat, positif, memotivasi, dan sesuai dengan Kurikulum Merdeka berdasarkan data observasi harian berikut:

Nama Siswa: ${childName}
Kelas: ${kelas}
Periode: ${semester}

Catatan Observasi Kegiatan Harian:
${daftarCatatan}

Instruksi Penyusunan Narasi Raport:
1. Kelompokkan perkembangan anak ke dalam 3 elemen capaian pembelajaran PAUD: (a) Nilai Agama dan Budi Pekerti, (b) Jati Diri, serta (c) Dasar-dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni.
2. Gunakan bahasa yang santun, mengapresiasi pencapaian anak, dan mudah dipahami oleh orang tua.
3. Berikan saran singkat yang positif untuk stimulasi lanjutan di rumah bersama orang tua.`;

    textarea.value = promptText;
    resultBox.classList.remove('hidden');
    showToast('Bahan narasi raport berhasil disusun!', 'success');
}

function copyRaportText() {
    const textarea = document.getElementById('raportOutputTextarea');
    textarea.select();
    document.execCommand('copy');
    showToast('Teks berhasil disalin ke clipboard!', 'success');
}

// ==========================================
// 10. UTILITAS NAVIGASI & MODAL
// ==========================================
function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.getElementById(`view-${tabName}`).classList.remove('hidden');

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('bg-blue-600', 'text-white', 'shadow-sm', 'shadow-blue-600/20');
        btn.classList.add('bg-white', 'text-slate-600', 'border', 'border-slate-200');
    });
    const activeDesk = document.getElementById(`desk-tab-${tabName}`);
    if (activeDesk) {
        activeDesk.classList.remove('bg-white', 'text-slate-600', 'border', 'border-slate-200');
        activeDesk.classList.add('bg-blue-600', 'text-white', 'shadow-sm', 'shadow-blue-600/20');
    }

    document.querySelectorAll('.mob-nav-btn').forEach(btn => {
        btn.classList.remove('text-blue-600', 'font-bold');
        btn.classList.add('text-slate-500', 'font-medium');
    });
    const activeMob = document.getElementById(`mob-tab-${tabName}`);
    if (activeMob) {
        activeMob.classList.remove('text-slate-500', 'font-medium');
        activeMob.classList.add('text-blue-600', 'font-bold');
    }

    if (tabName === 'dashboard') applyDashboardFilters();
}

function toggleModal(modalId) {
    document.getElementById(modalId).classList.toggle('hidden');
}

function openPhotoModal(src, caption) {
    document.getElementById('modalPhotoImg').src = src;
    document.getElementById('modalPhotoCaption').textContent = caption;
    toggleModal('modalPhoto');
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toastNotification');
    const msgEl = document.getElementById('toastMessage');
    const iconEl = document.getElementById('toastIcon');

    msgEl.textContent = message;
    if (type === 'error') {
        iconEl.setAttribute('data-lucide', 'alert-circle');
        iconEl.className = 'w-4 h-4 text-rose-400';
    } else {
        iconEl.setAttribute('data-lucide', 'check-circle');
        iconEl.className = 'w-4 h-4 text-emerald-400';
    }
    lucide.createIcons();

    toast.classList.remove('translate-x-full', 'opacity-0');
    setTimeout(() => {
        toast.classList.add('translate-x-full', 'opacity-0');
    }, 3200);
}