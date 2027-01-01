# 21 — Passation au développeur

État au 1er janvier 2027. Ce document dit ce qui existe, où en est le projet, ce qui reste à
faire et les règles fixées par le propriétaire. Le reste de la documentation (docs 01 à 20)
détaille chaque sujet.

## 1. En bref

**Y-COM** (paquets techniques `@yamacommerce/*`) est une plateforme SaaS multi-entreprises et
multi-secteurs pour le Sénégal : chaque entreprise choisit son secteur, son modèle de site, et
gère son activité depuis un tableau de bord.

| Élément | Valeur |
|---|---|
| Dépôt | `github.com/Amadoujf/SAAS`, branche principale **`master`** |
| Dernier commit de master | `08fb2a9` — CI verte |
| Monorepo | pnpm 9 + Turborepo, Node ≥ 20 |
| Site et tableau de bord | `apps/web` — Next.js 15.5 (App Router), React 19, Tailwind 3 |
| Tâches de fond | `apps/worker` — BullMQ (Redis) |
| Données | PostgreSQL 16+ avec Prisma 5, isolation par RLS ; Redis 7 |
| Authentification | next-auth 5 (beta) |
| Validation | zod 4 |
| Tests | vitest 4 — 1 103 tests, dont l'isolation réelle entre entreprises |
| Sécurité des dépendances | `pnpm audit` : 0 critique, 0 élevée, 2 modérées (eslint 8, outil de dev) |

Secteurs couverts : commerce et mode, restauration, immobilier, voyage, automobile, hôtellerie,
services et salons, éducation, livraison. Studio IA « Mon site » (Claude, via la clé
`AI_PROVIDER_API_KEY`), éditeur visuel, pages légales, facturation des abonnements (Chariow).

## 2. Accès à demander au propriétaire

Chaque accès est personnel. **Aucun secret ne transite par une conversation, un e-mail ou le
dépôt** : ni mot de passe, ni clé d'API, ni clé SSH privée.

| Accès | Comment le propriétaire le donne |
|---|---|
| GitHub | Dépôt → Settings → Collaborators → Add people, rôle *Write*. Le développeur active sa double authentification GitHub. |
| Hetzner Cloud | Console → projet → Security → Members → invitation, rôle *Member* (pas *Owner*). |
| Serveur de prévisualisation | Le développeur envoie sa **clé SSH publique** ; le propriétaire (ou `harden.sh` une fois en place) l'ajoute à `/home/ycom/.ssh/authorized_keys`. La clé du propriétaire n'est jamais partagée. |
| Clés d'API (Anthropic, Resend…) | Saisies directement sur le serveur dans `infra/preview/.env.preview` (droits 600), par le propriétaire ou par le développeur avec ses propres clés. |

> À faire par le propriétaire : une clé Resend a été collée dans une conversation ; la
> révoquer et en créer une nouvelle avant tout usage réel.

## 3. Démarrer en local

La référence exacte est `.github/workflows/ci.yml` : la CI fait ces mêmes étapes.

```bash
pnpm install
docker compose -f infra/docker-compose.yml up -d     # PostgreSQL + Redis locaux
cp .env.example .env                                  # puis renseigner (valeurs de test)
pnpm db:generate
pnpm db:migrate:deploy                                # schéma + RLS
pnpm db:seed                                          # entreprises de démonstration
pnpm dev                                              # web + worker
```

Vérifications avant toute PR : `pnpm lint`, `pnpm typecheck`, `pnpm test` (avec
`REQUIRE_DB_TESTS=true` pour que les tests de base ne soient jamais ignorés), `pnpm build`.

## 4. Architecture à connaître en premier

- **Isolation entre entreprises** : toutes les tables métier ont une politique RLS forcée.
  Le code passe par `withTenant(tenantId, tx => …)` ou `withSuperAdminAccess(…)`
  (`packages/database/src/tenant-context.ts`). Le rôle applicatif n'est ni superutilisateur
  ni `BYPASSRLS`. Le test `packages/database/tests/rls-coverage.test.ts` **échoue si une
  nouvelle table n'a pas de RLS** : toute migration doit l'activer (voir les migrations
  récentes comme modèle). Seule exception assumée : `User` (lu à la connexion).
- **Permissions** : `packages/auth/src/permissions.ts` (rôles OWNER, MANAGER, etc.). Les
  routes du tableau de bord vérifient la permission côté serveur, jamais seulement l'interface.
- **Résolution de l'entreprise** : par le nom de domaine (`packages/domains`), jamais par un
  identifiant fourni par le navigateur.
- **Prix et paiements** : recalculés côté serveur ; webhooks signés, idempotents, protégés
  contre l'usage croisé entre entreprises (`packages/payments`, `packages/billing`).
- **Fichiers importés** : jetons signés, taille plafonnée à la réception, type réel vérifié,
  servis sans exécution possible (`packages/storage`).
- **Éditeur de site** : les champs sont générés depuis les schémas zod des sections
  (`packages/templates`, `apps/web/lib/editor/schema-introspect.ts`).

## 5. Règles fixées par le propriétaire

1. **Aucune fusion sans son accord explicite**, et aucun déploiement ni ouverture au public
   sans son accord.
2. Aucun secret dans le code, le dépôt ou une conversation. Rien de local (`.env`,
   `node_modules`, données PostgreSQL, contournements) n'est versionné.
3. Chariow sert **uniquement** aux abonnements de la plateforme.
4. Une commande en attente n'est **jamais** présentée comme payée ; un paiement par transfert
   n'est payé qu'après confirmation par l'entreprise.
