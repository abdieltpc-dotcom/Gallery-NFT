# Panduan Demo Day — dApp Galeri NFT POLNES

## Alur presentasi (5–7 menit)

1. **Tujuan sistem** — Galeri untuk mengajukan karya digital, memberi kurasi, lalu mencetak karya yang disetujui sebagai NFT.
2. **Arsitektur** — Hardhat menyediakan blockchain lokal; kontrak Solidity menyimpan status pengajuan dan NFT; FastAPI menjalankan klasifikasi gambar; React dApp terhubung ke kontrak melalui MetaMask.
3. **Demo transaksi** — Hubungkan MetaMask ke Hardhat Local, ajukan karya dengan kategori dan URI metadata IPFS, konfirmasi transaksi; tampilkan status `Pending` pada panel kurator; setujui dan konfirmasi transaksi; tunjukkan NFT yang disetujui muncul di galeri.
4. **Demo AI (opsional)** — Unggah gambar pada halaman Pengelolaan untuk melihat kategori dan confidence CNN serta draf deskripsi. Draf deskripsi saat ini hanya ditampilkan di UI; belum disimpan ke metadata NFT.
5. **Penutup** — Tunjukkan hasil pengujian kontrak dan jelaskan batasan versi progres di bawah.

## Menjalankan demo lokal

Gunakan empat terminal dari direktori proyek. Dependensi Node dan Python harus sudah tersedia.

### Terminal 1 — Hardhat node

```powershell
Set-Location .\contracts
npx hardhat node
```

Biarkan proses berjalan. Node memakai chain ID `31337` dan mencetak akun pengujian lokal.

### Terminal 2 — Deploy kontrak

```powershell
Set-Location .\contracts
npx hardhat run scripts/deploy.js --network localhost
```

Frontend saat ini dikonfigurasi untuk alamat deployment pertama Hardhat lokal (`0x5FbDB2315678afecb367f032d93F642f64180aa3`). Jika deployment memakai akun/nonce berbeda, sesuaikan alamat di `contracts/frontend/src/utils/contractConfig.js`.

### Terminal 3 — API AI

```powershell
Set-Location .\ai_backend
python app.py
```

API berjalan pada `http://127.0.0.1:8000`. Endpoint pemeriksaan dasar: `http://127.0.0.1:8000/`. Model CNN dan dependensi TensorFlow harus tersedia. Prediksi gambar juga memanggil Gemini. Sebelum menjalankan server, masukkan kredensial yang sudah dirotasi ke environment PowerShell (`$env:GEMINI_API_KEY = "<API_KEY>"`); jangan simpan nilainya di repo atau rekaman. Jika tidak disetel, klasifikasi CNN tetap berjalan tetapi deskripsi Gemini menggunakan teks cadangan.

### Terminal 4 — dApp

```powershell
Set-Location .\contracts\frontend
npm run dev
```

Buka URL Vite yang ditampilkan (default `http://localhost:3000`). Hubungkan MetaMask ke Hardhat Local (`http://127.0.0.1:8545`, chain ID `31337`) dan gunakan hanya akun pengujian dari node Hardhat. Akun deployment menjadi owner dan dapat mengajukan sekaligus menyetujui karya.

## Catatan capaian dan batasan progres

- **Terverifikasi:** 12 pengujian kontrak lulus, mencakup submit, persetujuan dan mint, penolakan, kontrol akses, validasi input, periode pengajuan, serta daftar karya approved.
- **Terverifikasi:** build dan lint frontend berhasil.
- **Tersedia di kontrak dan UI:** koneksi MetaMask, kirim pengajuan, panel antrean kurator, persetujuan/mint, dan tampilan galeri.
- **Tersedia di backend/UI:** unggah gambar untuk klasifikasi CNN dan draf deskripsi Gemini.
- **Belum terintegrasi:** unggah/pinning gambar dan metadata ke IPFS; UI meminta URI IPFS dimasukkan manual. Draf AI belum dimasukkan ke metadata/token URI.
- **Belum tersedia pada panel kurator UI:** aksi penolakan (fungsi kontrak dan pengujiannya tersedia).
- **Catatan demo:** alamat kontrak frontend ditetapkan untuk deployment Hardhat lokal pertama. Backend perlu kredensial Gemini yang valid untuk menunjukkan deskripsi LLM; jangan gunakan atau tampilkan kredensial produksi saat demo.
- **Sebelum presentasi publik:** kredensial Gemini sebelumnya tertanam di source. Kredensial tersebut sudah dihapus dari source; rotasi/nonaktifkan kredensial lama di penyedia API sebelum demo.

Jangan gunakan private key wallet sungguhan pada Hardhat lokal. Akun Hardhat hanya untuk pengujian dan tidak memiliki nilai pada jaringan publik.
