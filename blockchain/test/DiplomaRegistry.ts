import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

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
    const diplomaHash = ethers.id("diploma-content");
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
      ethers.id("first-diploma"),
      "ipfs://first-metadata-reference",
    );
    await registry.connect(institution).issueDiploma(
      student.address,
      ethers.id("second-diploma"),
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
      ethers.id("diploma-content"),
      "ipfs://opaque-metadata-reference",
    ))
      .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
      .withArgs(outsider.address, role);
  });

  it("rejects a zero student address and an empty diploma hash", async function () {
    const { registry, institution, student } = await deployRegistry();
    const validHash = ethers.id("diploma-content");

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
});
