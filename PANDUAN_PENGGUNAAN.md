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

## 2. Alur Mekanisme Kerja Web (Step-by-Step dengan Screenshot)

Bagian ini menunjukkan **urutan nyata cara kerja WYLCORE dari awal sampai akhir** menggunakan tampilan asli web.

```mermaid
flowchart TD
    T1["Tahap 1: Landing Page"] --> T2["Tahap 2: Login Sesuai Peran"]
    T2 --> T3["Tahap 3: Admin Siapkan Proyek & User"]
    T3 --> T4["Tahap 4: Site Engineer Cek Dashboard & Model 3D"]
    T4 --> T5["Tahap 5: Site Engineer Isi & Submit CR"]
    T5 --> T6["Tahap 6: PM Pantau KPI & Matriks Risiko"]
    T6 --> T7["Tahap 7: PM Buka Antrean Pending Review"]
    T7 --> T8["Tahap 8: PM Putuskan Approved / Rejected"]
    T8 --> T9["Tahap 9: Admin Pantau Rekap Lintas Proyek"]
    T9 --> T10["Tahap 10: Simpan Pelajaran di Knowledge Base"]
```

### Tahap 1 — Membuka Web (`Landing Page`)
Pengguna membuka `http://proyek-bu-widya.test/` untuk melihat gambaran umum sistem, lalu klik tombol **Login** di pojok kanan atas.

![Landing Page WYLCORE](assets/panduan/01-landing-page.png)

### Tahap 2 — Masuk Sesuai Peran (`Login`)
Pengguna memasukkan **Username** dan **Password**. Sistem otomatis mengenali peran akun (**Site Engineer**, **Project Manager**, atau **Admin**) lalu mengarahkan ke halaman kerja masing-masing.

![Halaman Login WYLCORE](assets/panduan/02-login.png)

### Tahap 3 — Menyiapkan Proyek & Penugasan Akun (`Admin`)
Sebelum tim lapangan bekerja, **Admin** memastikan proyek aktif terdaftar dan memantau kondisi keseluruhan lewat **Admin Dashboard**, lalu mengatur akun & penempatan user di **User Management**.

![Admin Dashboard](assets/panduan/11-admin-dashboard.png)

![Admin User Management](assets/panduan/12-admin-user-management.png)

### Tahap 4 — Mengecek Status & Objek 3D (`Site Engineer`)
Saat **Site Engineer** masuk, terlihat ringkasan angka CR di **Dashboard**. Untuk mengetahui kode objek jembatan yang terdampak, buka menu **BIM & WBS Viewer** (bisa pilih mode **Three.js** lokal atau **Autodesk BIM**).

![Dashboard Site Engineer](assets/panduan/03-se-dashboard.png)

![BIM & WBS Viewer 3D Site Engineer](assets/panduan/04-se-bim-viewer.png)

### Tahap 5 — Mengajukan Perubahan (`Site Engineer: New Change`)
Dari menu **Change Request → New Change**, Site Engineer mengisi 7 bagian formulir (Identitas CR, WBS/Lokasi/BIM, Risiko, Uraian Perubahan, Dampak Biaya & Waktu, Dampak Lingkup/Mutu/K3, serta Upload Evidence) lalu klik **Submit Change Request**.

![Form Input Change Request Site Engineer](assets/panduan/05-se-new-change.png)

### Tahap 6 — Memantau Kinerja & Risiko (`Project Manager: Dashboard Monitoring`)
Pengajuan baru otomatis terbaca oleh **Project Manager** pada kartu **Pending Approval**, kartu **High Risk Exposure**, **Kurva S**, dan **Matriks Risiko 5×5**.

![Dashboard Monitoring Project Manager](assets/panduan/07-pm-dashboard.png)

