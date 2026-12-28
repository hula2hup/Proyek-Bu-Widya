# Panduan Penggunaan Web WYLCORE

Panduan ini menjelaskan cara memakai web **WYLCORE** dari awal sampai akhir dengan bahasa yang sederhana, lengkap dengan penjelasan setiap halaman, tombol, grafik, dan formulir di dalamnya.

---

## 1. Mengenal WYLCORE Secara Singkat

**WYLCORE** adalah aplikasi web untuk mencatat, memantau, dan menyetujui **perubahan pekerjaan (Change Request / CR)** di proyek konstruksi—misalnya perubahan desain, kondisi lapangan yang berbeda, tambahan pekerjaan, atau risiko keterlambatan.

Kepanjangan **WYLCORE**:
- **W** — *Work Breakdown Structure* (daftar struktur/bagian pekerjaan proyek)
- **Y** — *Your Knowledge* (catatan pelajaran dan standar kerja)
- **L** — *Linked BIM-Risk* (keterhubungan model 3D bangunan/jembatan dengan risiko)
- **C** — *Change Control* (pengendalian perubahan)
- **O** — *Organize* (merapikan data proyek)
- **R** — *Record* (merekam riwayat dan bukti lapangan)
- **E** — *Evaluate* (menilai dampak dan mengambil keputusan)

### Siapa Saja yang Memakai Web Ini?

| Peran (Role) | Tugas Utama di Web | Halaman Utama |
| :--- | :--- | :--- |
| **Site Engineer (SE)** | Melihat model 3D, mengajukan perubahan dari lapangan (Change Request), melampirkan bukti foto/PDF, dan memantau status pengajuan. | `/site-engineer` |
| **Project Manager (PM)** | Memantau progres & risiko proyek, meninjau pengajuan dari SE, memutuskan **Setuju (Approved)** atau **Tolak (Rejected)**, serta menyusun laporan akhir. | `/project-manager` |
| **Administrator (Admin)** | Mengelola seluruh data proyek, akun pengguna, penugasan user ke proyek, riwayat CR lintas proyek, pemetaan WBS, Knowledge Base, dan laporan. | `/admin` |

### Alur Besar Kerja

```mermaid
flowchart LR
    A["Site Engineer<br/>Ajukan Change Request"] --> B["Tersimpan di Sistem<br/>(Status: Open / Pending)"]
    B --> C["Project Manager<br/>Tinjau Dampak & Risiko"]
    C --> D{"Keputusan PM"}
    D -->|Approved| E["Perubahan Disetujui<br/>& Masuk Laporan"]
    D -->|Rejected| F["Perubahan Ditolak<br/>dengan Alasan"]
    E --> G["Knowledge Base<br/>(Lesson Learned Otomatis)"]
    F --> G
```

---

## 2. Cara Membuka Web & Login

### Alamat Lokal (Laragon)
Pastikan **Laragon** sudah dalam keadaan **Start All** (Apache & MySQL menyala), lalu buka salah satu alamat berikut di browser:
- **Utama:** `http://proyek-bu-widya.test/`
- **Alternatif:** `http://localhost/Proyek-Bu-Widya/`

*(Ekstensi `.html` disembunyikan otomatis oleh server, jadi cukup ketik `/login`, `/site-engineer`, `/project-manager`, atau `/admin`.)*

### A. Halaman Utama / Landing Page (`/` atau `/index`)
Halaman perkenalan sebelum masuk ke sistem. Komponennya:
- **Menu Atas (Navbar):** pintasan ke *Home*, *About*, *Why*, *Core Features*, *Workflow*, dan tombol **Login**.
- **Hero & Tombol *Explore System* / *Learn More*:** ringkasan tujuan web sebagai *Integrated Change Control Information System*.
- **Kartu WYLCORE:** penjelasan singkat arti setiap huruf W-Y-L-C-O-R-E.
- **Kekuatan Sistem Informasi & Integrated Project Intelligence:** gambaran 4 pilar utama (*Knowledge Management*, *WBS Integration*, *BIM Integration*, *Risk Management*).
- **Change Control Process:** alur singkat pengendalian perubahan beserta angka ringkasan.

