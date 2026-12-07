# Diploma Verification frontend

Interface React/Vite/TypeScript pour le contrat Hardhat `DiplomaRegistry`, avec React Router et Ethers.js.

## Installation et configuration

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

Renseignez `VITE_DIPLOMA_REGISTRY_ADDRESS` après le déploiement local du contrat. `VITE_CHAIN_ID` définit le réseau attendu et `VITE_CONTRACT_DEPLOYMENT_BLOCK` borne les requêtes d’événements. Ces paramètres `VITE_` sont publics dans le bundle : n’y mettez aucune clé privée ni secret.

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

`npm run build` valide les types et produit le bundle de production.

Les actions administrateur et université exigent MetaMask, un contrat configuré sur le bon réseau et le rôle on-chain correspondant. Les pages étudiant et vérification publique restent explicitement provisoires. L’empreinte SHA-256 est calculée localement ; le PDF n’est pas envoyé au contrat.