### Tahap 7 — Memilih Pengajuan yang Perlu Diputuskan (`Project Manager: Review & Approval`)
Project Manager membuka menu **03. Review & Approval** untuk melihat **Antrean Pengajuan (Pending Review)** beserta tingkat risikonya (*Aman*, *Rendah*, *Tinggi*, *Kritis*), lalu klik tombol **Tinjau Detail**.

![Antrean Review & Approval Project Manager](assets/panduan/09-pm-review-approval.png)

### Tahap 8 — Menilai & Mengesahkan Keputusan (`Project Manager: Detail CR & Form Approval`)
Di layar detail, Project Manager memeriksa **BIM Object ID**, **WBS Mapping Level 2–6**, **Impact Analysis (Biaya & Waktu)**, **Risk Assessment**, dan kotak **AI Recommendation Engine**. Setelah itu isi **Keputusan (`Approved` / `Rejected`)** dan **Approval Notes**, lalu klik **Sahkan Keputusan Perubahan**.

![Detail Pengajuan dan Form Approval Decision PM](assets/panduan/09b-pm-approval-detail.png)

### Tahap 9 — Rekap & Kontrol Seluruh Perubahan (`Admin: Site Engineer Change History`)
Seluruh hasil pengajuan dan keputusan lintas proyek terekam di menu **Admin → Site Engineer**. Status setiap CR otomatis berubah menjadi **`PENDING`**, **`APPROVED`**, atau **`REJECTED`**.

![Change History Lintas Proyek di Admin](assets/panduan/13-admin-site-engineer.png)

### Tahap 10 — Menyimpan Pembelajaran Proyek (`Knowledge Base`)
Pelajaran penting, standar kerja, dan referensi BIM disimpan di **Knowledge Base** agar bisa dipakai kembali pada proyek berikutnya maupun rekomendasi otomatis di sistem.

![Knowledge Base Admin](assets/panduan/14-admin-knowledge-base.png)

---

## 3. Cara Membuka Web & Login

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

## 4. Panduan Site Engineer (`/site-engineer`)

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

### 4.1 Dashboard
![Dashboard Site Engineer](assets/panduan/03-se-dashboard.png)

Komponen yang ada di halaman ini:
- **4 Kartu Ringkasan (KPI):**
  - **Total Change:** jumlah semua Change Request.
  - **Open Change:** jumlah CR yang masih dalam proses / belum diputuskan.
  - **High Risk:** jumlah CR yang memiliki tingkat risiko tinggi.
  - **Closed Change:** jumlah CR yang sudah selesai diputuskan.
- **Recent Change Activities:** daftar singkat aktivitas perubahan terbaru agar Anda cepat tahu status terakhir tanpa membuka semua menu.

---

### 4.2 BIM & WBS Viewer
![BIM & WBS Viewer](assets/panduan/04-se-bim-viewer.png)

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

### 4.3 Mengajukan Perubahan Baru (`Change Request → New Change`)
![Form Input Change Request](assets/panduan/05-se-new-change.png)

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

### 4.4 Memantau & Mengubah CR
- **Open Change:** menampilkan semua CR yang masih berjalan atau menunggu persetujuan PM.
- **Closed Change:** menampilkan CR yang sudah selesai diputuskan (*Approved* / *Rejected*).
- **Change History:** arsip lengkap seluruh CR yang pernah diajukan beserta status dan riwayatnya.
- **Edit Change Request:** halaman untuk memperbaiki/melengkapi data CR yang masih bisa diedit, lengkap dengan informasi approval di bagian bawahnya.

---

## 5. Panduan Project Manager (`/project-manager`)

Halaman ini dipakai PM untuk **memantau kesehatan proyek**, **menyetujui/menolak pengajuan CR**, dan **membuat laporan akhir**.

### Menu Samping (Sidebar)
1. **01. Dashboard Monitoring**
2. **02. BIM & WBS Viewer**
3. **03. Review & Approval**
4. **04. Laporan Akhir Proyek**
5. **05. Knowledge Base**

---

### 5.1 Dashboard Monitoring (`01. Dashboard Monitoring`)
![Dashboard Monitoring PM](assets/panduan/07-pm-dashboard.png)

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

