// ==========================================
// KONFIGURASI UTAMA (TEMPEL URL WEB APP DI SINI)
// ==========================================
const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzsH3b53rMbrN41pqnSMbk_LamvgllUEp7BaW7CpM7S_Uqx9_q6_Y0KevSOArSFipOQ/exec"; // <-- Contoh: "https://script.google.com/macros/s/AKfycbx.../exec"

// Data Cadangan (hanya dipakai jika GAS_WEB_APP_URL masih kosong / mode simulasi)
const FALLBACK_STUDENTS = [
    { kelas: "A1-Helper-Class", nis: "1001", nama: "ALSHAFA PUTRI MISHA" },
    { kelas: "A1-Helper-Class", nis: "1002", nama: "AQILA NEIRA MAHESWARI" },
    { kelas: "A2-Honest-Class", nis: "1014", nama: "AATHAR MAHER ASKARI" },
    { kelas: "A3-Polite-Class", nis: "1027", nama: "ALMEERA ZHIFARA AZIZAH" }
];

const FALLBACK_ACTIVITIES = [
    { subTopic: "Day And Night Around Me", namaKegiatan: "a. Kartu Sorot Siang & Malam" },
    { subTopic: "Day And Night Around Me", namaKegiatan: "b. Gores Bintang Garam Gelap" },
    { subTopic: "Sky Full Wonder", namaKegiatan: "a. Teropong Kata Langit" },
    { subTopic: "All About Plants", namaKegiatan: "a. Detektif Bagian Tanaman" }
];

const SAMPLE_RECORDS = [
    {
        id: "1",
        kodeKegiatan: "KEG-20261202-1042",
        nis: "1001",
        timestamp: "02/12/2026 08:30:15",
        tanggal: "2 Desember 2026",
        jam: "08:30",
        bulan: "Desember",
        tahun: "2026",
        semester: "Semester 1 (Ganjil)",
        namaAnak: "ALSHAFA PUTRI MISHA",
        kelas: "A1-Helper-Class",
        subTopic: "All About Plants",
        kegiatan: "a. Detektif Bagian Tanaman",
        catatan: "Alshafa mampu mengamati bagian akar, batang, dan daun tanaman dengan antusias serta menceritakan fungsinya.",
        linkFoto: "https://placehold.co/600x400/2563eb/ffffff?text=Kegiatan+Tanaman+Alshafa"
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
// 1. INISIALISASI APLIKASI
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    updateLiveDateBadge();
    setupStudentDropdown();
    setupActivityDropdown();
    setupPhotoUpload();
    populateAllDropdowns();

    if (state.gasUrl) {
        setConnectionStatus('checking');
        fetchDataFromSheet(true);
    } else {
        setConnectionStatus('local');
        renderDashboardTable(state.records);
    }
});

function setConnectionStatus(status) {
    const dot = document.getElementById('statusDot');
    const label = document.getElementById('statusLabel');
    if (status === 'active') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]';
        label.textContent = 'Data Sync Active';
    } else if (status === 'checking') {
        dot.className = 'w-2 h-2 rounded-full bg-amber-300 animate-pulse';
        label.textContent = 'Menyinkronkan...';
    } else if (status === 'error') {
        dot.className = 'w-2 h-2 rounded-full bg-rose-400';
        label.textContent = 'Koneksi Terputus';
    } else {
        dot.className = 'w-2 h-2 rounded-full bg-sky-200';
        label.textContent = 'Mode Lokal (Simulasi)';
    }
}

// ==========================================
// 2. LOGIKA WAKTU & SEMESTER OTOMATIS
// ==========================================
function getTimeMetadata() {
    const now = new Date();
    const bulanIndo = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const bulanIndex = now.getMonth();
    const semester = (bulanIndex >= 6) ? "Semester 1 (Ganjil)" : "Semester 2 (Genap)";

    return {
        timestamp: now.toLocaleString('id-ID'),
        tanggal: `${now.getDate()} ${bulanIndo[bulanIndex]} ${now.getFullYear()}`,
        jam: now.toTimeString().slice(0, 5),
        bulan: bulanIndo[bulanIndex],
        tahun: now.getFullYear().toString(),
        semester: semester
    };
}

