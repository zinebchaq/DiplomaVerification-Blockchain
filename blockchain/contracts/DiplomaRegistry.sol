// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.39;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

contract DiplomaRegistry is AccessControl {
  bytes32 public constant INSTITUTION_ROLE = keccak256("INSTITUTION_ROLE");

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
  uint256 private diplomaNonce;

  event DiplomaIssued(bytes32 indexed diplomaId, address indexed issuer, uint256 issuedAt);

  constructor() {
    _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
  }

  function authorizeInstitution(address institution) external onlyRole(DEFAULT_ADMIN_ROLE) {
    require(institution != address(0), "DiplomaRegistry: institution is the zero address");
    require(!hasRole(INSTITUTION_ROLE, institution), "DiplomaRegistry: institution already authorized");

    _grantRole(INSTITUTION_ROLE, institution);
  }

  function issueDiploma(
    address student,
    bytes32 diplomaHash,
    string memory metadataURI
  ) external onlyRole(INSTITUTION_ROLE) returns (bytes32 diplomaId) {
    require(student != address(0), "DiplomaRegistry: student is the zero address");
    require(diplomaHash != bytes32(0), "DiplomaRegistry: diploma hash is empty");

    diplomaId = keccak256(abi.encode(address(this), block.chainid, ++diplomaNonce));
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