### 5.2 BIM & WBS Viewer (`02. BIM & WBS Viewer`)
Versi **Read-Only** untuk PM mengecek elemen yang terdampak sebelum menekan tombol setuju/tolak.
- Memiliki mode **Three.js** dan **Autodesk BIM** yang sama seperti milik Site Engineer.
- Dilengkapi **Navigasi WBS Bertingkat** dan **Detail Pemetaan WBS** untuk menelusuri struktur pekerjaan dari level atas ke sub-pekerjaan.

---

### 5.3 Review & Approval (`03. Review & Approval`)
![Antrean Review & Approval](assets/panduan/09-pm-review-approval.png)

![Detail Pengajuan & Form Approval](assets/panduan/09b-pm-approval-detail.png)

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

### 5.4 Laporan Akhir Proyek (`04. Laporan Akhir Proyek`)
Dipakai untuk menyusun dan mencetak laporan akhir proyek:
- **RACI & Pengesahan Laporan Dokumen:** tabel pembagian peran siapa yang bertanggung jawab/menyetujui laporan.
- **Draft Laporan Akhir Proyek:** ringkasan data historis perubahan, keputusan, dan *lesson learned* proyek yang siap dicetak (*Print Laporan Akhir Proyek*).

---

### 5.5 Knowledge Base (`05. Knowledge Base`)
Perpustakaan catatan proyek agar masalah yang sama tidak terulang di proyek berikutnya:
- **4 Kartu Ringkasan:** **Total Dokumen**, **Standardization**, **Lesson Learned**, dan **BIM Object**.
- **Tab Filter Kategori:** klik *Semua*, *Standardization*, *Lesson Learned*, atau *BIM Object* untuk menyaring daftar.
- **Direktori Pengetahuan:** tabel daftar dokumen; klik tombol **Lihat** untuk membaca isi lengkapnya dalam jendela detail (*modal*).

---

## 6. Panduan Administrator (`/admin`)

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

### 6.1 Dashboard
![Admin Dashboard](assets/panduan/11-admin-dashboard.png)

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

### 6.2 Project Management
Halaman khusus untuk melihat daftar **Semua Project**, memilih proyek tertentu, dan berpindah cepat ke detail/pemantauan proyek tersebut.

---

### 6.3 Site Engineer (`Site Engineer — Change History`)
![Site Engineer Change History di Admin](assets/panduan/13-admin-site-engineer.png)

Admin dapat melihat dan mengelola seluruh Change Request dari semua proyek:
- **4 Kartu Ringkasan:** *Total Change*, *Open Change*, *High Risk*, dan *Closed Change*.
- **Tab Filter Status:** *All*, *PENDING*, *APPROVED*, dan *REJECTED*.
- **Aksi Data Lengkap (CRUD):**
  - **Tambah Data Change Request**
  - **👁️ Lihat** — membuka detail lengkap CR.
  - **✏️ Edit** — mengubah data CR.
  - **🗑️ Hapus** — menghapus data CR (ada jendela konfirmasi terlebih dahulu).

---

### 6.4 WBS Mapping
Berisi **BIM & WBS Viewer** (mode **Three.js** dan **Autodesk BIM**), **Navigasi WBS Bertingkat**, dan **Detail Pemetaan WBS** untuk mengecek hubungan antara elemen 3D dengan struktur pekerjaan.

---

### 6.5 Knowledge Base
![Knowledge Base Admin](assets/panduan/14-admin-knowledge-base.png)

Sama seperti di PM, tetapi Admin memiliki hak kelola penuh:
- **4 Kartu Ringkasan:** *Total Dokumen*, *Standardization*, *Lesson Learned*, dan *BIM Object*.
- **Tab Filter:** *All*, *Standardization*, *Lesson Learned*, *BIM Object*.
- **Aksi Data Lengkap:** **Tambah Dokumen Knowledge Base**, **Lihat**, **Edit**, dan **Hapus** (dengan konfirmasi).

