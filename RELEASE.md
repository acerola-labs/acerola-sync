# Versões

Cada app tem a sua versão e a sua tag (`extension/vX.Y.Z` ou `server/vX.Y.Z`). Só a extensão tem
release no GitHub (a página de onde se baixa), com o texto de
[`acerola-sync/extension/RELEASE.md`](acerola-sync/extension/RELEASE.md)
(`node scripts/release/release-notes.mjs X.Y.Z <arquivo>`). Como montar o texto está no topo dele.
O server sai como imagem: a tag `server/vX.Y.Z` publica `ghcr.io/acerola-labs/acerola-sync-server` pelo
workflow `server-release.yml`; o deploy é do repo `acerola-labs/acerola-gitops` (Argo CD no k3s).
