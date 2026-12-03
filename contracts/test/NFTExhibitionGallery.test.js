import { expect } from "chai";
import hre from "hardhat";

describe("NFTExhibitionGallery - Pengujian Proyek Akhir Blockchain", function () {
  let gallery;
  let owner, curator1, creator1, visitor1;

  beforeEach(async function () {
    [owner, curator1, creator1, visitor1] = await hre.ethers.getSigners();
    
    const NFTExhibitionGallery = await hre.ethers.getContractFactory("NFTExhibitionGallery");
    gallery = await NFTExhibitionGallery.deploy();
    await gallery.waitForDeployment();
  });

  // --- KELOMPOK UJI: ALUR BERHASIL (HAPPY PATH) ---
  
  it("1. [Alur Berhasil] Admin berhasil mendaftarkan alamat Kurator baru", async function () {
    await expect(gallery.setCuratorStatus(curator1.address, true))
      .to.emit(gallery, "CuratorUpdated")
      .withArgs(curator1.address, true);

    expect(await gallery.isCurator(curator1.address)).to.be.true;
  });

  it("2. [Alur Berhasil] Kreator berhasil mengajukan karya dengan CID IPFS valid", async function () {
    const tokenURI = "ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
    const category = "3D Illustration";

    await expect(gallery.connect(creator1).submitArtwork(tokenURI, category))
      .to.emit(gallery, "ArtworkSubmitted")
      .withArgs(1, creator1.address, tokenURI, category);

    const sub = await gallery.submissions(1);
    expect(sub.creator).to.equal(creator1.address);
    expect(sub.status).to.equal(0); // Enum Pending = 0
  });

  it("3. [Alur Berhasil] Kurator berhasil menyetujui karya dan mencetak NFT ke wallet Kreator", async function () {
    await gallery.setCuratorStatus(curator1.address, true);
    await gallery.connect(creator1).submitArtwork("ipfs://QmTestURI", "Photography");

    await expect(gallery.connect(curator1).approveAndMint(1))
      .to.emit(gallery, "ArtworkApprovedAndMinted")
      .withArgs(1, 1, creator1.address, curator1.address);

    expect(await gallery.ownerOf(1)).to.equal(creator1.address);
    expect(await gallery.tokenURI(1)).to.equal("ipfs://QmTestURI");
  });

  it("4. [Alur Berhasil] Kurator berhasil menolak pengajuan karya beserta alasannya", async function () {
    await gallery.setCuratorStatus(curator1.address, true);
    await gallery.connect(creator1).submitArtwork("ipfs://QmTestURI", "Video");

    await expect(gallery.connect(curator1).rejectArtwork(1, "Kualitas resolusi kurang memadai"))
      .to.emit(gallery, "ArtworkRejected")
      .withArgs(1, curator1.address, "Kualitas resolusi kurang memadai");

    const sub = await gallery.submissions(1);
    expect(sub.status).to.equal(2); // Enum Rejected = 2
    expect(sub.rejectionReason).to.equal("Kualitas resolusi kurang memadai");
  });

  // --- KELOMPOK UJI: KONTROL AKSES (ACCESS CONTROL) ---

  it("5. [Kontrol Akses] Pengguna biasa ditolak saat mencoba memanggil fungsi khusus Admin", async function () {
    await expect(
      gallery.connect(creator1).setCuratorStatus(visitor1.address, true)
    ).to.be.reverted; // Terproteksi Ownable OpenZeppelin
  });

  it("6. [Kontrol Akses] Pengguna biasa yang bukan kurator ditolak saat mencoba approve atau reject karya", async function () {
    await gallery.connect(creator1).submitArtwork("ipfs://QmTestURI", "Art");

    await expect(
      gallery.connect(visitor1).approveAndMint(1)
    ).to.be.revertedWith("Access denied: Not a registered curator or owner");

    await expect(
      gallery.connect(visitor1).rejectArtwork(1, "Alasan tolak")
    ).to.be.revertedWith("Access denied: Not a registered curator or owner");
  });

  // --- KELOMPOK UJI: INPUT TIDAK VALID (INVALID INPUT) ---

  it("7. [Input Tidak Valid] Pengajuan karya ditolak jika tokenURI atau kategori kosong", async function () {
    await expect(
      gallery.connect(creator1).submitArtwork("", "3D Art")
    ).to.be.revertedWith("Token URI cannot be empty");

    await expect(
      gallery.connect(creator1).submitArtwork("ipfs://QmTest", "")
    ).to.be.revertedWith("Category cannot be empty");
  });

  it("8. [Input Tidak Valid] Pendaftaran kurator ditolak jika menggunakan alamat nol (address(0))", async function () {
    const zeroAddress = "0x0000000000000000000000000000000000000000";
    await expect(
      gallery.setCuratorStatus(zeroAddress, true)
    ).to.be.revertedWith("Invalid curator address");
  });

  // --- KELOMPOK UJI: KASUS BATAS (EDGE CASES) ---

  it("9. [Kasus Batas] Pengajuan karya ditolak ketika periode pengajuan ditutup oleh Admin", async function () {
    await gallery.setSubmissionOpen(false); // Tutup periode

    await expect(
      gallery.connect(creator1).submitArtwork("ipfs://QmTest", "Art")
    ).to.be.revertedWith("Submission period is currently closed");
  });

  it("10. [Kasus Batas] Kurator ditolak saat mencoba memproses ID submission yang tidak ada", async function () {
    await gallery.setCuratorStatus(curator1.address, true);

    await expect(
      gallery.connect(curator1).approveAndMint(99)
    ).to.be.revertedWith("Submission does not exist");
  });

  // --- KELOMPOK UJI: TINDAKAN BERULANG (DUPLICATE ACTIONS) ---

  it("11. [Tindakan Berulang] Kurator ditolak saat mencoba approve karya yang sudah pernah di-approve sebelumnya", async function () {
    await gallery.setCuratorStatus(curator1.address, true);
    await gallery.connect(creator1).submitArtwork("ipfs://QmTest", "Art");
    
    await gallery.connect(curator1).approveAndMint(1); // Sukses pertama kali

    // Coba approve kedua kalinya pada ID 1 yang sudah berstatus Approved
    await expect(
      gallery.connect(curator1).approveAndMint(1)
    ).to.be.revertedWith("Submission is not in Pending status");
  });

  // --- KELOMPOK UJI: EVENT & STATE AKHIR ---

  it("12. [Event & State] Fungsi getAllApprovedArtworks hanya mengembalikan daftar karya yang berstatus Approved", async function () {
    await gallery.setCuratorStatus(curator1.address, true);
    
    // Submit 2 karya
    await gallery.connect(creator1).submitArtwork("ipfs://Karya1", "Art");
    await gallery.connect(creator1).submitArtwork("ipfs://Karya2", "Photo");

    // Karya 1 di-approve, Karya 2 di-reject
    await gallery.connect(curator1).approveAndMint(1);
    await gallery.connect(curator1).rejectArtwork(2, "Kurang sesuai tema");

    const approvedList = await gallery.getAllApprovedArtworks();
    expect(approvedList.length).to.equal(1);
    expect(approvedList[0].tokenURI).to.equal("ipfs://Karya1");
  });
});