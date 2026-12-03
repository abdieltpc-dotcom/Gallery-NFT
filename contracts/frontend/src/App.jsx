import { useEffect, useMemo, useState } from 'react';
import { ethers } from 'ethers';
import { CONTRACT_ADDRESS, CONTRACT_ABI } from './utils/contractConfig';
import './App.css';

const IPFS_GATEWAYS = [
  'https://ipfs.filebase.io/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
  'https://gateway.lighthouse.storage/ipfs/',
  'https://nftstorage.link/ipfs/',
  'https://dweb.link/ipfs/',
  'https://ipfs.io/ipfs/',
];

const IPFS_DEV_PROXIES = [
  '/ipfs-proxy/filebase/ipfs/',
  '/ipfs-proxy/pinata/ipfs/',
  '/ipfs-proxy/lighthouse/ipfs/',
  '/ipfs-proxy/nftstorage/ipfs/',
  '/ipfs-proxy/dweb/ipfs/',
  '/ipfs-proxy/ipfsio/ipfs/',
];

const HIDDEN_ARTWORKS_STORAGE_KEY = `polnes-hidden-artworks-${CONTRACT_ADDRESS.toLowerCase()}`;
const metadataImageCache = new Map();

function normalizeTokenUri(uri) {
  return (uri || '')
    .trim()
    .replace(/^["'<]+|[">']+$/g, '')
    .replace(/[<>]/g, '');
}

function getIpfsPath(uri) {
  const value = normalizeTokenUri(uri);
  if (!value) return null;

  const normalizePath = (path) => {
    const duplicatedCid = path.match(/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]+)\1(\/.*)?$/i);
    return duplicatedCid ? `${duplicatedCid[1]}${duplicatedCid[2] || ''}` : path;
  };

  if (value.toLowerCase().startsWith('ipfs://')) {
    return normalizePath(value.slice('ipfs://'.length).replace(/^ipfs\//i, ''));
  }

  const gatewayPath = value.match(/\/ipfs\/(.+)$/i);
  if (gatewayPath) return normalizePath(gatewayPath[1]);

  const rawCid = value.match(/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]+)(\/.*)?$/i);
  return rawCid ? normalizePath(`${rawCid[1]}${rawCid[2] || ''}`) : null;
}