### B. Halaman Login (`/login`)
Langkah masuk ke akun Anda:
1. Klik tombol **Login** dari halaman utama, atau buka langsung `http://proyek-bu-widya.test/login`.
2. Isi **Username** pada kolom *Username*.
3. Isi **Password** pada kolom *Password*.
4. Klik tombol masuk.
5. Sistem akan otomatis mengarahkan Anda ke halaman sesuai peran akun (**Site Engineer**, **Project Manager**, atau **Admin**).

---

## 3. Panduan Site Engineer (`/site-engineer`)

Halaman ini dipakai tim lapangan untuk **mengecek objek 3D** dan **mengajukan/memantau Change Request (CR)**.

### Menu Samping (Sidebar)
- **Dashboard:** ringkasan angka dan aktivitas terbaru.
- **BIM & WBS Viewer:** tampilan 3D jembatan/struktur yang terhubung ke WBS dan CR.
- **Change Request** (bisa diklik untuk membuka sub-menu):
  - **New Change:** formulir pengajuan perubahan baru.
  - **Open Change:** daftar pengajuan yang masih berjalan / menunggu keputusan.
  - **Closed Change:** daftar pengajuan yang sudah selesai (disetujui atau ditolak).
  - **Change History:** seluruh riwayat perubahan.
- **Profil & Logout** (di bagian bawah sidebar, atau ikon **SE** di layar HP).

---

### 3.1 Dashboard
Komponen yang ada di halaman ini:
- **4 Kartu Ringkasan (KPI):**
  - **Total Change:** jumlah semua Change Request.
  - **Open Change:** jumlah CR yang masih dalam proses / belum diputuskan.
  - **High Risk:** jumlah CR yang memiliki tingkat risiko tinggi.
  - **Closed Change:** jumlah CR yang sudah selesai diputuskan.
- **Recent Change Activities:** daftar singkat aktivitas perubahan terbaru agar Anda cepat tahu status terakhir tanpa membuka semua menu.

---

### 3.2 BIM & WBS Viewer
Tempat melihat model 3D proyek dan mencari kode elemen (**Object ID** / **WBS**) sebelum mengisi form CR.

**Pilihan Mode Tampilan (di kanan atas):**
- **Three.js (default):** model 3D interaktif lokal yang langsung terhubung dengan data Change Request, WBS, dan Knowledge Base.
- **Autodesk BIM:** tampilan embed resmi Autodesk 360 untuk model **Overpass Lingkar Pekanbaru (STA 200+780)** dan **Underpass Betung Jambi Seksi 4 (STA 161+650)**.
  - Saat mode ini aktif, muncul pilihan dropdown model dan tombol **↗ Autodesk Viewer** untuk membuka model di tab baru.
- **Label Status (mis. *Three.js 3D Aktif*):** penanda mode viewer yang sedang dipakai.

**Filter di Atas Canvas (mode Three.js):**
- **Model:** memilih model 3D yang ingin dilihat.
- **Tampilkan:** menyaring elemen berdasarkan keterkaitannya dengan CR.
- **Legenda warna:** arti warna pada elemen 3D.

**Tombol Kontrol di Area 3D:**
- **Tampilan awal:** mengembalikan posisi kamera ke sudut semula jika Anda sudah terlalu jauh memutar/zoom.
- **Rangka:** menyalakan/mematikan mode *wireframe* (tampilan garis rangka transparan).
- **Warna status:** menyorot elemen-elemen yang sedang terdampak Change Request.
- **Fullscreen:** memperbesar tampilan 3D memenuhi layar.

