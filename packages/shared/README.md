# `@hp/shared`

Shared Horse Pocket source used by the portal, Couch, Wad, and Shed. It is
plain TypeScript (and later CSS) that each app's Vite build bundles. There is
no npm workspace and no publish step.

## How to import

Each app maps `@hp/shared` with a Vite `resolve.alias` and TypeScript `paths`.
Import from the package name:

```ts
import { SHARED_PACKAGE } from '@hp/shared';
```

Do not add a `file:` dependency or a root `workspaces` field. App adoption
(moving SideMenu, backups, theme tokens, and so on) is later #23 work, opened
by each app's owner.

When you add files, keep TypeScript compatible with Wad's stricter flags
(`import type`, `verbatimModuleSyntax`, `erasableSyntaxOnly`).

## Legal helpers (#47)

Import legal page URLs and the first-visit notice from the package name:

```ts
import { legalPageUrl, mountLegalNotice } from '@hp/shared';

mountLegalNotice({ portalBase: '/horse_pocket/' });
const privacy = legalPageUrl('privacy', '../');
```

The acknowledgment is stored under `hp_legal_ack_v1`. It is Horse Pocket-wide,
not an app prefix, and must not be cleared by an app's Reset plan.

## Versioning

`@hp/shared` uses SemVer. The working source is this folder; frozen releases
are copied into `published/<version>/` and tagged `shared-v<version>`.

Apps do not alias this working tree. They pin a snapshot in `package.json`:

```json
"@hp/shared": "file:../../packages/shared/published/0.1.0"
```

After changing the pin, run `npm install` in that app. Apps may stay on an
older snapshot until they are ready to upgrade. See
[CONTRIBUTING.md](../../CONTRIBUTING.md) for the release and upgrade steps.

Do not publish this package to npm or GitHub Packages unless the owner
decides to later. Do not use GitHub Actions artifacts as a stand-in.

The version string is exported as `SHARED_VERSION` and should appear in
each app's About screen.

```ts
import { SHARED_VERSION, legalPageUrl, mountLegalNotice } from '@hp/shared';
```

