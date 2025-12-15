
# MASSIPA — Cloudflare Pages + Rumahweb API

## Struktur
- `/` (root) : Frontend (Cloudflare Pages)
- `/dashboard/` : Dashboard internal
- `/rumahweb_api/` : Backend PHP + MySQL (upload PDF & data)

## Deploy Frontend (Cloudflare Pages)
Upload semua file **kecuali** folder `rumahweb_api` ke repo GitHub, lalu deploy dengan:
- Framework preset: None
- Build command: (kosong)
- Build output directory: / (root)

## Deploy Backend (Rumahweb Hosting)
1. Masuk cPanel Rumahweb -> **MySQL Databases**
2. Buat:
   - Database
   - User database
   - Assign user ke database (ALL PRIVILEGES)
3. Edit `rumahweb_api/config.php`:
   - DB_NAME, DB_USER, DB_PASS
   - FRONTEND_ORIGIN = domain Cloudflare Pages kamu (mis: https://massipa.bulukumba.com)
   - API_BASE_URL = https://api.massipa.bulukumba.com
4. Upload folder `rumahweb_api` ke hosting (mis: `public_html/` pada subdomain `api`)
5. Jalankan SQL `rumahweb_api/install.sql` di phpMyAdmin
6. Pastikan folder upload ada: `rumahweb_api/uploads/aduan/`

## Akun awal (seed)
- Admin: `AdminMassipa` / `passwordadminmassipa`
- Operator: `OperatorMassipa` / `passwordoperatormassipa`
**Wajib diganti setelah instalasi** (buat SOP internal).

## Catatan keamanan
- Token login berlaku 24 jam (bisa diubah di `login.php`)
- Hapus PERKARA hanya bisa Admin (API enforce)
- PDF wajib dan maksimal 6 MB (frontend + backend enforce)