---

### 6.6 User Management
![User Management Admin](assets/panduan/12-admin-user-management.png)

Tempat mengatur siapa saja yang boleh masuk ke web dan proyek mana yang mereka pegang:
- **👥 User Registry:** daftar seluruh akun pengguna beserta perannya (Admin, Project Manager, Site Engineer) untuk menambah, mengubah, atau mengelola akun.
- **🗂️ Project Assignments:** mengatur penugasan pengguna ke proyek tertentu agar setiap PM dan Site Engineer hanya bekerja pada proyek yang menjadi tanggung jawabnya.

---

### 6.7 Reports
Sama seperti fitur laporan di Project Manager, berisi:
- **RACI & Pengesahan Laporan Dokumen**
- **Draft Laporan Akhir Proyek** (siap ditinjau dan dicetak).

---

## 7. Contoh Skenario Pemakaian Nyata (Singkat)

1. **Admin** memastikan proyek sudah terdaftar di *Project Data Registry* dan akun SE/PM sudah di-*assign* ke proyek di *User Management*.
2. **Site Engineer** login → buka *BIM & WBS Viewer* → klik elemen yang bermasalah → klik **Ajukan CR untuk Elemen Ini**.
3. **Site Engineer** melengkapi 7 bagian form *New Change* + unggah foto/PDF → klik **Submit Change Request**.
4. **Project Manager** login → cek kartu *Pending Approval* → buka **03. Review & Approval** → klik **Tinjau Detail** → baca rekomendasi *AI Recommendation Engine* → pilih **Approved** atau **Rejected** + isi catatan → klik **Sahkan Keputusan Perubahan**.
5. **Site Engineer** mengecek status terbaru di *Open Change* / *Closed Change* / *Change History*.
6. **PM / Admin** mengecek pelajaran yang terekam di **Knowledge Base** dan mencetak **Laporan Akhir Proyek**.

---

## 8. Tips & Pemecahan Masalah Sederhana

| Kendala | Penyebab Umum | Cara Mengatasi |
| :--- | :--- | :--- |
| Web tidak bisa dibuka (`proyek-bu-widya.test`) | Laragon belum dijalankan | Buka Laragon → klik **Start All** (pastikan Apache & MySQL hijau). |
| Perubahan tampilan belum muncul | Cache browser atau file Laragon belum ter-update | Tekan `Ctrl + F5` (*hard refresh*) di browser. Jika Anda mengedit file di folder VS Code, pastikan folder `C:\laragon\www\Proyek-Bu-Widya` juga sudah disinkronkan. |
| Data tidak muncul / login gagal | Database MySQL belum diimpor atau belum dimigrasi | Pastikan database `db_data_proyek` sudah aktif di MySQL dan file SQL di folder `backend/` (`data_proyek.sql`, `schema_strengthening.sql`, `sql_migration_bim_models.sql`) sudah dijalankan jika dibutuhkan. |
| Model **Autodesk BIM** tidak tampil | Tidak ada koneksi internet atau iframe diblokir browser | Pastikan internet aktif, atau klik tombol **↗ Autodesk Viewer** untuk membuka model resmi di tab baru. Gunakan mode **Three.js** untuk pemakaian lokal/offline. |
| File bukti gagal diunggah | Ukuran file terlalu besar atau format tidak didukung | Gunakan file gambar atau PDF, lalu klik **Validasi ukuran file** sebelum menekan **Submit Change Request**. |

---

## 9. Bahan-Bahan Pembuatan Web

Berikut "bahan" utama yang dipakai untuk membangun web **WYLCORE**, dijelaskan dengan bahasa sederhana:

