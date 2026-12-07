# Diploma Verification frontend

Interface React/Vite/TypeScript pour le contrat Hardhat `DiplomaRegistry`, avec React Router et Ethers.js.

## Installation et configuration

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

Renseignez `VITE_DIPLOMA_REGISTRY_ADDRESS` après le déploiement local du contrat. `VITE_CHAIN_ID` définit le réseau attendu, `VITE_CONTRACT_DEPLOYMENT_BLOCK` borne les requêtes d’événements et `VITE_RPC_URL` fournit le RPC HTTP(S) utilisé par la vérification publique sans wallet. Le RPC doit autoriser les requêtes du navigateur (CORS).

Ces paramètres `VITE_` sont publics dans le bundle : n’y mettez aucune clé privée ni secret.

Pour synchroniser l’ABI depuis l’artifact Hardhat réellement compilé :

```powershell
cd ..\blockchain
npx hardhat compile
cd ..\frontend
npm run sync:abi
```

L’ABI synchronisée est versionnée dans `src/abi/DiplomaRegistry.json`. Répétez cette commande après toute modification du contrat.

## Démarrage

```powershell
npm run dev
```

`npm run build` valide les types et produit le bundle de production. `npm test` exécute les tests unitaires et `npm run lint` lance Oxlint.

Les actions administrateur et université exigent MetaMask, un contrat configuré sur le bon réseau et le rôle on-chain correspondant. L’espace étudiant lit les diplômes associés à l’adresse connectée ; cette association est publique sur la blockchain.

La page `/verify` est accessible sans wallet. Elle exige le PDF pour calculer localement son SHA-256 et appeler `verify()` en lecture seule. Le PDF n’est envoyé ni au RPC, ni à un serveur, ni au contrat. Le QR code ne contient qu’un lien et un identifiant : il ne constitue jamais une preuve sans comparaison du PDF.
