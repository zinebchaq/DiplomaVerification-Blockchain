# Sample Hardhat 3 Project (`mocha` and `ethers`)

This project showcases a Hardhat 3 project using `mocha` for tests and the `ethers` library for Ethereum interactions.

To learn more about Hardhat 3, please visit the [Getting Started guide](https://hardhat.org/docs/getting-started#getting-started-with-hardhat-3). To share your feedback, join our [Hardhat 3](https://hardhat.org/hardhat3-telegram-group) Telegram group or [open an issue](https://github.com/NomicFoundation/hardhat/issues/new) in our GitHub issue tracker.

## Project Overview

This example project includes:

- A simple Hardhat configuration file.
- Foundry-compatible Solidity unit tests.
- TypeScript integration tests using `mocha` and ethers.js
- Examples demonstrating how to connect to different types of networks, including locally simulating OP mainnet.

## Usage

### Déployer le registre sur le nœud local existant

Démarrez `npx hardhat node` dans un terminal, puis dans un second terminal exécutez :

```shell
npx hardhat run scripts/deploy-diploma-registry.ts
```

Le script se connecte à `http://127.0.0.1:8545`, déploie `DiplomaRegistry` avec un compte de développement déverrouillé, puis vérifie son bytecode et le rôle administrateur. Il ne redémarre pas le nœud et n’utilise aucune clé privée dans le code.

### Running Tests

To run all the tests in the project, execute the following command:

```shell
npx hardhat test
```

You can also selectively run the Solidity or `mocha` tests:

```shell
npx hardhat test solidity
npx hardhat test mocha
```

### Make a deployment to Sepolia

This project includes an example Ignition module to deploy the contract. You can deploy this module to a locally simulated chain or to Sepolia.

To run the deployment to a local chain:

```shell
npx hardhat ignition deploy ignition/modules/Counter.ts
```

To run the deployment to Sepolia, you need an account with funds to send the transaction. The provided Hardhat configuration includes a Configuration Variable called `SEPOLIA_PRIVATE_KEY`, which you can use to set the private key of the account you want to use.

You can set the `SEPOLIA_PRIVATE_KEY` variable using the `hardhat-keystore` plugin or by setting it as an environment variable.

To set the `SEPOLIA_PRIVATE_KEY` config variable using `hardhat-keystore`:

```shell
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

After setting the variable, you can run the deployment with the Sepolia network:

```shell
npx hardhat ignition deploy --network sepolia ignition/modules/Counter.ts
```

### Diploma verification and revocation

`DiplomaRegistry.verify` compares the supplied `bytes32` digest directly with the stored digest. The browser should supply the SHA-256 digest of the original PDF; the contract does not hash the PDF or substitute Keccak-256. A diploma is valid only while its hash matches, it has not been revoked, and its issuing institution currently has `INSTITUTION_ROLE`. Removing that role invalidates its diplomas for verification; restoring it makes non-revoked diplomas valid again.

Only the issuing institution can permanently revoke a diploma while it retains `INSTITUTION_ROLE`. The revocation argument is a `bytes32` reason commitment, not the reason text. Create it off-chain using a high-entropy secret salt, and do not submit personal or sensitive details: transaction arguments, events, and contract state are public. The contract stores and emits only the commitment.

Metadata URIs are limited to 512 bytes, but the limit cannot detect personal information embedded in the URI or in the off-chain content. Student addresses, diploma digests, URIs, and the student-to-diploma index are observable on a public chain; `private` storage and public view functions do not provide confidentiality.

Run the Solidity test suite and its built-in coverage report with:

```shell
npx hardhat test --coverage
```
