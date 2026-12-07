// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.39;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

contract DiplomaRegistry is AccessControl {
  bytes32 public constant INSTITUTION_ROLE = keccak256("INSTITUTION_ROLE");
  uint256 public constant MAX_METADATA_URI_BYTES = 512;

  enum VerificationStatus {
    NotFound,
    Valid,
    HashMismatch,
    Revoked,
    IssuerNotAuthorized
  }

  struct Diploma {
    bytes32 id;
    bytes32 diplomaHash;
    address issuer;
    uint256 issuedAt;
    bool revoked;
    string metadataURI;
  }

  mapping(bytes32 => Diploma) private diplomas;
  mapping(address => bytes32[]) private studentDiplomaIds;
  mapping(bytes32 => uint256) private diplomaRevokedAt;
  mapping(bytes32 => bytes32) private diplomaRevocationReasonCommitments;
  uint256 private diplomaNonce;

  event DiplomaIssued(bytes32 indexed diplomaId, address indexed issuer, uint256 issuedAt);
  event DiplomaRevoked(
    bytes32 indexed diplomaId,
    address indexed issuer,
    uint256 revokedAt,
    bytes32 reasonCommitment
  );

  constructor() {
    _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
  }

  function authorizeInstitution(address institution) external onlyRole(DEFAULT_ADMIN_ROLE) {
    require(institution != address(0), "DiplomaRegistry: institution is the zero address");
    require(!hasRole(INSTITUTION_ROLE, institution), "DiplomaRegistry: institution already authorized");

    _grantRole(INSTITUTION_ROLE, institution);
  }

  function revokeInstitution(address institution) external onlyRole(DEFAULT_ADMIN_ROLE) {
    require(institution != address(0), "DiplomaRegistry: institution is the zero address");
    require(hasRole(INSTITUTION_ROLE, institution), "DiplomaRegistry: institution is not authorized");

    _revokeRole(INSTITUTION_ROLE, institution);
  }

  function issueDiploma(
    address student,
    bytes32 diplomaHash,
    string memory metadataURI
  ) external onlyRole(INSTITUTION_ROLE) returns (bytes32 diplomaId) {
    require(student != address(0), "DiplomaRegistry: student is the zero address");
    require(diplomaHash != bytes32(0), "DiplomaRegistry: diploma hash is empty");
    require(
      bytes(metadataURI).length <= MAX_METADATA_URI_BYTES,
      "DiplomaRegistry: metadata URI is too long"
    );

    diplomaId = keccak256(abi.encode(address(this), block.chainid, ++diplomaNonce));
    require(
      diplomaId != bytes32(0) && diplomas[diplomaId].id == bytes32(0),
      "DiplomaRegistry: generated diploma ID is invalid or already used"
    );
    uint256 issuedAt = block.timestamp;

    diplomas[diplomaId] = Diploma({
      id: diplomaId,
      diplomaHash: diplomaHash,
      issuer: msg.sender,
      issuedAt: issuedAt,
      revoked: false,
      metadataURI: metadataURI
    });
    studentDiplomaIds[student].push(diplomaId);

    emit DiplomaIssued(diplomaId, msg.sender, issuedAt);
  }

  function verify(
    bytes32 diplomaId,
    bytes32 diplomaHash
  )
    external
    view
    returns (
      bool valid,
      address issuer,
      uint256 issuedAt,
      bool revoked,
      VerificationStatus status
    )
  {
    // Issuer authorization is checked at verification time; reauthorization restores validity unless revoked.
    Diploma storage diploma = diplomas[diplomaId];
    if (diploma.id == bytes32(0)) {
      return (false, address(0), 0, false, VerificationStatus.NotFound);
    }

    issuer = diploma.issuer;
    issuedAt = diploma.issuedAt;
    revoked = diploma.revoked;

    if (diploma.diplomaHash != diplomaHash) {
      return (false, issuer, issuedAt, revoked, VerificationStatus.HashMismatch);
    }
    if (revoked) {
      return (false, issuer, issuedAt, true, VerificationStatus.Revoked);
    }
    if (!hasRole(INSTITUTION_ROLE, issuer)) {
      return (false, issuer, issuedAt, false, VerificationStatus.IssuerNotAuthorized);
    }

    return (true, issuer, issuedAt, false, VerificationStatus.Valid);
  }

  function revokeDiploma(bytes32 diplomaId, bytes32 reasonCommitment) external onlyRole(INSTITUTION_ROLE) {
    Diploma storage diploma = diplomas[diplomaId];
    require(diploma.id != bytes32(0), "DiplomaRegistry: diploma does not exist");
    require(diploma.issuer == msg.sender, "DiplomaRegistry: caller is not the issuing institution");
    require(!diploma.revoked, "DiplomaRegistry: diploma is already revoked");
    require(reasonCommitment != bytes32(0), "DiplomaRegistry: reason commitment is empty");

    uint256 revokedAt = block.timestamp;
    diploma.revoked = true;
    diplomaRevokedAt[diplomaId] = revokedAt;
    diplomaRevocationReasonCommitments[diplomaId] = reasonCommitment;

    emit DiplomaRevoked(diplomaId, msg.sender, revokedAt, reasonCommitment);
  }

  function getRevocationDetails(
    bytes32 diplomaId
  ) external view returns (uint256 revokedAt, bytes32 reasonCommitment) {
    require(diplomas[diplomaId].id != bytes32(0), "DiplomaRegistry: diploma does not exist");
    require(diplomas[diplomaId].revoked, "DiplomaRegistry: diploma is not revoked");

    return (diplomaRevokedAt[diplomaId], diplomaRevocationReasonCommitments[diplomaId]);
  }

  function getDiplomaIdsByStudent(address student) external view returns (bytes32[] memory) {
    require(student != address(0), "DiplomaRegistry: student is the zero address");
    return studentDiplomaIds[student];
  }

  function getDiploma(bytes32 diplomaId) external view returns (Diploma memory) {
    Diploma memory diploma = diplomas[diplomaId];
    require(diploma.id != bytes32(0), "DiplomaRegistry: diploma does not exist");
    return diploma;
  }
}
