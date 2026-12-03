# ammora-starter

Safe starter project for exploring the Ammora SDK on the **GIWA Sepolia** testnet.

- **Read-only** network access only: no private keys, wallets, or transactions.
- Package versions are pinned (`@ammora-protocol/sdk@0.2.13`, `viem@2.58.4`).
- `.npmrc` with `ignore-scripts=true` blocks installation scripts from any dependencies.

## Running in GitHub Codespaces (not on your local machine)

1. Create a **new private repository** on github.com and upload the contents of this folder  
   (use *Add file → Upload files*; don’t forget the hidden `.devcontainer` folder and the `.npmrc` file).
2. In the repository click the green **Code → Codespaces → Create codespace on main** button.
3. Wait for the environment to finish building — dependencies will be installed automatically (`postCreateCommand`).
4. In the Codespaces terminal run:

```bash
npm run check