| Bagian | Bahan / Teknologi | Fungsinya Secara Sederhana |
| :--- | :--- | :--- |
| **Tampilan Halaman (Frontend)** | **HTML, CSS, dan JavaScript** | Membentuk halaman web (`index`, `login`, `site-engineer`, `project-manager`, `admin`), mengatur warna/tata letak, dan membuat tombol, filter, tabel, serta formulir bisa diklik dan bereaksi langsung. |
| **Grafik & Visual Data** | **Chart.js** | Menampilkan grafik batang, donat, tren bulanan, dan Kurva S pada dashboard Admin dan Project Manager. |
| **Model 3D Interaktif Lokal** | **Three.js (r128)** | Menampilkan model 3D jembatan (Overpass & Underpass) langsung di browser agar elemen bisa diputar, diperbesar, disorot warnanya, dan diklik untuk mengambil `Object ID`. |
| **Model 3D Resmi (BIM Cloud)** | **Autodesk 360 / APS** | Menampilkan embed resmi model BIM **Overpass Lingkar Pekanbaru** dan **Underpass Betung Jambi** dari Autodesk Viewer. |
| **Pemilih Tanggal & Font** | **Flatpickr** & **Google Fonts (Poppins)** | Mempermudah input tanggal pada formulir Site Engineer serta mempercantik tampilan teks di halaman awal dan login. |
| **Otak Belakang Layar (Backend)** | **PHP** | Menangani proses login, sesi pengguna, simpan/ubah/hapus data, approval PM, *AI Recommendation Engine*, pencatatan *Lesson Learned*, dan penghubung ke database. |
| **Database (Penyimpanan Data)** | **MySQL / MariaDB** (`db_data_proyek`) | Menyimpan seluruh data proyek, akun user, penugasan proyek, Change Request, Kurva S, dan Knowledge Base secara permanen. |
| **Server & Pengatur URL** | **Apache (`mod_rewrite` / `.htaccess`)** | Menjalankan web dan PHP, menyembunyikan ekstensi `.html` pada alamat URL, serta memblokir akses langsung ke file backend sensitif. |
| **Alat Pengembangan Lokal** | **Laragon** | Paket software di komputer lokal yang langsung menyalakan Apache, PHP, dan MySQL sekaligus (`http://proyek-bu-widya.test/`). |
| **Pengelolaan Kode & Aset** | **Git & GitHub**, file media di `assets/`, serta **Python** (opsional) | Mencatat riwayat perubahan kode tim, menyimpan gambar/video/aset 3D, dan menjalankan skrip bantu verifikasi di folder `backend/tests/`. |

---

## 10. Timeline Pengembangan (Awal – Sekarang)

Ringkasan sederhana perjalanan pengembangan **WYLCORE** dari awal pembuatan sampai versi terbaru berdasarkan riwayat commit proyek:

