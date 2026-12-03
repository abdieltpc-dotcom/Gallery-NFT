import hre from "hardhat";

async function main() {
  const NFTExhibitionGallery = await hre.ethers.getContractFactory("NFTExhibitionGallery");
  console.log("Sedang mendengploy Smart Contract NFTExhibitionGallery...");
  
  const gallery = await NFTExhibitionGallery.deploy();
  await gallery.waitForDeployment();

  const address = await gallery.getAddress();
  console.log(`NFTExhibitionGallery berhasil di-deploy ke alamat: ${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});