**Panel *Objek Terpilih* (saat mengklik bagian model 3D):**
- Menampilkan **Object ID**, **WBS**, **Elemen**, **Status**, **CR Terkait**, dan **Detail Properti Revit** (jika tersedia).
- Tombol **Ajukan CR untuk Elemen Ini:** pintasan cepat yang langsung membuka form *New Change* dengan data elemen tersebut sudah ikut terhubung.

> **Cara menggerakkan model 3D:** klik dan tahan mouse kiri lalu geser untuk memutar, *scroll* untuk memperbesar/memperkecil, dan klik elemen untuk melihat informasinya.

---

### 3.3 Mengajukan Perubahan Baru (`Change Request → New Change`)
Formulir *Form Input Change Request* dibagi menjadi **7 bagian berurutan**:

1. **Identitas Change Request**
   - Informasi dasar pengajuan seperti nomor/ID CR, tanggal, proyek terkait, dan identitas pengaju.
2. **WBS, Lokasi, dan BIM**
   - Memilih bagian pekerjaan (**WBS**), lokasi pekerjaan, serta kode objek BIM (*Object ID*) jika terkait elemen 3D tertentu.
3. **Risiko**
   - Menilai tingkat risiko perubahan (seberapa mungkin terjadi dan seberapa besar dampaknya) agar sistem bisa menandai CR sebagai risiko rendah, sedang, atau tinggi.
4. **Uraian Perubahan**
   - Menjelaskan secara jelas **apa** yang berubah, **mengapa** perlu berubah, dan kondisi lapangan yang melatarbelakanginya.
5. **Dampak Biaya dan Waktu**
   - Perkiraan tambahan/perubahan biaya dan estimasi penambahan waktu (hari/jadwal) akibat perubahan tersebut.
6. **Dampak Lingkup, Mutu, dan K3**
   - Penilaian apakah perubahan memengaruhi cakupan pekerjaan (*scope*), standar kualitas (*quality/mutu*), serta keselamatan dan kesehatan kerja (*K3*).
7. **Upload Evidence (Bukti Pendukung)**
   - Unggah foto lapangan atau dokumen PDF (bisa lebih dari satu file).
   - **Preview image:** melihat pratinjau gambar yang baru dipilih.
   - **PDF card:** melihat/membuka kartu pratinjau file PDF lampiran.
   - **Validasi ukuran file:** mengecek apakah ukuran file sudah aman untuk diunggah.

**3 Tombol Aksi di Bawah Formulir:**
- **Simpan Draft:** menyimpan isian sementara jika data belum lengkap dan ingin dilanjutkan nanti.
- **Submit Change Request:** mengirim pengajuan secara resmi agar masuk ke antrean **Project Manager**.
- **Reset Form:** mengosongkan kembali isi formulir dari awal.

---

### 3.4 Memantau & Mengubah CR
- **Open Change:** menampilkan semua CR yang masih berjalan atau menunggu persetujuan PM.
- **Closed Change:** menampilkan CR yang sudah selesai diputuskan (*Approved* / *Rejected*).
- **Change History:** arsip lengkap seluruh CR yang pernah diajukan beserta status dan riwayatnya.
- **Edit Change Request:** halaman untuk memperbaiki/melengkapi data CR yang masih bisa diedit, lengkap dengan informasi approval di bagian bawahnya.

---

## 4. Panduan Project Manager (`/project-manager`)

Halaman ini dipakai PM untuk **memantau kesehatan proyek**, **menyetujui/menolak pengajuan CR**, dan **membuat laporan akhir**.

### Menu Samping (Sidebar)
1. **01. Dashboard Monitoring**
2. **02. BIM & WBS Viewer**
3. **03. Review & Approval**
4. **04. Laporan Akhir Proyek**
5. **05. Knowledge Base**

---

### 4.1 Dashboard Monitoring (`01. Dashboard Monitoring`)
Semua indikator penting proyek berkumpul di sini:

