# Plan: retire accounting from Axelkod (moved to Bokonomi)

Status: done 2026-12-05 (steps 1–7).

Accounting now lives in the Bokonomi repo (`../bokonomi`, plan in
`../bokonomi/docs/accounting-module-plan.md`). Axelkod was never deployed to mainnet (`.icp/data` does not
exist), so there is no data to migrate: the embedded accounting is deleted, and Axelkod later signs up to
Bokonomi like any other company. The last Axelkod accounting commit (`9bc4201`) is already ported to Bokonomi.

## Rules

- Check first that `.icp/data` still does not exist. If it does, stop and ask.
- One commit per step in this repo. Do not push unless asked.
- Never run icp commands against mainnet.
- Website features stay unchanged: public pages, news, contact, SEO, site admin, II sign-in.

## Steps

| # | Step | Check |
|---|------|-------|
| 1 | **Save the docs in Bokonomi first.** Copy `docs/axelkod-accounting-spec.md` and `docs/accounting/*` (modular-plan, plan, seed, vat-boxes, bas-sru-map, sources) to `../bokonomi/docs/` (keep the `accounting/` folder). (Bokonomi's phase C already describes this retirement.) Commit in the bokonomi repo. | files present in bokonomi, `git diff --stat` there |
| 2 | **Backend and config.** Delete `canisters/backend/accounting` and `canisters/backend/vault`. `icp.yaml`: environments list only `site` and `web`; remove the `backup`/`restore` environments and the `accounting` `VETKD_KEY_NAME` settings. Root `package.json`: the `for c in ...` loops cover only `site`; remove `test:backend:accounting`, `test:backend:vault` and `grant:local`. `scripts/deploy.sh`: remove `FIRST_OWNER`, the accounting/vault checks, `mops deployed` for them, and the Accounting URL in `docs/local-urls.md` output. | `npm run check`, `npm run test:backend` |
| 3 | **Frontend code.** Delete `app/admin/accounting`, `app/routes/admin/accounting`, the accounting routes in `app/routes.ts`, the `accounting`/`vault` bindings (`app/bindings/accounting.ts`, `vault.ts`, their `declarations`) and the two `icpBindgen` entries in `vite.config.ts`. `app/admin/session.tsx`: site admin only (no `accounting` in the session, no `forgetKeys`). `app/routes/admin/layout.tsx`: no workspace switch, no accounting nav or module flags. Remove icons in `app/components/Icons.tsx` that nothing imports any more. Delete `scripts/grant-local.mjs` and its `grant:local` script; drop the accounting PDF logo output from `scripts/generate-brand-assets.mjs`. | `pnpm typecheck`, `grep -rniE "accounting\|vault\|ekonomi" app scripts` is empty |
| 4 | **Tests.** Delete the accounting specs: `tests/api/{accounting,assets,backup,payroll,purchases,rotrut,sales,vat,yearend}-api.spec.ts`; every `tests/unit/*.spec.ts` that imports accounting code (sie4, sru, peppol, vat, payroll, rotrut, purchases, assets, deadlines, canonical, pdf, …); `tests/e2e/{accounting,assets,payroll,purchases,reports,rotrut,sales,vat,yearend}.spec.ts`; `tests/support/accounting.ts`, `tests/support/pdf-text.ts`, `tests/fixtures/{agi,rotrut,xsd}`. Keep the site tests (admin*, news*, seo-bake, contact, a11y, pages, motion). Update `tests/support/global-setup.ts` and `local.ts` if they set up accounting. Drop the Swedish timezone in `playwright.config.ts` if only accounting needed it. | the remaining suites pass |
| 5 | **Dependencies.** Remove the packages only accounting used: `@icp-sdk/vetkeys`, `pdf-lib`, `@pdf-lib/fontkit`, `xmllint-wasm` (confirm with grep first). Update `pnpm-lock.yaml` with pnpm. | `pnpm install --frozen-lockfile` |
| 6 | **Docs.** Delete `docs/axelkod-accounting-spec.md` and `docs/accounting/` (already in Bokonomi). README, CLAUDE.md, `.claude/rules/*` and `docs/plan.md`: accounting is the separate Bokonomi app; the admin gets a "Bokonomi →" link to `https://app.bokonomi.se` once it is live (later, like Remohusen's D2). Mark this plan done. | review |
| 7 | **Verify.** `npm test` (full), `npm run build`, local deploy (`npm run deploy:local`), sign in at `/admin` and check every site admin page. | all green |

## Later (not in this plan)

- "Bokonomi →" link in the admin nav and overview, with the URL from site settings (empty = hidden).
- Axelkod becomes a Bokonomi customer once Bokonomi's organisations and sign-up exist.
