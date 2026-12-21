# Backend RSVP

L’application utilise Prisma 7 avec PostgreSQL et Better Auth. Les événements,
invitations, réponses et arrivées sont stockés dans la base PostgreSQL.

## Démarrage local

Copier `.env.example` vers `.env` et renseigner `DATABASE_URL` avec la connexion
PostgreSQL utilisée par l’application. `DIRECT_URL` peut contenir la connexion
non mutualisée pour les migrations. Définir aussi `BETTER_AUTH_SECRET` et
`BETTER_AUTH_URL` pour l’adresse de l’application.

```sh
bun install
bun run db:generate
bun run db:deploy
bun run dev
```

Les migrations PostgreSQL sont dans `prisma/postgres-migrations`. L’historique
SQLite est conservé dans `prisma/migrations`. Les données du fichier SQLite
existant ne sont pas copiées automatiquement vers PostgreSQL.

## Vercel

Le projet utilise Nitro et `vercel.json` pour le déploiement TanStack Start.
Dans les variables du projet Vercel, renseigner `DATABASE_URL`, `DIRECT_URL`,
`BETTER_AUTH_SECRET` et `BETTER_AUTH_URL` avec l’URL publique du site. Définir
`ADMIN_PIN` si la connexion administrateur par PIN est utilisée. Les variables
Wallet sont facultatives.

```sh
vercel login
vercel link
vercel env add DATABASE_URL production
vercel env add DIRECT_URL production
vercel env add BETTER_AUTH_SECRET production
vercel env add BETTER_AUTH_URL production
vercel env add ADMIN_PIN production
vercel --prod
```

Appliquer les nouvelles migrations avec `bun run db:deploy` en utilisant les
variables de la base cible avant de publier une nouvelle version du schéma.

## Apple Wallet et Google Wallet (optionnel)

Les passes ne sont proposés qu'après confirmation de présence. Les identifiants
Wallet sont lus uniquement côté serveur et ne doivent jamais être ajoutés au
code client ni partagés dans une conversation.

Pour Google Wallet, configurer `GOOGLE_WALLET_ISSUER_ID`,
`GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL` et `GOOGLE_WALLET_PRIVATE_KEY` avec les
informations d'un compte de service autorisé par l'émetteur Wallet. La clé PEM
peut contenir des séquences `\n`.

Pour Apple Wallet, configurer `APPLE_WALLET_PASS_TYPE_ID`,
`APPLE_WALLET_TEAM_ID`, `APPLE_WALLET_WWDR_CERT_BASE64`,
`APPLE_WALLET_SIGNER_CERT_BASE64` et `APPLE_WALLET_SIGNER_KEY_BASE64`. Les
certificats et la clé sont encodés en base64; la phrase secrète de la clé est
facultative dans `APPLE_WALLET_SIGNER_KEY_PASSPHRASE`.

Sans ces paramètres, le QR personnel reste disponible et les options Wallet
affichent qu'elles attendent leur configuration. Les passes incluent le nom de
l'invité, les renseignements de l'événement et le lien QR personnel.