5. On ne fait **jamais** confiance aux prix envoyés par le navigateur.
6. On ne simule **jamais** un envoi réussi (e-mail, SMS, WhatsApp) : sans fournisseur, la
   notification reste « non envoyée ».
7. Une démonstration n'est jamais présentée comme une vraie IA.
8. Les essais dans un navigateur se font sur des entreprises de test, jamais réelles.
9. Distinguer dans les comptes rendus ce qui a été **exécuté** de ce qui a seulement été écrit.
10. Présenter tout coût supplémentaire (serveur, stockage, service) **avant** de l'engager.

## 6. Serveur de prévisualisation privée

But : une prévisualisation **privée** (code d'accès, pages non indexées) avec des **données de
démonstration**. Guides pas à pas : docs 16, 18 et 19.

| Élément | État |
|---|---|
| Serveur Hetzner CX33, Nuremberg, Ubuntu 24.04, IPv4 `2.28.122.146` | ✅ créé (≈ 8,99 € / mois HT) |
| Pare-feu Hetzner `previsualisaTION` : TCP 22, 80, 443 (+ ICMP) | ✅ créé et appliqué |
| Connexion `root` par clé SSH du propriétaire | ✅ vérifiée |
| Docker | ⏳ pas encore installé |
| Clé de déploiement GitHub en lecture seule | ⏳ à créer |
| `infra/preview/server/harden.sh` (SSH par clé, root interdit, ufw, fail2ban, mises à jour) | ⏳ à lancer |
| Secrets dans `infra/preview/.env.preview` | ⏳ à saisir sur le serveur |
| Image Docker avec Next 15 | ⚠️ jamais construite : **première vérification à faire** |
| Sauvegardes hors serveur (Storage Box, ≈ 3–4 € / mois) | ⏳ achat à faire valider |
| Surveillance (`setup-ops.sh`, healthchecks.io gratuit) | ⏳ |

Ordre à suivre, sans sauter d'étape :

1. Installer Docker (`curl -fsSL https://get.docker.com | sh`).
2. **Vérifier la connexion par clé dans une deuxième session** avant de toucher à SSH.
3. Clé de déploiement GitHub en lecture seule, puis `git clone` et `git checkout master`.
4. `harden.sh`, puis tester `ssh ycom@2.28.122.146` dans une deuxième session **avant** de
   fermer la session root.
5. Saisir les secrets (doc 18 §3, doc 19 §2) ; construire l'image
   (`docker compose … build`) et vérifier qu'elle passe avec Next 15.
6. Démarrer **uniquement avec l'accord du propriétaire**, puis
   `sh infra/preview/verify.sh`.
7. Sauvegardes et surveillance : **seulement une fois la Storage Box achetée (accord du
   propriétaire) et `/etc/ycom-backup/backup.env` complété** (doc 19 §5), lancer
   `sudo bash infra/preview/server/setup-ops.sh`. Ce script active aussitôt les tâches
   de sauvegarde et de test de restauration : lancé avant, elles échoueraient chaque nuit.

## 7. Ce qui reste à faire

**Avant la prévisualisation** : les étapes serveur ci-dessus.

**Avant toute ouverture au public** :

- Pages légales : renseigner `PLATFORM_LEGAL_*` (identité de l'éditeur) et faire relire les
  textes par un juriste (doc 20).
- Paiements réels : comptes marchands Wave / Orange Money, configuration par entreprise.
- E-mails : domaine vérifié chez Resend et `EMAIL_FROM` sur ce domaine.
- Nom de domaine définitif (la prévisualisation utilise sslip.io).
- Sauvegardes hors serveur et test de restauration réel sur la Storage Box.
- Revue des comptes de démonstration.

**Dette technique connue** :

- Passer à eslint 9 (configuration « flat ») : supprime les 2 avis modérés restants.
- Le chapitre « Statut » du `README.md` est ancien ; ce document fait foi.
- Avertissement de compilation bénin : bullmq référence un client Valkey facultatif.
- Le rendu des 8 secteurs sous Next 15 n'a été vérifié dans un navigateur que pour la
  boutique et l'automobile ; les tests automatiques couvrent tous les secteurs.

**À trancher avec le propriétaire** :

- PR #1 (`claude/dossier-saas-d1iyr0`) : ne contient plus que de la documentation, sa
  correction est déjà dans master.
- `omnivox-app/` sur master et les branches `omnivox-ameliorations` et `gh-pages` : maquette
  mobile « Mon Campus » sans lien avec le SaaS, ajoutée par une autre session.
- Branches déjà fusionnées à supprimer : `security/preview-hardening`, `feature/pages-legales`,
  `ci/master-trigger`, `chore/mise-a-jour-securite`, `chore/zod-4`. La branche `main` est
  ancienne : la CI se déclenche sur `master`.

## 8. Où trouver quoi

| Sujet | Document |
|---|---|
| Besoin, architecture, base de données, rôles | docs 01 à 05 |
| Commandes, paiements, pages | docs 06 à 08 |
| Secteurs, modules, modèles de sites | docs 11 et 12 |
| Domaines personnalisés | doc 13 |
| Abonnements (Chariow) | doc 14 |
| Intégrations et variables d'environnement | doc 15, `.env.example` |
| Prévisualisation privée, IA, mise en ligne | docs 16, 17, 18 |
| Sécurité du serveur, sauvegardes, alertes, coûts | doc 19 |
| Pages légales | doc 20 |