| Tanggal | Yang Sedang Dikembangkan |
| :--- | :--- |
| **8 Mei 2026** | Pembuatan awal sistem login, halaman Project Manager, halaman Admin, penambahan password, dan rancangan awal WBS. |
| **11 Mei 2026** | Pembaruan halaman Site Engineer dan pemisahan formulir di workspace Site Engineer. |
| **18–19 Mei 2026** | Mulai membangun fondasi database SQL dan memisahkan kode PHP backend dari file HTML. |
| **21 Mei 2026** | Penyambungan lanjutan SQL & PHP serta perbaikan beberapa bug awal. |
| **5–8 Juni 2026** | Pemasukan desain frontend baru, pembaruan halaman Project Manager, dan penambahan bagian analisis risiko. |
| **9–12 Juni 2026** | Penggantian `home` menjadi `index`, pemolesan desain halaman login & form, penggabungan `admin.html`, serta penambahan fitur pengamanan (*safety features*). |
| **14–15 Juni 2026** | Pengembangan backend Site Engineer, fitur ubah data (*modify*), penyesuaian tipe data, dan pembaruan menu PM di Admin. |
| **18–20 Juni 2026** | Pembaruan halaman Admin, fitur gambar Knowledge Base, relasi CR & risiko, perbaikan pemetaan WBS, serta pengisian data SQL massal. |
| **22–30 Juni 2026** | Pengerjaan intensif backend Admin dan PHP hingga progres backend mencapai sekitar 90%. |
| **1–6 Juli 2026** | Penyempurnaan backend (93%–99%), pencadangan data (*backup*), sinkronisasi akhir, dan checkpoint revisi. |
| **9 Juli 2026** | Pergantian/penyesuaian database dan pembaruan lanjutan backend. |
| **16–18 Juli 2026** | Penambahan fitur **BIM Viewer** & integrasi WBS Change Management, penyesuaian tampilan HP (*mobile responsive*), dan pembaruan logo. |
| **20–21 Juli 2026** | Perapihan struktur file (*decluttering*), pembuatan aset gambar, dan penambahan diagram dokumentasi sistem. |
| **27–28 Juli 2026** | Revisi setelah evaluasi, penyesuaian gaya CSS, dan penggabungan hasil revisi ke branch utama. |
| **22 Oktober 2026** | Pembaruan tampilan dashboard PM, kurasi Knowledge Management, implementasi blueprint form Change Request Site Engineer, dan verifikasi kontrak RQ1–RQ2. |
| **24–25 Oktober 2026** | Integrasi dua model 3D (**Overpass** & **Underpass**) secara inline baik untuk mode **Three.js** interaktif maupun embed resmi **Autodesk 360 Viewer**. |
| **26 Oktober 2026** | Implementasi data Kurva S **119 periode** dan **15 titik keterangan milestone** berdasarkan dokumen jadwal resmi. |
| **26 Desember 2026** | Penggabungan aset Three.js modular dengan Autodesk 360 Viewer serta penyuntikan data model BIM, elemen, dan placeholder Kurva S `PRJ-002` ke file SQL. |
| **27 Desember 2026** | Pemulihan tabel dampak di Site Engineer, perbaikan error modal (*null crash*), serta penyempurnaan Kurva S dan Matriks Risiko di Project Manager. |
| **28 Desember 2026** | Pengujian terbaru, sinkronisasi panduan penggunaan lengkap beserta screenshot asli alur kerja web. |

---

## 11. Fitur Perbaikan & Hasil Verifikasi (2 Januari 2027)

Berikut ringkasan 7 perbaikan yang telah diterapkan langsung pada database, backend PHP, dan tampilan web WYLCORE beserta bukti screenshot dan hasil uji otomatis (`backend/tests/verify_revisi.php`: **14 PASS, 0 FAIL**):

### 11.1 Pembaruan WBS Otomatis Berversi & Perlindungan Baseline (PM)
- Saat CR disetujui (`APPROVED`) di `save_approval.php`, sistem otomatis membentuk **versi WBS baru** (`v1.0 → v1.1`, dst.) dalam transaksi yang sama.
- **Versi lama terlindungi** dengan status `SUPERSEDED`, *snapshot hash* SHA-256, dan **trigger database** (`WBS_VERSION_LOCKED`) yang menolak `UPDATE`/`DELETE`.
- **Cabang lain tetap utuh** (`CARRIED_FORWARD`) dan **duplikasi persetujuan dicegah** (`UNIQUE(source_change_id)` + *idempotent retry*).

![Riwayat Versi WBS & Perlindungan Baseline](assets/panduan/rev-pm-wbs-ver.png)

### 11.2 Pemisahan Keputusan CR, Penutupan CR, dan Validasi Pelajaran (PM)
- Relasi data dipertegas dengan `FOREIGN KEY` dan view `v_cr_knowledge_lifecycle`.
- Tiga tahap dipisahkan secara tegas:
  1. **Keputusan CR (`APPROVED`)** → hanya membuat dokumen **`DRAFT`**.
  2. **Penutupan CR (`CLOSED`)** → melalui verifikasi pelaksanaan lapangan terpisah (`cr_executions`).
  3. **Penerbitan Pelajaran (`PUBLISHED`)** → wajib lolos checklist pemeriksaan kurator 4 butir.
