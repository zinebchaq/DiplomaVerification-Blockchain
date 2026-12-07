import { network } from "hardhat";

const connection = await network.create("localhost");

try {
  const { ethers } = connection;
  const [deployer] = await ethers.getSigners();
  if (!deployer) {
    throw new Error("Le nœud local n’a fourni aucun compte de développement.");
  }

  const chainId = (await ethers.provider.getNetwork()).chainId;
  const registry = await ethers.deployContract("DiplomaRegistry", deployer);
  const deploymentTransaction = registry.deploymentTransaction();
  if (!deploymentTransaction) {
    throw new Error("Ethers n’a pas fourni la transaction de déploiement.");
  }

  const receipt = await deploymentTransaction.wait();
  if (!receipt || receipt.status !== 1) {
    throw new Error("La transaction de déploiement a échoué ou n’a pas été minée.");
  }

  const address = await registry.getAddress();
  const code = await ethers.provider.getCode(address);
  if (code === "0x") {
    throw new Error(`Aucun bytecode n’est disponible à l’adresse déployée ${address}.`);
  }

  const adminRole = await registry.getFunction("DEFAULT_ADMIN_ROLE")();
  const hasAdminRole = await registry.getFunction("hasRole")(adminRole, deployer.address);
  if (!hasAdminRole) {
    throw new Error(`Le déployeur ${deployer.address} ne possède pas DEFAULT_ADMIN_ROLE.`);
  }

  console.log("DiplomaRegistry déployé et vérifié sur le réseau local.");
  console.log(`Adresse : ${address}`);
  console.log(`Compte déployeur : ${deployer.address}`);
  console.log(`Chain ID : ${chainId}`);
  console.log(`Bloc de déploiement : ${receipt.blockNumber}`);
  console.log(`Code présent : oui (${code.length / 2 - 1} octets)`);
  console.log("DEFAULT_ADMIN_ROLE du déployeur : confirmé");
  console.log(`Transaction : ${deploymentTransaction.hash}`);
} finally {
  await connection.close();
}
