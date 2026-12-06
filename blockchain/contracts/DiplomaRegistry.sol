// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.39;

contract DiplomaRegistry {
  struct Diploma {
    bytes32 id;
    bytes32 diplomaHash;
    address issuer;
    uint256 issuedAt;
    bool revoked;
    string metadataURI;
  }

  mapping(bytes32 => Diploma) private diplomas;
}