- **4 Kartu KPI Utama:**
  - **Pending Approval:** jumlah CR yang menunggu keputusan PM. (Klik tombol panah di kartu untuk membuka popup daftar lengkapnya.)
  - **High Risk Exposure:** jumlah CR berisiko tinggi yang perlu perhatian/mitigasi segera. (Ada tombol panah untuk membuka popup daftarnya.)
  - **SPI (*Schedule Performance Index*):** angka kinerja jadwal dari Kurva S.
    - `SPI = 1.0` → tepat waktu
    - `SPI > 1.0` → lebih cepat dari rencana
    - `SPI < 1.0` → lebih lambat dari rencana
  - **Progress Fisik:** persentase kemajuan fisik terakhir proyek aktif.
- **Kurva S - Kinerja Waktu & Progres Terintegrasi:** grafik perbandingan progres rencana vs realisasi dari waktu ke waktu.
- **Matriks Risiko 5×5 Change Request:** peta kotak 5×5 yang memetakan **Likelihood** (seberapa sering/mungkin terjadi) vs **Impact** (seberapa besar dampaknya), lengkap dengan:
  - *Konteks Project*
  - *Aturan Pemetaan Diagram*
  - *Contoh Change Request*
  - *Legenda Zona* (warna hijau sampai merah)
- **Klasifikasi Risiko Perubahan:** ringkasan jumlah CR per kategori tingkat risiko.
- **WBS Terdampak:** bagian pekerjaan mana saja yang paling sering terkena perubahan.
- **Keterlambatan / Adendum:** ringkasan dampak keterlambatan jadwal atau perubahan kontrak.
- **Tornado Diagram - Sensitivitas Biaya & Waktu:** grafik batang dua arah untuk melihat perubahan mana yang paling sensitif/besar pengaruhnya terhadap biaya dan waktu.
- **Recent Change Activities:** daftar aktivitas perubahan terbaru.
- **Decision Summary:** rekap keputusan yang sudah diambil PM (disetujui vs ditolak).

---

### 4.2 BIM & WBS Viewer (`02. BIM & WBS Viewer`)
Versi **Read-Only** untuk PM mengecek elemen yang terdampak sebelum menekan tombol setuju/tolak.
- Memiliki mode **Three.js** dan **Autodesk BIM** yang sama seperti milik Site Engineer.
- Dilengkapi **Navigasi WBS Bertingkat** dan **Detail Pemetaan WBS** untuk menelusuri struktur pekerjaan dari level atas ke sub-pekerjaan.

---

### 4.3 Review & Approval (`03. Review & Approval`)
Pusat pengambilan keputusan PM. Langkah menggunakannya:

1. Di panel **📥 Antrean Pengajuan (Pending Review)**, pilih salah satu Change Request yang menunggu tinjauan lalu klik **Tinjau Detail**.
2. Baca panel **Detail Pengajuan** untuk melihat uraian perubahan, bukti, dampak biaya/waktu, dan lencana **Risk Assessment**.
3. Cek kotak **✨ AI Recommendation Engine**:
   - Sistem memberi saran otomatis berdasarkan kecocokan **WBS**, **risiko**, dan **Knowledge Base** proyek yang sudah ada di database.
4. Periksa **Bowtie Diagram** (jika tampil) untuk melihat alur penyebab risiko hingga dampaknya.
5. Isi **Form Approval Decision (Project Manager)**:
   - **Review ID:** terisi otomatis oleh sistem (*read-only*).
   - **Tanggal Keputusan:** pilih tanggal Anda membuat keputusan.
   - **Keputusan (Approval Decision):** pilih salah satu:
     - **🟢 Approved (Setuju)**
     - **🔴 Rejected (Tolak)**
   - **Approval Notes / Instruksi PM:** tulis alasan keputusan atau arahan mitigasi untuk tim lapangan.
6. Klik **Sahkan Keputusan Perubahan**.
   - Status CR akan diperbarui, dan data penting dapat otomatis masuk menjadi referensi di **Knowledge Base**.

