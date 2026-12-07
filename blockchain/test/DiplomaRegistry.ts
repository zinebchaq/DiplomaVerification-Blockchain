import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

const sha256 = (value: string) => ethers.sha256(ethers.toUtf8Bytes(value));

describe("DiplomaRegistry", function () {
  async function deployRegistry() {
    const [admin, institution, outsider, student] = await ethers.getSigners();
    const registry = await ethers.deployContract("DiplomaRegistry");

    return { registry, admin, institution, outsider, student };
  }

  it("allows only the admin to authorize an institution", async function () {
    const { registry, institution, outsider } = await deployRegistry();
    const adminRole = await registry.DEFAULT_ADMIN_ROLE();

    await expect(registry.connect(outsider).authorizeInstitution(institution.address))
      .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
      .withArgs(outsider.address, adminRole);

    await registry.authorizeInstitution(institution.address);

    expect(await registry.hasRole(await registry.INSTITUTION_ROLE(), institution.address)).to.equal(true);
  });

  it("rejects zero-address and duplicate institution authorizations", async function () {
    const { registry, institution } = await deployRegistry();

    await expect(registry.authorizeInstitution(ethers.ZeroAddress))
      .to.be.revertedWith("DiplomaRegistry: institution is the zero address");

    await registry.authorizeInstitution(institution.address);
    await expect(registry.authorizeInstitution(institution.address))
      .to.be.revertedWith("DiplomaRegistry: institution already authorized");
  });

  it("allows an authorized institution to issue and retrieve a diploma", async function () {
    const { registry, institution, student } = await deployRegistry();
    const diplomaHash = sha256("diploma-content");
    const metadataURI = "ipfs://opaque-metadata-reference";

    await registry.authorizeInstitution(institution.address);
    const diplomaId = await registry.connect(institution).issueDiploma.staticCall(
      student.address,
      diplomaHash,
      metadataURI,
    );
    const issueTx = await registry.connect(institution).issueDiploma(student.address, diplomaHash, metadataURI);
    const receipt = await issueTx.wait();

    if (receipt === null) {
      throw new Error("Diploma issuance transaction was not mined");
    }

    const block = await ethers.provider.getBlock(receipt.blockNumber);
    if (block === null) {
      throw new Error("Could not retrieve diploma issuance block");
    }

    await expect(issueTx)
      .to.emit(registry, "DiplomaIssued")
      .withArgs(diplomaId, institution.address, block.timestamp);

    const diploma = await registry.getDiploma(diplomaId);
    expect(diploma.id).to.equal(diplomaId);
    expect(diploma.diplomaHash).to.equal(diplomaHash);
    expect(diploma.issuer).to.equal(institution.address);
    expect(diploma.issuedAt).to.equal(BigInt(block.timestamp));
    expect(diploma.revoked).to.equal(false);
    expect(diploma.metadataURI).to.equal(metadataURI);
    expect(await registry.getDiplomaIdsByStudent(student.address)).to.deep.equal([diplomaId]);
  });

  it("generates a distinct identifier for every diploma", async function () {
    const { registry, institution, student } = await deployRegistry();

    await registry.authorizeInstitution(institution.address);
    await registry.connect(institution).issueDiploma(
      student.address,
      sha256("first-diploma"),
      "ipfs://first-metadata-reference",
    );
    await registry.connect(institution).issueDiploma(
      student.address,
      sha256("second-diploma"),
      "ipfs://second-metadata-reference",
    );

    const diplomaIds = await registry.getDiplomaIdsByStudent(student.address);
    expect(diplomaIds).to.have.lengthOf(2);
    expect(diplomaIds[0]).not.to.equal(diplomaIds[1]);
  });

  it("rejects diploma issuance by an unauthorized address", async function () {
    const { registry, outsider, student } = await deployRegistry();
    const role = await registry.INSTITUTION_ROLE();

    await expect(registry.connect(outsider).issueDiploma(
      student.address,
      sha256("diploma-content"),
      "ipfs://opaque-metadata-reference",
    ))
      .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
      .withArgs(outsider.address, role);
  });

  it("rejects a zero student address and an empty diploma hash", async function () {
    const { registry, institution, student } = await deployRegistry();
    const validHash = sha256("diploma-content");

    await registry.authorizeInstitution(institution.address);
    const issuerRegistry = registry.connect(institution);

    await expect(issuerRegistry.issueDiploma(
      ethers.ZeroAddress,
      validHash,
      "ipfs://opaque-metadata-reference",
    )).to.be.revertedWith("DiplomaRegistry: student is the zero address");

    await expect(issuerRegistry.issueDiploma(
      student.address,
      ethers.ZeroHash,
      "ipfs://opaque-metadata-reference",
    )).to.be.revertedWith("DiplomaRegistry: diploma hash is empty");
  });

  it("verifies a valid SHA-256 diploma hash without changing state", async function () {
    const { registry, institution, student } = await deployRegistry();
    const diplomaHash = sha256("pdf-content");

    await registry.authorizeInstitution(institution.address);
    const diplomaId = await registry.connect(institution).issueDiploma.staticCall(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );
    const issueTx = await registry.connect(institution).issueDiploma(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );
    const receipt = await issueTx.wait();

    if (receipt === null) {
      throw new Error("Diploma issuance transaction was not mined");
    }

    const block = await ethers.provider.getBlock(receipt.blockNumber);
    if (block === null) {
      throw new Error("Could not retrieve diploma issuance block");
    }

    const result = await registry.verify(diplomaId, diplomaHash);
    expect(result.valid).to.equal(true);
    expect(result.issuer).to.equal(institution.address);
    expect(result.issuedAt).to.equal(BigInt(block.timestamp));
    expect(result.revoked).to.equal(false);
    expect(result.status).to.equal(1n);
  });

  it("distinguishes unknown diploma IDs and incorrect hashes", async function () {
    const { registry, institution, student } = await deployRegistry();
    const diplomaHash = sha256("pdf-content");

    await registry.authorizeInstitution(institution.address);
    const diplomaId = await registry.connect(institution).issueDiploma.staticCall(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );
    await registry.connect(institution).issueDiploma(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );

    const missing = await registry.verify(ethers.ZeroHash, diplomaHash);
    expect(missing.valid).to.equal(false);
    expect(missing.issuer).to.equal(ethers.ZeroAddress);
    expect(missing.issuedAt).to.equal(0n);
    expect(missing.revoked).to.equal(false);
    expect(missing.status).to.equal(0n);
    await expect(registry.getDiploma(ethers.ZeroHash))
      .to.be.revertedWith("DiplomaRegistry: diploma does not exist");

    const mismatch = await registry.verify(diplomaId, sha256("different-pdf"));
    expect(mismatch.valid).to.equal(false);
    expect(mismatch.issuer).to.equal(institution.address);
    expect(mismatch.status).to.equal(2n);
  });

  it("allows only the issuing, authorized institution to revoke a diploma", async function () {
    const { registry, institution, outsider, student } = await deployRegistry();
    const diplomaHash = sha256("pdf-content");
    const reasonCommitment = sha256("salted-revocation-reason");

    await registry.authorizeInstitution(institution.address);
    await registry.authorizeInstitution(outsider.address);
    const diplomaId = await registry.connect(institution).issueDiploma.staticCall(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );
    await registry.connect(institution).issueDiploma(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );

    await expect(registry.connect(outsider).revokeDiploma(diplomaId, reasonCommitment))
      .to.be.revertedWith("DiplomaRegistry: caller is not the issuing institution");

    const revokeTx = await registry.connect(institution).revokeDiploma(diplomaId, reasonCommitment);
    await revokeTx.wait();
    const details = await registry.getRevocationDetails(diplomaId);
    await expect(revokeTx).to.emit(registry, "DiplomaRevoked").withArgs(
      diplomaId,
      institution.address,
      details.revokedAt,
      reasonCommitment,
    );
  });

  it("stores revocation history permanently and rejects repeat or invalid revocations", async function () {
    const { registry, institution, outsider, student } = await deployRegistry();
    const diplomaHash = sha256("pdf-content");
    const reasonCommitment = sha256("salted-revocation-reason");

    await registry.authorizeInstitution(institution.address);
    const diplomaId = await registry.connect(institution).issueDiploma.staticCall(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );
    await registry.connect(institution).issueDiploma(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );

    await expect(registry.connect(outsider).revokeDiploma(diplomaId, reasonCommitment))
      .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
      .withArgs(outsider.address, await registry.INSTITUTION_ROLE());
    await expect(registry.connect(institution).revokeDiploma(ethers.ZeroHash, reasonCommitment))
      .to.be.revertedWith("DiplomaRegistry: diploma does not exist");
    await expect(registry.connect(institution).revokeDiploma(diplomaId, ethers.ZeroHash))
      .to.be.revertedWith("DiplomaRegistry: reason commitment is empty");

    const revokeTx = await registry.connect(institution).revokeDiploma(diplomaId, reasonCommitment);
    const details = await registry.getRevocationDetails(diplomaId);
    await expect(revokeTx).to.emit(registry, "DiplomaRevoked").withArgs(
      diplomaId,
      institution.address,
      details.revokedAt,
      reasonCommitment,
    );

    expect(details.revokedAt).to.be.greaterThan(0n);
    expect(details.reasonCommitment).to.equal(reasonCommitment);
    await expect(registry.connect(institution).revokeDiploma(diplomaId, reasonCommitment))
      .to.be.revertedWith("DiplomaRegistry: diploma is already revoked");

    const verification = await registry.verify(diplomaId, diplomaHash);
    expect(verification.valid).to.equal(false);
    expect(verification.status).to.equal(3n);

    const diploma = await registry.getDiploma(diplomaId);
    expect(diploma.issuer).to.equal(institution.address);
    expect(diploma.diplomaHash).to.equal(diplomaHash);
    expect(diploma.revoked).to.equal(true);
    expect(await registry.getDiplomaIdsByStudent(student.address)).to.deep.equal([diplomaId]);
  });

  it("invalidates old diplomas when an institution loses its role, and restores them on reauthorization", async function () {
    const { registry, institution, outsider, student } = await deployRegistry();
    const diplomaHash = sha256("pdf-content");

    await registry.authorizeInstitution(institution.address);
    const diplomaId = await registry.connect(institution).issueDiploma.staticCall(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );
    await registry.connect(institution).issueDiploma(
      student.address,
      diplomaHash,
      "ipfs://opaque-metadata-reference",
    );

    await expect(registry.connect(outsider).revokeInstitution(institution.address))
      .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
      .withArgs(outsider.address, await registry.DEFAULT_ADMIN_ROLE());
    await expect(registry.revokeInstitution(ethers.ZeroAddress))
      .to.be.revertedWith("DiplomaRegistry: institution is the zero address");
    await registry.revokeInstitution(institution.address);

    expect(await registry.hasRole(await registry.INSTITUTION_ROLE(), institution.address)).to.equal(false);
    expect((await registry.verify(diplomaId, diplomaHash)).status).to.equal(4n);
    await expect(registry.connect(institution).issueDiploma(
      student.address,
      sha256("another-pdf"),
      "ipfs://another-metadata-reference",
    )).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    await expect(registry.connect(institution).revokeDiploma(diplomaId, sha256("reason")))
      .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");

    await expect(registry.revokeInstitution(institution.address))
      .to.be.revertedWith("DiplomaRegistry: institution is not authorized");
    await registry.authorizeInstitution(institution.address);
    expect((await registry.verify(diplomaId, diplomaHash)).status).to.equal(1n);
  });

  it("enforces the metadata URI limit and rejects invalid revocation lookups", async function () {
    const { registry, institution, student } = await deployRegistry();
    await registry.authorizeInstitution(institution.address);

    await expect(registry.connect(institution).issueDiploma(
      student.address,
      sha256("pdf-content"),
      `ipfs://${"a".repeat(512)}`,
    )).to.be.revertedWith("DiplomaRegistry: metadata URI is too long");
    await expect(registry.getRevocationDetails(ethers.ZeroHash))
      .to.be.revertedWith("DiplomaRegistry: diploma does not exist");

    await registry.connect(institution).issueDiploma(
      student.address,
      sha256("maximum-uri-diploma"),
      "a".repeat(512),
    );
    const diplomaId = (await registry.getDiplomaIdsByStudent(student.address))[0];
    expect((await registry.getDiploma(diplomaId)).metadataURI).to.equal("a".repeat(512));
    await expect(registry.getRevocationDetails(diplomaId))
      .to.be.revertedWith("DiplomaRegistry: diploma is not revoked");
  });
});