function getUriCandidates(uri) {
  const value = normalizeTokenUri(uri);
  if (!value) return [];

  const path = getIpfsPath(value);
  if (!path) return [value];

  if (import.meta.env.DEV) {
    return IPFS_DEV_PROXIES.map((gateway) => `${gateway}${path}`);
  }

  const gateways = IPFS_GATEWAYS.map((gateway) => `${gateway}${path}`);
  if (/^https?:\/\//i.test(value)) gateways.unshift(value);
  return [...new Set(gateways)];
}

function isDirectImageUri(uri) {
  return /^(data:image\/|blob:)/i.test(uri) ||
    /\.(avif|gif|jpe?g|png|svg|webp)(?:[?#].*)?$/i.test(uri);
}

function getMetadataImage(metadata) {
  const image = metadata?.image
    || metadata?.image_url
    || metadata?.properties?.image
    || metadata?.properties?.files?.find((file) => file.type?.startsWith('image/'))?.uri;

  if (typeof image === 'string') return image;
  if (typeof image?.uri === 'string') return image.uri;
  if (typeof image?.url === 'string') return image.url;
  if (typeof image?.['/'] === 'string') return image['/'];
  return '';
}

function getArtworkImageCandidates(tokenURI) {
  const normalizedTokenURI = normalizeTokenUri(tokenURI);
  if (metadataImageCache.has(normalizedTokenURI)) return metadataImageCache.get(normalizedTokenURI);

  const candidatesPromise = (async () => {
    const tokenCandidates = getUriCandidates(normalizedTokenURI);
    if (!tokenCandidates.length) return [];

    if (isDirectImageUri(normalizedTokenURI)) return tokenCandidates;

    for (const metadataUrl of tokenCandidates) {
      try {
        const response = await fetch(metadataUrl, {
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) continue;

        const contentType = response.headers.get('content-type')?.toLowerCase() || '';
        if (contentType.startsWith('image/')) return [metadataUrl];

        const metadata = await response.json();
        const imageUri = getMetadataImage(metadata);
        if (typeof imageUri !== 'string' || !imageUri.trim()) continue;

        const imageCandidates = getUriCandidates(imageUri);
        if (imageCandidates.length) return imageCandidates;
      } catch {
        // Lanjutkan ke gateway berikutnya jika gagal
      }
    }

    return getIpfsPath(normalizedTokenURI) ? tokenCandidates : [];
  })();

  metadataImageCache.set(normalizedTokenURI, candidatesPromise);
  if (metadataImageCache.size > 200) {
    metadataImageCache.delete(metadataImageCache.keys().next().value);
  }
  return candidatesPromise;
}

function ArtworkImage({ tokenURI, category, edition, variant = 'card' }) {
  const [imageCandidates, setImageCandidates] = useState([]);
  const [imageIndex, setImageIndex] = useState(0);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;

    const loadArtworkImage = async () => {
      setImageCandidates([]);
      setImageIndex(0);
      setStatus('loading');

      const candidates = await getArtworkImageCandidates(tokenURI);
      if (!active) return;

      setImageCandidates(candidates);
      setStatus(candidates.length ? 'loading-image' : 'unavailable');
    };

    loadArtworkImage();
    return () => {
      active = false;
    };
  }, [tokenURI]);

  const handleImageError = () => {
    if (imageIndex + 1 < imageCandidates.length) {
      setImageIndex((index) => index + 1);
    } else {
      setStatus('unavailable');
    }
  };

  return (
    <>
      {status !== 'unavailable' && imageCandidates[imageIndex] && (
        <img
          key={imageCandidates[imageIndex]}
          className="artwork-image-element"
          src={imageCandidates[imageIndex]}
          alt={`Karya NFT kategori ${category}`}
          loading="lazy"
          onLoad={() => setStatus('ready')}
          onError={handleImageError}
        />
      )}
      {status !== 'ready' && (
        <span className={`preview-status preview-status-${status}`} role="status">
          {status === 'loading' || status === 'loading-image'
            ? 'Memuat preview karya…'
            : 'Preview tidak tersedia'}
        </span>
      )}
      {variant !== 'hero' && (
        <>
          <span className="preview-label">POLNES / DIGITAL ART</span>
          <span className="preview-edition">ED. {String(edition).padStart(2, '0')}</span>
        </>
      )}
    </>
  );
}

export default function App() {
  const [account, setAccount] = useState(null);
  const [contract, setContract] = useState(null);
  const [canManageGallery, setCanManageGallery] = useState(false);
  const [isConnectingWallet, setIsConnectingWallet] = useState(false);
  const [walletMessage, setWalletMessage] = useState('');
  const [activePage, setActivePage] = useState(() => (
    window.location.hash === '#submit' || window.location.hash === '#management'
      ? 'management'
      : 'gallery'
  ));
  const [tokenURI, setTokenURI] = useState('');
  const [category, setCategory] = useState('');
  const [approvedArtworks, setApprovedArtworks] = useState([]);
  const [hiddenArtworkIds, setHiddenArtworkIds] = useState(() => {
    try {
      const savedIds = JSON.parse(localStorage.getItem(HIDDEN_ARTWORKS_STORAGE_KEY) || '[]');
      return Array.isArray(savedIds) && savedIds.every((id) => typeof id === 'string') ? savedIds : [];
    } catch (error) {
      console.error('Gagal membaca daftar karya tersembunyi:', error);
      return [];
    }
  });
  const [showHiddenArtworks, setShowHiddenArtworks] = useState(false);
  const [pendingArtworks, setPendingArtworks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [gallerySearch, setGallerySearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('Semua');

  // State untuk Integrasi AI Backend
  const [aiDescription, setAiDescription] = useState('');
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [confidenceScore, setConfidenceScore] = useState(null);

  useEffect(() => {
    if (!window.ethereum?.on) return undefined;

    const resetWallet = () => {
      setAccount(null);
      setContract(null);
      setCanManageGallery(false);
      setWalletMessage('Akun atau jaringan wallet berubah. Hubungkan wallet kembali.');
    };

    window.ethereum.on('accountsChanged', resetWallet);
    window.ethereum.on('chainChanged', resetWallet);

    return () => {
      window.ethereum.removeListener?.('accountsChanged', resetWallet);
      window.ethereum.removeListener?.('chainChanged', resetWallet);
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(
        window.location.hash === '#submit' || window.location.hash === '#management'
          ? 'management'
          : 'gallery',
      );
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const visibleArtworks = useMemo(
    () => approvedArtworks.filter((art) => !hiddenArtworkIds.includes(art.tokenId.toString())),
    [approvedArtworks, hiddenArtworkIds],
  );
  const hiddenArtworks = useMemo(
    () => approvedArtworks.filter((art) => hiddenArtworkIds.includes(art.tokenId.toString())),
    [approvedArtworks, hiddenArtworkIds],
  );

  useEffect(() => {
    if (visibleArtworks.length < 2 || heroPaused) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const intervalId = window.setInterval(() => {
      setHeroSlide((current) => (current + 1) % visibleArtworks.length);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [visibleArtworks.length, heroPaused]);

  const showHeroSlide = (direction) => {
    setHeroSlide((current) => (
      (current + direction + visibleArtworks.length) % visibleArtworks.length
    ));
  };

  const galleryCategories = useMemo(
    () => [...new Set(visibleArtworks.map((art) => art.category))].sort((a, b) => a.localeCompare(b)),
    [visibleArtworks],
  );
  const filteredArtworks = useMemo(() => {
    const searchTerm = gallerySearch.trim().toLowerCase();
    return visibleArtworks.filter((art) => {
      const matchesCategory = activeCategory === 'Semua' || art.category === activeCategory;
      const searchableContent = [
        art.category,
        art.creator,
        art.tokenURI,
        art.tokenId.toString(),
      ].join(' ').toLowerCase();
      return matchesCategory && (!searchTerm || searchableContent.includes(searchTerm));
    });
  }, [activeCategory, gallerySearch, visibleArtworks]);

  // Koneksi ke MetaMask dengan Proteksi Chain ID Hardhat (31337)
  const connectWallet = async () => {
    if (!window.ethereum) {
      setWalletMessage('MetaMask tidak terdeteksi. Pasang atau aktifkan ekstensi MetaMask, lalu muat ulang halaman.');
      return;
    }

    setIsConnectingWallet(true);
    setWalletMessage('');

    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (!Array.isArray(accounts) || !accounts.length) {
        throw new Error('MetaMask tidak memberikan akun. Pilih akun lalu coba lagi.');
      }

      const requiredChainId = '0x7a69';
      const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
      if (currentChainId.toLowerCase() !== requiredChainId) {
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: requiredChainId }],
          });
        } catch (switchError) {
          if (switchError.code !== 4902) throw switchError;

          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: requiredChainId,
              chainName: 'Hardhat Local',
              nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
              rpcUrls: ['http://127.0.0.1:8545'],
            }],
          });
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: requiredChainId }],
          });
        }
      }

      const activeChainId = await window.ethereum.request({ method: 'eth_chainId' });
      if (activeChainId.toLowerCase() !== requiredChainId) {
        throw new Error('Pilih jaringan Hardhat Local (Chain ID 31337) di MetaMask untuk melanjutkan.');
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const code = await provider.getCode(CONTRACT_ADDRESS);
      if (code === '0x') {
        throw new Error('Kontrak galeri tidak ditemukan pada Hardhat Local. Jalankan node Hardhat dan deploy kontrak terlebih dahulu.');
      }

      const signer = await provider.getSigner();
      const userAddress = await signer.getAddress();
      const galleryContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const [ownerAddress, isCurator] = await Promise.all([
        galleryContract.owner(),
        galleryContract.isCurator(userAddress),
      ]);

      setAccount(userAddress);
      setContract(galleryContract);
      setCanManageGallery(
        ownerAddress.toLowerCase() === userAddress.toLowerCase() || isCurator,
      );
      await fetchAllData(galleryContract);
    } catch (error) {
      console.error('Gagal terhubung ke wallet:', error);
      if (error.code === 4001) {
        setWalletMessage('Permintaan koneksi dibatalkan di MetaMask.');
      } else if (error.code === -32002) {
        setWalletMessage('Permintaan MetaMask sedang terbuka. Selesaikan di jendela MetaMask terlebih dahulu.');
      } else {
        setWalletMessage(error.shortMessage || error.message || 'Koneksi wallet gagal. Periksa MetaMask dan jaringan Hardhat Local.');
      }
    } finally {
      setIsConnectingWallet(false);
    }
  };

  const saveHiddenArtworkIds = (nextIds) => {
    try {
      localStorage.setItem(HIDDEN_ARTWORKS_STORAGE_KEY, JSON.stringify(nextIds));
      setHiddenArtworkIds(nextIds);
      setHeroSlide(0);
    } catch (error) {
      console.error('Gagal menyimpan daftar karya tersembunyi:', error);
      alert('Perubahan tidak dapat disimpan di browser ini. Periksa pengaturan penyimpanan browser.');
    }
  };

  const hideArtwork = (art) => {
    if (!canManageGallery) return;
    if (!window.confirm(`Sembunyikan karya "${art.category}" dari galeri pada browser ini? NFT tetap tersimpan di blockchain.`)) return;

    const tokenId = art.tokenId.toString();
    saveHiddenArtworkIds([...new Set([...hiddenArtworkIds, tokenId])]);
  };

  const restoreArtwork = (art) => {
    if (!canManageGallery) return;
    const tokenId = art.tokenId.toString();
    saveHiddenArtworkIds(hiddenArtworkIds.filter((id) => id !== tokenId));
  };

  // Ambil Data Galeri & Pending secara Menyeluruh
  const fetchAllData = async (targetContract) => {
    try {
      const activeContract = targetContract || contract;
      if (!activeContract) return;
      
      const approved = await activeContract.getAllApprovedArtworks();
      setApprovedArtworks(approved);

      let pendingList = [];
      let i = 1;
      while (i <= 50) {
        try {
          const sub = await activeContract.submissions(i);
          if (!sub || sub.submissionId === 0n || sub.submissionId === 0) {
            i++;
            continue;
          }

          if (Number(sub.status) === 0) {
            pendingList.push(sub);
          }
          i++;
        } catch {
          break;
        }
      }
      setPendingArtworks(pendingList);
    } catch (error) {
      console.error("Gagal memuat data galeri:", error);
    }
  };

  // 🤖 Otomatisasi AI Backend (FastAPI port 8000)
  const handleImageUploadAndAI = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setIsLoadingAI(true);
    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const response = await fetch("http://127.0.0.1:8000/predict", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (data.status === "success") {
        setCategory(data.ai_prediction);
        setAiDescription(data.ai_description);
        setConfidenceScore(data.confidence_score);
      } else {
        alert("Gagal dari AI Backend: " + data.message);
      }
    } catch (error) {
      console.error("Kesalahan koneksi ke server AI:", error);
      alert("Pastikan server Python (Uvicorn) sedang aktif di port 8000!");
    } finally {
      setIsLoadingAI(false);
    }
  };

  // Kirim Pengajuan Karya (Kreator)
  const handleSubmission = async (e) => {
    e.preventDefault();
    if (!contract) return alert("Hubungkan wallet terlebih dahulu!");

    try {
      setLoading(true);
      const tx = await contract.submitArtwork(tokenURI, category);
      await tx.wait();
      alert("Karya berhasil diajukan ke Kurator!");
      
      setTokenURI('');
      setCategory('');
      setAiDescription('');
      setConfidenceScore(null);
      
      // Ambil ulang data agar Panel Kurator langsung ter-update
      await fetchAllData();
    } catch (error) {
      console.error("Gagal mengajukan karya:", error);
      alert("Terjadi kesalahan saat pengajuan.");
    } finally {
      setLoading(false);
    }
  };

  // Fungsi Kurator Menyetujui & Mint NFT
  const handleApprove = async (submissionId) => {
    if (!contract) return alert("Hubungkan wallet terlebih dahulu!");

    try {
      setLoading(true);
      const tx = await contract.approveAndMint(submissionId);
      await tx.wait();
      alert(`Submission #${submissionId.toString()} berhasil disetujui & di-mint!`);
      await fetchAllData();
    } catch (error) {
      console.error("Gagal menyetujui karya:", error);
      alert("Gagal menyetujui karya. Pastikan akun aktif adalah Kurator / Owner.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gallery-app min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500 selection:text-white">
      {/* Background Glowing Effects */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute top-20 right-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Header / Navbar */}
      <header className="gallery-header sticky top-0 z-50 backdrop-blur-md bg-slate-950/80 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <span className="text-white font-bold text-lg">P</span>
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                Galeri NFT Mahasiswa POLNES
              </h1>
              <p className="text-xs text-indigo-400 font-medium">D4 Teknik Informatika Multimedia</p>
            </div>
          </div>
          <nav className="gallery-nav" aria-label="Navigasi utama">
            <a href="#gallery" aria-current={activePage === 'gallery' ? 'page' : undefined}>Koleksi</a>
            <a href="#management" aria-current={activePage === 'management' ? 'page' : undefined}>Pengelolaan</a>
          </nav>
          <div className="wallet-controls">
            <button
              type="button"
              onClick={connectWallet}
              className={`wallet-button${account ? ' connected' : ''}`}
              disabled={isConnectingWallet}
              aria-busy={isConnectingWallet}
            >
              <span className="wallet-dot" />
              {isConnectingWallet
                ? 'Menghubungkan…'
                : account
                  ? `${account.substring(0, 6)}...${account.substring(38)}`
                  : 'Connect Wallet'}
              <span className="wallet-arrow" aria-hidden="true">{isConnectingWallet ? '…' : '↗'}</span>
            </button>
            {walletMessage && (
              <p className="wallet-message" role="alert">{walletMessage}</p>
            )}
          </div>
        </div>
      </header>

      <section className={`gallery-hero${activePage === 'management' ? ' page-hidden' : ''}`}>
        <div className="hero-copy">
          <p className="hero-kicker"><span /> GALERI KREATIF DIGITAL POLNES</p>
          <h2>Ruang bagi<br />ide yang <em>liar.</em></h2>
          <p className="hero-description">
            Karya digital mahasiswa, dirayakan dan diabadikan di blockchain. Temukan perspektif baru dari kreator masa depan.
          </p>
          <a className="hero-link" href="#gallery">Lihat galeri foto <span aria-hidden="true">↘</span></a>
          <div className="hero-caption"><span>01</span><i /> GALERI FOTO NFT MAHASISWA</div>
        </div>
        <div
          className={`hero-artwork${visibleArtworks.length ? ' has-slides' : ''}`}
          aria-label={visibleArtworks.length ? 'Slideshow foto NFT' : 'Galeri karya NFT'}
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
          onFocus={() => setHeroPaused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setHeroPaused(false);
          }}
        >
          {visibleArtworks.length > 0 && (
            <>
              {visibleArtworks.map((art, index) => (
                <div
                  className={`hero-slide${index === heroSlide % visibleArtworks.length ? ' is-active' : ''}`}
                  key={art.tokenId.toString()}
                  aria-hidden={index !== heroSlide % visibleArtworks.length}
                >
                  <div className="artwork-preview hero-slide-preview">
                    <ArtworkImage
                      tokenURI={art.tokenURI}
                      category={art.category}
                      edition={index + 1}
                      variant="hero"
                    />
                  </div>
                </div>
              ))}
              {visibleArtworks.length > 1 && (
                <div className="hero-slide-controls" aria-label="Kontrol slideshow">
                  <button type="button" onClick={() => showHeroSlide(-1)} aria-label="Foto sebelumnya">‹</button>
                  <div className="hero-slide-dots">
                    {visibleArtworks.map((art, index) => (
                      <button
                        type="button"
                        key={art.tokenId.toString()}
                        className={index === heroSlide % visibleArtworks.length ? 'is-active' : ''}
                        onClick={() => setHeroSlide(index)}
                        aria-label={`Tampilkan foto ${index + 1}`}
                        aria-current={index === heroSlide % visibleArtworks.length ? 'true' : undefined}
                      />
                    ))}
                  </div>
                  <button type="button" onClick={() => showHeroSlide(1)} aria-label="Foto berikutnya">›</button>
                </div>
              )}
            </>
          )}
          {visibleArtworks.length === 0 && (
            <div className="hero-empty-card">
              <div className="hero-empty-visual" aria-hidden="true">
                <span className="hero-empty-orbit" />
                <span className="hero-empty-star">✦</span>
                <span className="hero-empty-wordmark">POLNES<br />DIGITAL ART</span>
              </div>
              <div className="hero-empty-details">
                <p className="hero-empty-kicker">GALERI TERKURASI</p>
                <h3>Karya berikutnya bisa jadi milikmu.</h3>
                <p>Karya NFT yang disetujui kurator akan tampil di sini.</p>
                <a className="hero-empty-link" href="#management">
                  Ajukan karya <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className={`gallery-stats${activePage === 'management' ? ' page-hidden' : ''}`} aria-label="Statistik galeri">
        <div className="stat-item"><strong>{visibleArtworks.length.toString().padStart(2, '0')}</strong><span>KARYA TERKURASI</span></div>
        <span className="stat-divider" />
        <div className="stat-item"><strong>{pendingArtworks.length.toString().padStart(2, '0')}</strong><span>MENUNGGU KURASI</span></div>
        <span className="stat-divider" />
        <p>Setiap karya punya cerita.<br /><span>Ini tempat ceritamu dimulai.</span></p>
        <span className="stat-spark">✳</span>
      </section>

      {/* Main Content */}
      <main className={`gallery-main ${activePage === 'management' ? 'management-view' : 'gallery-view'} max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-3 gap-8`} id="gallery">
        <section className={`gallery-collection lg:col-span-2 space-y-6${activePage === 'management' ? ' page-hidden' : ''}`} aria-labelledby="gallery-title">
          <div className="collection-heading flex justify-between items-center bg-slate-900/40 p-4 rounded-2xl border border-slate-800/80 backdrop-blur-md">
            <div>
              <p className="collection-kicker">KURASI KARYA MAHASISWA</p>
              <h2 className="text-lg font-bold text-white tracking-wide" id="gallery-title">Galeri Foto NFT</h2>
              <p className="text-xs text-slate-400">Kumpulan karya foto digital mahasiswa POLNES yang telah dikurasi</p>
            </div>
            <span className="collection-count">{visibleArtworks.length.toString().padStart(2, '0')} KARYA</span>
            <button 
              onClick={() => fetchAllData()}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl text-xs font-semibold transition border border-slate-700/50 shadow-sm"
              aria-label="Perbarui daftar karya"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
              Perbarui Daftar
            </button>
          </div>

          <div className="gallery-toolbar">
            <div className="gallery-filters" role="group" aria-label="Filter kategori karya">
              <button
                type="button"
                className={activeCategory === 'Semua' ? 'is-active' : ''}
                aria-pressed={activeCategory === 'Semua'}
                onClick={() => setActiveCategory('Semua')}
              >
                Semua <span>{visibleArtworks.length}</span>
              </button>
              {galleryCategories.map((item) => {
                const count = visibleArtworks.filter((art) => art.category === item).length;
                return (
                  <button
                    type="button"
                    key={item}
                    className={activeCategory === item ? 'is-active' : ''}
                    aria-pressed={activeCategory === item}
                    onClick={() => setActiveCategory(item)}
                  >
                    {item} <span>{count}</span>
                  </button>
                );
              })}
            </div>
            <label className="gallery-search">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.2 4.2" />
              </svg>
              <input
                type="search"
                value={gallerySearch}
                onChange={(event) => setGallerySearch(event.target.value)}
                placeholder="Cari karya, kreator, atau token..."
                aria-label="Cari karya, kreator, atau token"
              />
              {gallerySearch && (
                <button type="button" onClick={() => setGallerySearch('')} aria-label="Hapus pencarian">
                  ×
                </button>
              )}
            </label>
            <p className="gallery-result-count" aria-live="polite">
              Menampilkan <strong>{filteredArtworks.length}</strong> dari {visibleArtworks.length} karya
            </p>
            {canManageGallery && hiddenArtworks.length > 0 && (
              <button
                type="button"
                className="hidden-artworks-toggle"
                aria-expanded={showHiddenArtworks}
                onClick={() => setShowHiddenArtworks((isOpen) => !isOpen)}
              >
                {showHiddenArtworks ? 'Tutup daftar tersembunyi' : `Kelola karya tersembunyi (${hiddenArtworks.length})`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {visibleArtworks.length === 0 ? (
              <div className="gallery-empty col-span-2 text-center py-16 bg-slate-900/40 border border-slate-800 rounded-3xl backdrop-blur-md">
                <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-500">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                </div>
                <p className="text-slate-400 font-medium text-sm">
                  {hiddenArtworks.length ? 'Semua karya sedang disembunyikan.' : 'Belum ada foto NFT di galeri.'}
                </p>
                <p className="text-slate-600 text-xs mt-1">
                  {hiddenArtworks.length
                    ? 'Pengelola dapat memulihkan karya dari daftar tersembunyi.'
                    : 'Karya yang sudah dikurasi akan ditampilkan di sini.'}
                </p>
                {hiddenArtworks.length > 0 && canManageGallery ? (
                  <button
                    type="button"
                    className="empty-gallery-link"
                    onClick={() => setShowHiddenArtworks(true)}
                  >
                    Kelola karya tersembunyi <span aria-hidden="true">↗</span>
                  </button>
                ) : (
                  <a className="empty-gallery-link" href="#management">Lihat panel pengelolaan <span aria-hidden="true">↘</span></a>
                )}
              </div>
            ) : filteredArtworks.length === 0 ? (
              <div className="gallery-empty gallery-no-results col-span-2 text-center py-16 bg-slate-900/40 border border-slate-800 rounded-3xl backdrop-blur-md">
                <div className="search-empty-icon" aria-hidden="true">⌕</div>
                <p className="text-slate-400 font-medium text-sm">Karya tidak ditemukan.</p>
                <p className="text-slate-600 text-xs mt-1">Coba kata kunci atau kategori yang berbeda.</p>
                <button
                  type="button"
                  className="empty-gallery-link"
                  onClick={() => {
                    setGallerySearch('');
                    setActiveCategory('Semua');
                  }}
                >
                  Tampilkan semua karya <span aria-hidden="true">↗</span>
                </button>
              </div>
            ) : (
              filteredArtworks.map((art) => {
                const edition = approvedArtworks.indexOf(art) + 1;
                return (
                <article key={art.tokenId.toString()} className="gallery-artwork group bg-slate-900/70 border border-slate-800/80 hover:border-indigo-500/50 p-5 rounded-3xl space-y-4 shadow-xl transition-all duration-300 hover:shadow-indigo-500/10 hover:-translate-y-1">
                  <div className="artwork-preview aspect-video w-full rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800/80 flex items-center justify-center overflow-hidden relative group-hover:border-indigo-500/30 transition">
                    <div className="artwork-scene">
                      <span className="scene-shape scene-shape-one" />
                      <span className="scene-shape scene-shape-two" />
                      <span className="scene-shape scene-shape-three" />
                    </div>
                    <ArtworkImage
                      tokenURI={art.tokenURI}
                      category={art.category}
                      edition={edition}
                    />
                  </div>
                  <div className="artwork-card-info">
                    <div className="artwork-card-heading">
                      <div>
                        <span className="artwork-card-kicker">KARYA DIGITAL · #{art.tokenId.toString()}</span>
                        <h3>{art.category}</h3>
                      </div>
                      <span className="artwork-card-arrow" aria-hidden="true">↗</span>
                    </div>
                    <div className="artwork-card-creator">
                      <span className="creator-avatar">{String(art.creator).slice(2, 4).toUpperCase()}</span>
                      <div>
                        <span className="creator-label">KREATOR</span>
                        <strong title={art.creator}>{`${art.creator.slice(0, 6)}...${art.creator.slice(-4)}`}</strong>
                      </div>
                      <div className="artwork-card-actions">
                        <span className="artwork-card-edition">EDISI {String(edition).padStart(2, '0')}</span>
                        {canManageGallery && (
                          <button
                            type="button"
                            className="artwork-hide-button"
                            onClick={() => hideArtwork(art)}
                            aria-label={`Sembunyikan karya ${art.category} dari galeri`}
                          >
                            <span aria-hidden="true">⊘</span> Sembunyikan
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="artwork-card-uri" title={art.tokenURI}>
                      {art.tokenURI.length > 48 ? `${art.tokenURI.slice(0, 25)}...${art.tokenURI.slice(-12)}` : art.tokenURI}
                    </p>
                  </div>
                </article>
                );
              })
            )}
          </div>
          {canManageGallery && showHiddenArtworks && hiddenArtworks.length > 0 && (
            <section className="hidden-artworks-panel" aria-labelledby="hidden-artworks-title">
              <div className="hidden-artworks-heading">
                <div>
                  <p>KURASI LOKAL · HANYA BROWSER INI</p>
                  <h3 id="hidden-artworks-title">Karya tersembunyi</h3>
                </div>
                <span>{hiddenArtworks.length} karya</span>
              </div>
              <div className="hidden-artworks-list">
                {hiddenArtworks.map((art) => (
                  <article className="hidden-artwork-row" key={art.tokenId.toString()}>
                    <div className="hidden-artwork-thumb">
                      <ArtworkImage tokenURI={art.tokenURI} category={art.category} edition={hiddenArtworks.indexOf(art) + 1} />
                    </div>
                    <div className="hidden-artwork-details">
                      <strong>{art.category}</strong>
                      <span>Token #{art.tokenId.toString()} · {`${art.creator.slice(0, 6)}...${art.creator.slice(-4)}`}</span>
                    </div>
                    <button
                      type="button"
                      className="artwork-restore-button"
                      onClick={() => restoreArtwork(art)}
                      aria-label={`Pulihkan karya ${art.category}`}
                    >
                      Pulihkan
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}
        </section>

        {/* Kolom Kiri: Form & Panel Kurator */}
        <div className={`gallery-sidebar space-y-8${activePage === 'gallery' ? ' page-hidden' : ''}`} id="management">
          <div className="management-heading">
            <p className="collection-kicker">KREATOR &amp; KURATOR</p>
            <h2>Pengelolaan Karya</h2>
            <p>Ajukan karya NFT atau tinjau antrean kurasi di halaman khusus ini.</p>
          </div>
          
          {/* Card Form Pengajuan dengan Integrasi AI */}
          <section className="gallery-panel submission-panel bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-6 rounded-3xl shadow-2xl relative overflow-hidden" id="submit">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl"></div>
            <h2 className="text-base font-bold mb-5 text-indigo-400 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
              Ajukan Karya NFT (AI-Powered)
            </h2>
            <form onSubmit={handleSubmission} className="space-y-4">
              
              {/* Input Upload Gambar untuk AI */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Unggah Gambar Karya (Analisis CNN & Gemini)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUploadAndAI}
                  className="w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer bg-slate-950/80 border border-slate-800 rounded-xl"
                />
              </div>

              {/* Status Loading AI */}
              {isLoadingAI && (
                <div className="p-3 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-300 text-xs animate-pulse text-center">
                  🤖 AI sedang menganalisis klasifikasi & meracik draf deskripsi...
                </div>
              )}

              {/* Confidence Score dari CNN */}
              {confidenceScore && (
                <p className="text-[11px] text-emerald-400 font-medium">
                  ✨ Terdeteksi CNN! Tingkat Keyakinan: {confidenceScore}%
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Metadata IPFS URI (CID)</label>
                <input
                  type="text"
                  placeholder="ipfs://bafybeid..."
                  value={tokenURI}
                  onChange={(e) => setTokenURI(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Kategori Karya (Otomatis oleh AI)</label>
                <input
                  type="text"
                  placeholder="Contoh: 3D_Animation / Illustration"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                  required
                />
              </div>

              {/* Preview Draf Deskripsi dari Gemini LLM */}
              {aiDescription && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">Draf Deskripsi Kurator (Gemini LLM)</label>
                  <textarea
                    rows="3"
                    value={aiDescription}
                    onChange={(e) => setAiDescription(e.target.value)}
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading || isLoadingAI}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold py-3 rounded-xl shadow-lg shadow-blue-600/25 transition-all disabled:opacity-50"
              >
                {loading ? "Mengirim Transaksi..." : "Kirim Pengajuan Karya"}
              </button>
            </form>
          </section>

          {/* Panel Kurator */}
          <section className="gallery-panel curator-panel bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-6 rounded-3xl shadow-2xl">
            <h2 className="text-base font-bold mb-4 text-amber-400 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
                Panel Kurator
              </span>
              <span className="text-xs bg-amber-500/10 text-amber-400 px-2.5 py-1 rounded-full font-semibold border border-amber-500/20">
                {pendingArtworks.length} Pending
              </span>
            </h2>

            {pendingArtworks.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-slate-800 rounded-2xl bg-slate-950/40">
                <p className="text-slate-500 text-xs italic">Tidak ada antrean karya pending saat ini.</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {pendingArtworks.map((art, idx) => (
                  <div key={idx} className="bg-slate-950 border border-slate-800/80 p-4 rounded-2xl flex justify-between items-center transition hover:border-slate-700">
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md">
                        Sub ID #{art.submissionId.toString()}
                      </span>
                      <p className="text-xs text-slate-400 truncate w-36 pt-1">URI: {art.tokenURI}</p>
                      <p className="text-[10px] text-slate-500 truncate w-36">Kategori: {art.category}</p>
                    </div>
                    <button
                      onClick={() => handleApprove(art.submissionId)}
                      disabled={loading}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs shadow-md shadow-amber-500/20 transition disabled:opacity-50"
                    >
                      Setujui
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>

      </main>
      <footer className="gallery-footer-modern">
        <div className="footer-container">
          <div className="footer-grid">
            
            {/* Column 1: Brand, MetaMask Badge & Contact Info */}
            <div className="footer-col footer-col-brand">
              <div className="footer-brand-header">
                <div className="footer-logo-icon">
                  <span className="footer-logo-dot"></span>
                </div>
                <h3 className="footer-brand-title">NFT Gallery</h3>
              </div>
              
              {/* MetaMask Integration Badge / Logo */}
              <div className="metamask-badge">
                <svg className="metamask-fox-logo" viewBox="0 0 318.6 315.9" width="30" height="30">
                  <path fill="#E2761B" stroke="#E2761B" strokeLinecap="round" strokeLinejoin="round" d="M274.1 35.5l-99.5 73.9L194 65.4l80.1-29.9z" />
                  <path fill="#E4761B" stroke="#E4761B" strokeLinecap="round" strokeLinejoin="round" d="M44.4 35.5l79.9 29.8 19.6 44.1L44.4 35.5z" />
                  <path fill="#E4761B" stroke="#E4761B" strokeLinecap="round" strokeLinejoin="round" d="M238.3 206.8l-28.5 43.4 56.6 15.6 16.3-55.3-44.4-3.7z" />
                  <path fill="#E4761B" stroke="#E4761B" strokeLinecap="round" strokeLinejoin="round" d="M37.3 210.6l16.2 55.2 56.6-15.6-28.4-43.4-44.4 3.8z" />
                  <path fill="#D7C1B3" stroke="#D7C1B3" strokeLinecap="round" strokeLinejoin="round" d="M109.9 138.6l-20.9 31.4 48.7 2.3-1.8-35.3-26-1.6z" />
                  <path fill="#D7C1B3" stroke="#D7C1B3" strokeLinecap="round" strokeLinejoin="round" d="M208.6 138.6l-26.1 1.7-1.7 35.3 48.7-2.3-20.9-34.7z" />
                  <path fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" d="M110.1 206.8l29.4-14.2-25.7-20.1-3.7 34.3z" />
                  <path fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" d="M179.1 192.6l29.4 14.2-3.7-34.3-25.7 20.1z" />
                  <path fill="#CD6116" stroke="#CD6116" strokeLinecap="round" strokeLinejoin="round" d="M88.9 170.1l23.5 36.7 4.1-34.4-27.6-2.3z" />
                  <path fill="#CD6116" stroke="#CD6116" strokeLinecap="round" strokeLinejoin="round" d="M202.1 172.4l4.1 34.4 23.5-36.7-27.6 2.3z" />
                  <path fill="#E4751F" stroke="#E4751F" strokeLinecap="round" strokeLinejoin="round" d="M84.7 138.6l25.2-34.2-38.9-8.4-13.6 42.6h27.3z" />
                  <path fill="#E4751F" stroke="#E4751F" strokeLinecap="round" strokeLinejoin="round" d="M233.9 138.6h27.3l-13.6-42.6-38.9 8.4 25.2 34.2z" />
                  <path fill="#F6851B" stroke="#F6851B" strokeLinecap="round" strokeLinejoin="round" d="M174.5 104.4l-15.2-39-15.2 39 15.2 26.6 15.2-26.6z" />
                  <path fill="#F6851B" stroke="#F6851B" strokeLinecap="round" strokeLinejoin="round" d="M233.9 138.6l-25.2-34.2-34.2 22.3 26.1 1.7 33.3 10.2z" />
                  <path fill="#F6851B" stroke="#F6851B" strokeLinecap="round" strokeLinejoin="round" d="M143.9 126.7l-34-22.3-25.2 34.2 33.3-10.2 25.9-1.7z" />
                  <path fill="#C0AD9E" stroke="#C0AD9E" strokeLinecap="round" strokeLinejoin="round" d="M139.5 192.6l-27.4 36.8 5.7 3.2 26.3-11.3 1.9-25.7-6.5-3z" />
                  <path fill="#C0AD9E" stroke="#C0AD9E" strokeLinecap="round" strokeLinejoin="round" d="M179.1 192.6l-6.5 3 1.9 25.7 26.3 11.3 5.7-3.2-27.4-36.8z" />
                  <path fill="#161616" stroke="#161616" strokeLinecap="round" strokeLinejoin="round" d="M174.5 221.3l-15.2-8.9-15.2 8.9 1.9 25.7 13.3 8.3 13.3-8.3 1.9-25.7z" />
                  <path fill="#763D16" stroke="#763D16" strokeLinecap="round" strokeLinejoin="round" d="M266.3 222.4l-16.3 55.3-28.5-43.4 44.8-11.9z" />
                  <path fill="#763D16" stroke="#763D16" strokeLinecap="round" strokeLinejoin="round" d="M96.9 234.3l-28.4 43.4-16.3-55.3 44.7 11.9z" />
                  <path fill="#F6851B" stroke="#F6851B" strokeLinecap="round" strokeLinejoin="round" d="M209.7 261.2l-26.3-11.3-13.3 8.3 28.5 43.4 11.1-40.4z" />
                  <path fill="#F6851B" stroke="#F6851B" strokeLinecap="round" strokeLinejoin="round" d="M148.5 258.2l-13.3-8.3-26.3 11.3 11.1 40.4 28.5-43.4z" />
                </svg>
                <div className="metamask-text">
                  <span>Supported by</span>
                  <strong>MetaMask Web3</strong>
                </div>
              </div>

              <ul className="footer-contact-list">
                <li>
                  <svg className="footer-contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  <span>+7 (495) 737-01-01</span>
                </li>
                <li>
                  <svg className="footer-contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                  <span>hello.me@nft.com</span>
                </li>
                <li>
                  <svg className="footer-contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                  </svg>
                  <span>18122 Collins Street West Victoria 8265 Australia</span>
                </li>
              </ul>
            </div>

            {/* Column 2: Explore */}
            <div className="footer-col">
              <h4 className="footer-col-title">Explore</h4>
              <ul className="footer-links">
                <li><a href="#gallery">My Account</a></li>
                <li><a href="#management">Pengelolaan Karya</a></li>
                <li><a href="#gallery">Privacy Policy</a></li>
                <li><a href="#gallery">FAQs</a></li>
              </ul>
            </div>

            {/* Column 3: Community (Marketplace skipped per user request) */}
            <div className="footer-col">
              <h4 className="footer-col-title">Community</h4>
              <ul className="footer-links">
                <li><a href="#gallery">Art</a></li>
                <li><a href="#gallery">Digital Art</a></li>
                <li><a href="#gallery">Photography</a></li>
                <li><a href="#gallery">Games</a></li>
                <li><a href="#gallery">Music</a></li>
              </ul>
            </div>

            {/* Column 4: Newsletter & Socials */}
            <div className="footer-col footer-col-newsletter">
              <h4 className="footer-col-title">Newsletter</h4>
              
              <form className="footer-newsletter-form" onSubmit={(e) => { e.preventDefault(); alert("Terima kasih telah berlangganan!"); }}>
                <input 
                  type="email" 
                  placeholder="Email address" 
                  className="footer-newsletter-input"
                  required 
                />
                <button type="submit" className="footer-newsletter-btn" aria-label="Submit email">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                </button>
              </form>

              <div className="footer-socials">
                <a href="#facebook" className="footer-social-icon" aria-label="Facebook">
                  <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95C18.05 21.45 22 17.19 22 12z"/></svg>
                </a>
                <a href="#instagram" className="footer-social-icon is-active-social" aria-label="Instagram">
                  <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                </a>
                <a href="#twitter" className="footer-social-icon" aria-label="Twitter">
                  <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/></svg>
                </a>
                <a href="#pinterest" className="footer-social-icon" aria-label="Pinterest">
                  <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0a12 12 0 0 0-4.37 23.17c-.07-.63-.13-1.6.03-2.29l1.1-4.66s-.28-.56-.28-1.39c0-1.3.75-2.27 1.7-2.27.8 0 1.19.6 1.19 1.32 0 .81-.51 2.01-.78 3.13-.22.94.47 1.71 1.4 1.71 1.68 0 2.97-1.77 2.97-4.33 0-2.26-1.63-3.84-3.95-3.84-2.69 0-4.27 2.02-4.27 4.1 0 .81.31 1.68.7 2.15a.3.3 0 0 1 .07.29c-.08.33-.26 1.05-.29 1.2-.05.2-.16.24-.37.15-1.38-.64-2.24-2.65-2.24-4.27 0-3.48 2.53-6.68 7.3-6.68 3.83 0 6.81 2.73 6.81 6.38 0 3.81-2.4 6.87-5.73 6.87-1.12 0-2.17-.58-2.53-1.27l-.69 2.63c-.25.96-.92 2.16-1.37 2.9A11.98 11.98 0 0 0 12 24c6.63 0 12-5.37 12-12S18.63 0 12 0z"/></svg>
                </a>
              </div>
            </div>

          </div>

          {/* Sub-footer Copyright Bar */}
          <div className="footer-bottom-bar">
            <p>© Copyright 2021, Powered by WPDeveloper</p>
          </div>
        </div>
      </footer>
    </div>
  );
}