function updateLiveDateBadge() {
    const meta = getTimeMetadata();
    document.getElementById('autoDateBadge').textContent = `${meta.tanggal} • ${meta.semester.split(' ')[0]} ${meta.semester.split(' ')[1]}`;
}

// ==========================================
// 3. DEPENDENT DROPDOWN 1: KELAS -> NAMA ANAK
// ==========================================
function setupStudentDropdown() {
    const classSelect = document.getElementById('classSelect');
    const input = document.getElementById('childSearchInput');
    const nisInput = document.getElementById('selectedChildNis');
    const nisBadge = document.getElementById('selectedNisBadge');
    const list = document.getElementById('childDropdownList');
    const clearBtn = document.getElementById('clearChildSearch');

    // Saat Kelas diganti, reset nama anak & langsung tampilkan daftar siswa di kelas tersebut
    classSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        input.value = '';
        nisInput.value = '';
        nisBadge.classList.add('hidden');
        clearBtn.classList.add('hidden');

        if (classSelect.value) {
            input.placeholder = `Pilih atau cari siswa di ${classSelect.value}...`;
            renderStudents('');
            // Beri jeda 50ms agar tidak langsung tertutup oleh document click listener
            setTimeout(() => {
                list.classList.remove('hidden');
                input.focus();
            }, 50);
        } else {
            input.placeholder = 'Pilih Kelas dulu, lalu cari nama anak...';
            list.classList.add('hidden');
        }
    });

    function renderStudents(filterText = '') {
        list.innerHTML = '';
        const selectedClass = classSelect.value.trim();
        const query = filterText.toLowerCase().trim();

        // Filter siswa berdasarkan Kelas yang dipilih + teks pencarian
        const filtered = state.students.filter(s => {
            const studentClass = String(s.kelas || '').trim();
            const matchClass = !selectedClass || studentClass === selectedClass;
            const matchText = String(s.nama || '').toLowerCase().includes(query) || String(s.nis || '').toLowerCase().includes(query);
            return matchClass && matchText;
        });

        if (filtered.length === 0) {
            list.innerHTML = `<div class="p-3 text-xs text-slate-500 text-center">Siswa tidak ditemukan${selectedClass ? ` di kelas ${selectedClass}` : ''}.</div>`;
            return;
        }

        filtered.forEach(student => {
            const item = document.createElement('div');
            item.className = 'px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer flex items-center justify-between border-b border-slate-100 last:border-0';
            item.innerHTML = `
                <div>
                    <div class="font-semibold">${student.nama}</div>
                    <div class="text-[11px] text-slate-400">NIS: ${student.nis}${!selectedClass ? ` • ${student.kelas}` : ''}</div>
                </div>
                <span class="text-[10px] font-bold bg-blue-50 text-blue-600 px-2 py-0.5 rounded">Pilih</span>
            `;
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                input.value = student.nama;
                nisInput.value = student.nis;
                nisBadge.textContent = `NIS: ${student.nis}`;
                nisBadge.classList.remove('hidden');

                // Jika guru langsung mencari nama tanpa pilih kelas dulu, otomatis isi kelasnya
                if (!classSelect.value && student.kelas) {
                    ensureOptionExists(classSelect, student.kelas);
                    classSelect.value = student.kelas;
                }

                list.classList.add('hidden');
                clearBtn.classList.remove('hidden');
            });
            list.appendChild(item);
        });
    }

    input.addEventListener('focus', () => {
        renderStudents(input.value);
        list.classList.remove('hidden');
    });

    input.addEventListener('click', (e) => {
        e.stopPropagation();
        renderStudents(input.value);
        list.classList.remove('hidden');
    });

    input.addEventListener('input', () => {
        nisInput.value = '';
        nisBadge.classList.add('hidden');
        renderStudents(input.value);
        list.classList.remove('hidden');
        clearBtn.classList.toggle('hidden', input.value === '');
    });

    clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        input.value = '';
        nisInput.value = '';
        nisBadge.classList.add('hidden');
        clearBtn.classList.add('hidden');
        renderStudents('');
        input.focus();
    });

    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !list.contains(e.target) && !classSelect.contains(e.target)) {
            list.classList.add('hidden');
        }
    });
}