- Hanya dokumen **`PUBLISHED` / `VALIDATED`** yang dipakai kembali oleh rekomendasi proyek berikutnya.

![Siklus Keputusan, Penutupan CR, dan Penerbitan KB](assets/panduan/rev-pm-kb-lifecycle.png)

### 11.3 Waktu Pengambilan Keputusan vs Dampak Jadwal Proyek (CPM) & Manual vs Digital (PM)
- **Durasi Keputusan** (*berkas lengkap → keputusan sah*, dalam jam/hari) dipisahkan dari **dampak aktivitas** dan **dampak akhir proyek** (dihitung dari *Critical Path Method*: ES, EF, LS, LF, dan *Total Float*).
- Dilengkapi grafik perbandingan **Manual (336 jam)** vs **Digital WYLCORE (120,5 jam — hemat 64,1%)** pada kasus `CR-002`.

![Waktu Keputusan vs Dampak Jadwal CPM dan Manual vs Digital](assets/panduan/rev-pm-cpm.png)

### 11.4 Ilustrasi Jembatan Beton Pracetak untuk Paparan Lintas Bidang (PM)
- Tersedia **dua ilustrasi** di menu **04. Laporan Akhir Proyek** (siap unduh untuk slide):
  - **Diagram vektor berlabel (SVG):** [jembatan-pracetak-berlabel.svg](assets/jembatan-pracetak-berlabel.svg) — memuat kode WBS tiap komponen dan 6 urutan pelaksanaan utama.
  - **Ilustrasi isometrik realistis (JPG):** [jembatan-pracetak-ai.jpg](assets/jembatan-pracetak-ai.jpg).

![Ilustrasi Jembatan Beton Pracetak](assets/panduan/rev-pm-bridge-illus.png)

### 11.5 Knowledge Hub 6 Dimensi Manajemen Pengetahuan (Site Engineer)
- Menu baru **📚 Knowledge Hub** di sisi Site Engineer mengakomodasi seluruh dimensi KM: **Create/Capture** (*eksternalisasi*), **Store/Organize**, **Share** (*sosialisasi*), **Combine** (*kombinasi repository + KB*), **Apply/Reuse** (*internalisasi*), dan **Evaluate/Update**.

![Knowledge Hub 6 Dimensi Site Engineer](assets/panduan/rev-se-km-hub.png)

### 11.6 Penelusuran Cepat WBS & Risiko dengan Waktu & Relevansi (Admin → Site Engineer)
- Panel **Penelusuran Cepat WBS & Risiko** menyediakan penyaringan konteks (kata kunci, prefix WBS, kode risiko, tingkat risiko, status CR), skor relevansi per hasil, waktu pencarian (`ms`), *precision* (`%`), serta pencatatan otomatis ke `search_logs`.
- Uji pencarian `"aspal"`: **8,12 ms**, **1 hasil**, **relevansi 100%** (dibandingkan perkiraan ±18 menit manual).

![Penelusuran Cepat WBS & Risiko Admin](assets/panduan/rev-admin-search.png)

### 11.7 Subsistem Pencatatan Negosiasi & Berita Acara (Admin → Project Manager)
- Usulan subsistem diimplementasikan melalui tabel **`cr_negotiations`** (pihak terlibat, alternatif, biaya, waktu, kesepakatan, dan versi putaran) dan **`cr_minutes`** (nomor BA, peserta, ringkasan, versi, status `DRAFT → SIGNED → SUPERSEDED`, dan *hash* SHA-256).
- **Gerbang persetujuan:** CR berisiko tinggi (**risiko ≥ 8**) atau biaya besar (**≥ Rp 100.000.000**) **ditolak di-`APPROVED`** sampai memiliki Berita Acara berstatus **`SIGNED`**.

![Subsistem Negosiasi dan Berita Acara Admin](assets/panduan/rev-admin-nego-ba.png)
