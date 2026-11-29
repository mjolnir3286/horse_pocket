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

