# DMR ONE Business OS

DMR ONE ialah platform komersial DMR Telco untuk membantu usahawan mengurus pemasaran, prospek, jualan, POS, kewangan dan operasi dalam satu ekosistem. Sherwanis boleh bertindak sebagai rakan jualan, onboarding dan sokongan. YARCare disambungkan sebagai saluran program serta subsidi usahawan yang layak tanpa mencampurkan dana kebajikan dengan hasil komersial.

## Status

Asas produk menuju pelancaran 2027. Dashboard responsif, struktur modul, konfigurasi Firebase, Netlify, Docker dan CI telah disediakan. Data pada dashboard sekarang ialah data demonstrasi.

## Modul produk

- Pusat Kawalan CEO
- Marketing & Campaigns
- CRM, pipeline dan susulan WhatsApp
- AI Content Studio
- Commerce, POS dan vendor
- Finance, invois dan komisen
- People & HR
- YARCare Connect
- Firebase Authentication dan kawalan akses berasaskan peranan
- CRM prospek masa nyata dan pipeline jualan
- Marketing Campaigns dengan bajet serta status kempen
- AI Content Studio untuk brief, draf copywriting dan aliran kelulusan kandungan

## Peranan akses

`super_admin`, `org_admin`, `marketing`, `sales`, `finance`, `hr`, `yarcare` dan `auditor`. Identiti pengguna disimpan pada `platform_users/{uid}` dan akses organisasi pada `tenant_memberships/{uid}_{tenantId}`. Struktur ini mengekalkan skema multi-tenant yang telah tersedia dalam projek Firebase. Akaun Authentication tanpa kedua-dua rekod tersebut tidak diberikan akses.

## Pembangunan tempatan

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Firebase

1. Cipta projek Firebase berasingan untuk `development`, `staging` dan `production`.
2. Aktifkan Authentication dan Firestore.
3. Salin `.firebaserc.example` kepada `.firebaserc` dan isikan ID projek.
4. Tambah pemboleh ubah `VITE_FIREBASE_*` daripada `.env.example` ke persekitaran hosting.
5. Uji rules melalui Emulator Suite sebelum deploy.

Jangan commit akaun servis, token atau fail `.env`.

## Netlify

Sambungkan repositori ini kepada Netlify. Tetapan build dibaca secara automatik daripada `netlify.toml`: arahan `npm run build` dan direktori penerbitan `dist`.

## Docker

```bash
docker build -t dmrone-business-os .
docker run --rm -p 8080:8080 dmrone-business-os
```

## Seni bina data

Semua data operasi diletakkan di bawah `organizations/{orgId}` untuk pengasingan multi-organisasi. Pengguna mempunyai `orgId` dan peranan. Log audit hanya boleh ditulis oleh backend dipercayai, bukan terus daripada browser.

## Keselamatan sebelum Production

- Aktifkan MFA untuk akaun pentadbir.
- Simpan secrets hanya dalam Netlify/Firebase/GitHub Secrets.
- Gunakan Cloud Functions untuk kelulusan, audit log dan integrasi pembayaran.
- Lengkapkan ujian peranan, backup, pemulihan dan polisi privasi.
- Jangan gunakan data pelanggan sebenar dalam staging.
