export const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

export const CONTRACT_ABI = [
  "function submitArtwork(string calldata _tokenURI, string calldata _category) external returns (uint256)",
  "function approveAndMint(uint256 _submissionId) external returns (uint256)",
  "function rejectArtwork(uint256 _submissionId, string calldata _reason) external",
  "function getAllApprovedArtworks() external view returns (tuple(uint256 submissionId, uint256 tokenId, address creator, address curator, string tokenURI, string category, uint8 status, string rejectionReason, uint256 submittedAt)[])",
  "function submissions(uint256) external view returns (uint256 submissionId, uint256 tokenId, address creator, address curator, string tokenURI, string category, uint8 status, string rejectionReason, uint256 submittedAt)",
  "function owner() view returns (address)",
  "function isCurator(address) external view returns (bool)",
  "function setCuratorStatus(address _curator, bool _isActive) external"
];