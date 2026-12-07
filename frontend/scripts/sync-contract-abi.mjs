import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artifactPath = resolve(
  frontendRoot,
  "../blockchain/artifacts/contracts/DiplomaRegistry.sol/DiplomaRegistry.json",
);
const abiPath = resolve(frontendRoot, "src/abi/DiplomaRegistry.json");

let artifact;
try {
  artifact = JSON.parse(readFileSync(artifactPath, "utf8"));
} catch (error) {
  throw new Error(
    `Could not read the Hardhat artifact at ${artifactPath}. Compile the contract first.`,
    { cause: error },
  );
}

if (artifact.contractName !== "DiplomaRegistry" || !Array.isArray(artifact.abi)) {
  throw new Error(`The artifact at ${artifactPath} is not a DiplomaRegistry ABI.`);
}

mkdirSync(dirname(abiPath), { recursive: true });
writeFileSync(abiPath, `${JSON.stringify(artifact.abi, null, 2)}\n`);
console.log(`Synced ${artifact.abi.length} ABI entries from the Hardhat artifact.`);