---

### 4.4 Laporan Akhir Proyek (`04. Laporan Akhir Proyek`)
Dipakai untuk menyusun dan mencetak laporan akhir proyek:
- **RACI & Pengesahan Laporan Dokumen:** tabel pembagian peran siapa yang bertanggung jawab/menyetujui laporan.
- **Draft Laporan Akhir Proyek:** ringkasan data historis perubahan, keputusan, dan *lesson learned* proyek yang siap dicetak (*Print Laporan Akhir Proyek*).

---

### 4.5 Knowledge Base (`05. Knowledge Base`)
Perpustakaan catatan proyek agar masalah yang sama tidak terulang di proyek berikutnya:
- **4 Kartu Ringkasan:** **Total Dokumen**, **Standardization**, **Lesson Learned**, dan **BIM Object**.
- **Tab Filter Kategori:** klik *Semua*, *Standardization*, *Lesson Learned*, atau *BIM Object* untuk menyaring daftar.
- **Direktori Pengetahuan:** tabel daftar dokumen; klik tombol **Lihat** untuk membaca isi lengkapnya dalam jendela detail (*modal*).

---

## 5. Panduan Administrator (`/admin`)

Halaman dengan akses paling lengkap untuk mengelola **semua proyek, semua user, dan semua data master**.

### Menu Samping (Sidebar)
1. **Dashboard**
2. **Project Management**
3. **Site Engineer**
4. **WBS Mapping**
5. **Knowledge Base**
6. **User Management**
7. **Reports**

---

### 5.1 Dashboard
Pusat pantau seluruh portofolio proyek:
- **4 Kartu Status Proyek:** **Total Projects**, **Completed**, **In Progress**, dan **Pending**.
- **Project Data Registry:** tabel seluruh proyek.
  - Gunakan tombol tambah untuk membuka form **Tambah Data Proyek**.
  - Gunakan tombol edit pada baris proyek untuk membuka form **Edit Data Proyek**.
  - Klik proyek untuk membuka popup ringkasan dashboard proyek tersebut (menampilkan Pending Approval, High Risk Exposure, SPI, dan Progress Fisik).
- **Portfolio Risk Heatmap:** peta panas risiko lintas semua proyek.
- **5 Kartu Statistik CR:** *Total Change Request*, *Perubahan Disetujui*, *Potensi Delay Terkendali*, *Risiko Tinggi Aktif*, dan *Lesson Learned*.
- **Grafik Analitik Tambahan:**
  - *Integrasi Proses Pengendalian Perubahan*
  - *Efektivitas Pengendalian Waktu*
  - *Tren Change Request per Bulan*
  - *Distribusi Penyebab Perubahan*
  - *Top Risiko Perubahan*

---

### 5.2 Project Management
Halaman khusus untuk melihat daftar **Semua Project**, memilih proyek tertentu, dan berpindah cepat ke detail/pemantauan proyek tersebut.

---

### 5.3 Site Engineer (`Site Engineer — Change History`)
Admin dapat melihat dan mengelola seluruh Change Request dari semua proyek:
- **4 Kartu Ringkasan:** *Total Change*, *Open Change*, *High Risk*, dan *Closed Change*.
- **Tab Filter Status:** *All*, *PENDING*, *APPROVED*, dan *REJECTED*.
- **Aksi Data Lengkap (CRUD):**
  - **Tambah Data Change Request**
  - **👁️ Lihat** — membuka detail lengkap CR.
  - **✏️ Edit** — mengubah data CR.
  - **🗑️ Hapus** — menghapus data CR (ada jendela konfirmasi terlebih dahulu).

---

### 5.4 WBS Mapping
Berisi **BIM & WBS Viewer** (mode **Three.js** dan **Autodesk BIM**), **Navigasi WBS Bertingkat**, dan **Detail Pemetaan WBS** untuk mengecek hubungan antara elemen 3D dengan struktur pekerjaan.