// ==========================================
// 4. DEPENDENT DROPDOWN 2: SUB TOPIC -> KEGIATAN
// ==========================================
function setupActivityDropdown() {
    const subTopicSelect = document.getElementById('subTopicSelect');
    const input = document.getElementById('activityNameInput');
    const list = document.getElementById('activityDropdownList');

    subTopicSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        input.value = '';
        if (subTopicSelect.value) {
            input.placeholder = `Pilih kegiatan di "${subTopicSelect.value}"...`;
            renderActivities('');
            setTimeout(() => {
                list.classList.remove('hidden');
                input.focus();
            }, 50);
        } else {
            input.placeholder = 'Pilih Sub Topic dulu, lalu pilih kegiatan...';
            list.classList.add('hidden');
        }
    });

    function renderActivities(filterText = '') {
        list.innerHTML = '';
        const selectedTopic = subTopicSelect.value.trim().toLowerCase();
        const query = filterText.toLowerCase().trim();

        const filtered = state.activities.filter(item => {
            const itemTopic = String(item.subTopic || '').trim().toLowerCase();
            const itemKeg = String(item.namaKegiatan || '').trim();
            const matchTopic = !selectedTopic || itemTopic === selectedTopic;
            const matchText = itemKeg.toLowerCase().includes(query);
            return matchTopic && matchText;
        });

        if (filtered.length === 0) {
            list.innerHTML = `<div class="p-3 text-xs text-slate-500 text-center">Tidak ada kegiatan di daftar (${state.activities.length} total master). Ketik langsung jika ingin membuat kegiatan baru.</div>`;
            return;
        }

        filtered.forEach(itemObj => {
            const item = document.createElement('div');
            item.className = 'px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer border-b border-slate-100 last:border-0 flex flex-col';
            item.innerHTML = `
                <span class="font-medium">${itemObj.namaKegiatan}</span>
                ${!selectedTopic ? `<span class="text-[10px] text-slate-400">${itemObj.subTopic}</span>` : ''}
            `;
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                input.value = itemObj.namaKegiatan;
                if (!subTopicSelect.value && itemObj.subTopic) {
                    ensureOptionExists(subTopicSelect, itemObj.subTopic);
                    subTopicSelect.value = itemObj.subTopic;
                }
                list.classList.add('hidden');
            });
            list.appendChild(item);
        });
    }

    input.addEventListener('focus', () => {
        renderActivities(input.value);
        list.classList.remove('hidden');
    });

    input.addEventListener('click', (e) => {
        e.stopPropagation();
        renderActivities(input.value);
        list.classList.remove('hidden');
    });

    input.addEventListener('input', () => {
        renderActivities(input.value);
        list.classList.remove('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !list.contains(e.target) && !subTopicSelect.contains(e.target)) {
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
    // 1. Dropdown Kelas (Form Input & Filter Dashboard)
    const masterClasses = state.students.map(s => s.kelas);
    const recordClasses = state.records.map(r => r.kelas);
    const allClasses = Array.from(new Set([...masterClasses, ...recordClasses])).filter(Boolean).sort();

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

    // 2. Dropdown Nama Siswa (Dashboard, Detail, Raport)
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

    // 3. Dropdown Sub Topic Unik (Dari Sheet DaftarKegiatan)
    const subTopicSelect = document.getElementById('subTopicSelect');
    const firstTopicOpt = subTopicSelect.options[0].outerHTML;
    subTopicSelect.innerHTML = firstTopicOpt;
    const uniqueTopics = Array.from(new Set(state.activities.map(a => a.subTopic))).filter(Boolean);
    uniqueTopics.forEach(topic => {
        const opt = document.createElement('option');
        opt.value = topic;
        opt.textContent = topic;
        subTopicSelect.appendChild(opt);
    });
}

// ==========================================
// 5. KOMPRESI & PREVIEW FOTO UPLOAD
// ==========================================
function setupPhotoUpload() {
    const fileInput = document.getElementById('photoUploadInput');
    const preview = document.getElementById('photoPreview');
    const placeholder = document.getElementById('uploadPlaceholder');
    const removeBtn = document.getElementById('removePhotoBtn');

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(event) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 900;
                const scaleSize = MAX_WIDTH / img.width;
                canvas.width = img.width > MAX_WIDTH ? MAX_WIDTH : img.width;
                canvas.height = img.width > MAX_WIDTH ? img.height * scaleSize : img.height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                state.compressedPhotoBase64 = canvas.toDataURL('image/jpeg', 0.75);
                preview.src = state.compressedPhotoBase64;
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
    const kelas = document.getElementById('classSelect').value;
    const namaAnak = document.getElementById('childSearchInput').value.trim();
    
    // Pastikan NIS terisi dari master students berdasarkan Kelas + Nama
    let nis = document.getElementById('selectedChildNis').value.trim();
    if (!nis) {
        const foundStudent = state.students.find(s => 
            s.nama.toLowerCase() === namaAnak.toLowerCase() && (!kelas || s.kelas === kelas)
        );
        nis = foundStudent ? foundStudent.nis : "NONIS";
    }

    const subTopic = document.getElementById('subTopicSelect').value;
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
        subTopic: subTopic,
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
            // Normalisasi & Auto-Fix jika kolom Kelas & Nama tertukar dari deployment lama
            state.students = (res.students || []).map(s => {
                let k = String(s.kelas || '').trim();
                let n = String(s.nama || '').trim();
                let nis = String(s.nis || '').trim();

                // Jika 'nama' berisi format kelas (misal "A1-Helper-Class") dan 'kelas' berisi nama orang
                if (n.toLowerCase().includes('class') && !k.toLowerCase().includes('class')) {
                    [k, n] = [n, k];
                }
                return { kelas: k, nis: nis, nama: n };
            });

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
                ${row.subTopic ? `<span class="inline-block text-[10px] font-bold uppercase tracking-wide text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded mb-1">${row.subTopic}</span>` : ''}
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
                    ${item.subTopic ? `<span class="inline-block text-[10px] font-bold uppercase tracking-wide text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded mb-1">${item.subTopic}</span>` : ''}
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
    const jumlahKegiatan = filtered.length;
    const daftarCatatan = filtered.map((item, idx) => 
        `${idx + 1}. Nama Kegiatan: ${item.kegiatan}${item.subTopic ? ` (Sub-Topic: ${item.subTopic})` : ''}\n   Tanggal: ${item.tanggal || item.timestamp}\n   Catatan Observasi Guru: ${item.catatan}`
    ).join('\n\n');

    const promptText = `Tolong buatkan narasi raport untuk masing-masing kegiatan anak TK berikut ini berdasarkan catatan observasi guru.

Nama Siswa: ${childName}
Kelas: ${kelas}
Periode: ${semester}
Total Kegiatan: ${jumlahKegiatan} kegiatan

Daftar Kegiatan & Catatan Guru:
${daftarCatatan}

Aturan Penulisan Narasi:
1. Buat narasi terpisah untuk MASING-MASING kegiatan di atas (jika ada ${jumlahKegiatan} kegiatan, maka hasilkan ${jumlahKegiatan} narasi secara berurutan).
2. Panjang setiap narasi MAKSIMAL 50 kata per kegiatan.
3. Gaya bahasa bebas, mengalir alami, hangat, dan tidak kaku.
4. Di akhir setiap narasi, sertakan kalimat singkat mengenai tujuan atau manfaat perkembangan dari kegiatan tersebut bagi anak.

Contoh gaya penulisan yang diharapkan:
Nama Kegiatan: MENCOCOKAN JUMLAH HATI DAN ANGKANYA
Narasi: Dalam kegiatan Mencocokkan Jumlah Hati dan Angkanya, Khalisa menghitung satu per satu gambar hati di dalam kartu dengan teliti. Setelah menemukan jumlahnya sebanyak tujuh buah, ia mencari kepingan angka 7 secara tepat. Aktivitas ini melatih ketelitian berhitung serta menghubungkan jumlah benda dengan lambang bilangan.`;

    textarea.value = promptText;
    resultBox.classList.remove('hidden');
    showToast(`Prompt untuk ${jumlahKegiatan} kegiatan berhasil disusun!`, 'success');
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
