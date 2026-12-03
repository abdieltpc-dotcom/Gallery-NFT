// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title NFTExhibitionGallery
 * @author Tim Proyek Akhir Blockchain - D4 Teknik Informatika Multimedia POLNES
 * @notice Smart contract untuk pengajuan, kurasi, dan minting NFT pameran galeri mahasiswa
 */
contract NFTExhibitionGallery is ERC721URIStorage, Ownable {
    
    enum SubmissionStatus { Pending, Approved, Rejected }

    struct ArtworkSubmission {
        uint256 submissionId;
        uint256 tokenId;
        address creator;
        address curator;
        string tokenURI;
        string category;
        SubmissionStatus status;
        string rejectionReason;
        uint256 submittedAt;
    }

    uint256 private _submissionIds;
    uint256 private _tokenIds;
    bool public isSubmissionOpen;

    mapping(address => bool) public isCurator;
    mapping(uint256 => ArtworkSubmission) public submissions;

    event CuratorUpdated(address indexed curator, bool isActive);
    event SubmissionStatusChanged(bool isOpen);
    event ArtworkSubmitted(uint256 indexed submissionId, address indexed creator, string tokenURI, string category);
    event ArtworkApprovedAndMinted(uint256 indexed submissionId, uint256 indexed tokenId, address indexed creator, address curator);
    event ArtworkRejected(uint256 indexed submissionId, address indexed curator, string reason);

    modifier onlyCurator() {
        require(isCurator[msg.sender] || msg.sender == owner(), "Access denied: Not a registered curator or owner");
        _;
    }

    constructor() ERC721("TIM Exhibition NFT", "TIMNFT") Ownable(msg.sender) {
        isSubmissionOpen = true;
    }

    function setCuratorStatus(address _curator, bool _isActive) external onlyOwner {
        require(_curator != address(0), "Invalid curator address");
        isCurator[_curator] = _isActive;
        emit CuratorUpdated(_curator, _isActive);
    }

    function setSubmissionOpen(bool _isOpen) external onlyOwner {
        isSubmissionOpen = _isOpen;
        emit SubmissionStatusChanged(_isOpen);
    }

    function submitArtwork(string calldata _tokenURI, string calldata _category) external returns (uint256) {
        require(isSubmissionOpen, "Submission period is currently closed");
        require(bytes(_tokenURI).length > 0, "Token URI cannot be empty");
        require(bytes(_category).length > 0, "Category cannot be empty");

        _submissionIds++;
        uint256 newSubmissionId = _submissionIds;

        submissions[newSubmissionId] = ArtworkSubmission({
            submissionId: newSubmissionId,
            tokenId: 0,
            creator: msg.sender,
            curator: address(0),
            tokenURI: _tokenURI,
            category: _category,
            status: SubmissionStatus.Pending,
            rejectionReason: "",
            submittedAt: block.timestamp
        });

        emit ArtworkSubmitted(newSubmissionId, msg.sender, _tokenURI, _category);
        return newSubmissionId;
    }

    function approveAndMint(uint256 _submissionId) external onlyCurator returns (uint256) {
        ArtworkSubmission storage sub = submissions[_submissionId];
        require(sub.submissionId == _submissionId, "Submission does not exist");
        require(sub.status == SubmissionStatus.Pending, "Submission is not in Pending status");

        _tokenIds++;
        uint256 newTokenId = _tokenIds;

        sub.tokenId = newTokenId;
        sub.curator = msg.sender;
        sub.status = SubmissionStatus.Approved;

        _safeMint(sub.creator, newTokenId);
        _setTokenURI(newTokenId, sub.tokenURI);

        emit ArtworkApprovedAndMinted(_submissionId, newTokenId, sub.creator, msg.sender);
        return newTokenId;
    }

    function rejectArtwork(uint256 _submissionId, string calldata _reason) external onlyCurator {
        ArtworkSubmission storage sub = submissions[_submissionId];
        require(sub.submissionId == _submissionId, "Submission does not exist");
        require(sub.status == SubmissionStatus.Pending, "Submission is not in Pending status");
        require(bytes(_reason).length > 0, "Rejection reason cannot be empty");

        sub.curator = msg.sender;
        sub.status = SubmissionStatus.Rejected;
        sub.rejectionReason = _reason;

        emit ArtworkRejected(_submissionId, msg.sender, _reason);
    }

    function getAllApprovedArtworks() external view returns (ArtworkSubmission[] memory) {
        uint256 totalApprovedCount = 0;
        
        for (uint256 i = 1; i <= _submissionIds; i++) {
            if (submissions[i].status == SubmissionStatus.Approved) {
                totalApprovedCount++;
            }
        }

        ArtworkSubmission[] memory approvedList = new ArtworkSubmission[](totalApprovedCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 1; i <= _submissionIds; i++) {
            if (submissions[i].status == SubmissionStatus.Approved) {
                approvedList[currentIndex] = submissions[i];
                currentIndex++;
            }
        }

        return approvedList;
    }
}