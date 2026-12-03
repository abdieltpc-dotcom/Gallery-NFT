import React from 'react';
import UploadNFTForm from './components/UploadNFT';

function App() {
  return (
    <div className="min-h-screen bg-gray-100 py-10">
      <header className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800">dApp Galeri NFT POLNES</h1>
        <p className="text-gray-600">Platform Kurasi Seni Digital Berbasis Blockchain dan Kecerdasan Buatan</p>
      </header>

      <main>
        {/* Menampilkan Form Upload dengan Integrasi AI */}
        <UploadNFTForm />
      </main>
    </div>
  );
}

export default App;