---

### 5.5 Knowledge Base
Sama seperti di PM, tetapi Admin memiliki hak kelola penuh:
- **4 Kartu Ringkasan:** *Total Dokumen*, *Standardization*, *Lesson Learned*, dan *BIM Object*.
- **Tab Filter:** *All*, *Standardization*, *Lesson Learned*, *BIM Object*.
- **Aksi Data Lengkap:** **Tambah Dokumen Knowledge Base**, **Lihat**, **Edit**, dan **Hapus** (dengan konfirmasi).

---

### 5.6 User Management
Tempat mengatur siapa saja yang boleh masuk ke web dan proyek mana yang mereka pegang:
- **👥 User Registry:** daftar seluruh akun pengguna beserta perannya (Admin, Project Manager, Site Engineer) untuk menambah, mengubah, atau mengelola akun.
- **🗂️ Project Assignments:** mengatur penugasan pengguna ke proyek tertentu agar setiap PM dan Site Engineer hanya bekerja pada proyek yang menjadi tanggung jawabnya.

---

### 5.7 Reports
Sama seperti fitur laporan di Project Manager, berisi:
- **RACI & Pengesahan Laporan Dokumen**
- **Draft Laporan Akhir Proyek** (siap ditinjau dan dicetak).

---

## 6. Contoh Skenario Pemakaian Nyata (Singkat)

1. **Admin** memastikan proyek sudah terdaftar di *Project Data Registry* dan akun SE/PM sudah di-*assign* ke proyek di *User Management*.
2. **Site Engineer** login → buka *BIM & WBS Viewer* → klik elemen yang bermasalah → klik **Ajukan CR untuk Elemen Ini**.
3. **Site Engineer** melengkapi 7 bagian form *New Change* + unggah foto/PDF → klik **Submit Change Request**.
4. **Project Manager** login → cek kartu *Pending Approval* → buka **03. Review & Approval** → klik **Tinjau Detail** → baca rekomendasi *AI Recommendation Engine* → pilih **Approved** atau **Rejected** + isi catatan → klik **Sahkan Keputusan Perubahan**.
5. **Site Engineer** mengecek status terbaru di *Open Change* / *Closed Change* / *Change History*.
6. **PM / Admin** mengecek pelajaran yang terekam di **Knowledge Base** dan mencetak **Laporan Akhir Proyek**.

---

## 7. Tips & Pemecahan Masalah Sederhana

| Kendala | Penyebab Umum | Cara Mengatasi |
| :--- | :--- | :--- |
| Web tidak bisa dibuka (`proyek-bu-widya.test`) | Laragon belum dijalankan | Buka Laragon → klik **Start All** (pastikan Apache & MySQL hijau). |
| Perubahan tampilan belum muncul | Cache browser atau file Laragon belum ter-update | Tekan `Ctrl + F5` (*hard refresh*) di browser. Jika Anda mengedit file di folder VS Code, pastikan folder `C:\laragon\www\Proyek-Bu-Widya` juga sudah disinkronkan. |
| Data tidak muncul / login gagal | Database MySQL belum diimpor atau belum dimigrasi | Pastikan database `db_data_proyek` sudah aktif di MySQL dan file SQL di folder `backend/` (`data_proyek.sql`, `schema_strengthening.sql`, `sql_migration_bim_models.sql`) sudah dijalankan jika dibutuhkan. |
| Model **Autodesk BIM** tidak tampil | Tidak ada koneksi internet atau iframe diblokir browser | Pastikan internet aktif, atau klik tombol **↗ Autodesk Viewer** untuk membuka model resmi di tab baru. Gunakan mode **Three.js** untuk pemakaian lokal/offline. |
| File bukti gagal diunggah | Ukuran file terlalu besar atau format tidak didukung | Gunakan file gambar atau PDF, lalu klik **Validasi ukuran file** sebelum menekan **Submit Change Request**. |
