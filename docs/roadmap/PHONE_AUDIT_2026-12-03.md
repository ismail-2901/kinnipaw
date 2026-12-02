# KINNIPAW Phone Audit — 2026-12-03

## Scope

Reviewed the Expo app's Android, iOS, and web routes, the responsive Next.js mobile navigation, mobile database queries, and phone-facing button actions. JavaScript bundles were exported for all three Expo targets; no physical-device session has been run.

## Confirmed defects and fixes

| Finding | Fix | Evidence / status |
|---|---|---|
| Expo SDK 58 was combined with Expo Router 4, React Native 0.76, and older Expo modules. Metro had failed resolving `query-string` and `react-native/asset-registry`, creating a startup white-screen risk. | Aligned Expo, Router, React, React Native, and Expo modules to the SDK's compatible versions; added the missing `query-string` dependency and removed deprecated TypeScript `baseUrl`. | `expo install --check`, mobile typecheck, lint, and Android/web exports pass. |
| Expo web was enabled without `react-native-web` or `react-dom`. | Added both compatible dependencies. | Web export now completes and emits `favicon.ico`. |
| Expo config pointed to absent app icon, adaptive icon, splash, and favicon files. | Added the missing images and editable `brand-mark.svg` using the provisional Forest Green, Warm Ivory, and Terracotta palette. | Android export includes configured assets; web export has no missing-favicon warning. |
| Rescue, profile/animal, and provider screens selected columns that do not exist in the canonical schema. | Updated queries and displayed fields to the current rescue, profile, animal, and provider schema. Adoption filters now match species slugs. | Mobile TypeScript and ESLint pass; query regression suites were added earlier in this task sequence. |
| Device token registration used unsupported columns and conflicted on `token`, although the database unique key is `(user_id, token)`. | Match the existing table columns and unique conflict target; scope unregister by the authenticated user and token. | Query helper is covered by the earlier mobile regression suite. |
| Adoption listing cards, lost/found details, provider booking, animal registration, and message cards were inert, misrouted, or had no native destination. | Adoption cards now open the animal profile; added native animal registration, privacy-safe lost/found details, appointment request, and private conversation screens. | Expo Android/iOS/web bundles include the routes; API actions use the shared authenticated client. |
| Native Care Assistant returned fabricated canned replies after a timer; its API URL also duplicated `/api/v1` already present in the configured base URL. | Connect it to the shared care endpoint using the relative `/ai/care-assistant` path; show backend emergency guidance, retry on failure, and map suggestions to supported native screens. | Mobile typecheck/lint and Android/iOS/web exports pass. |
| Login could leave its button spinning after a thrown network error; profile sign-out failures were hidden. | Added input checks, caught network failures, visible errors, and repeat-action guards. | Mobile typecheck/lint pass. |
| On the responsive website, opening “More” styled it like a selected route and its backdrop sat below the header and dock, leaving background navigation clickable. | Put the menu overlay above navigation, give the open toggle a distinct style, and expose current-route semantics. | Web TypeScript check passes; viewport/device interaction still needs browser QA. |

## Multi-selection finding

The native adoption, rescue, provider, lost/found, appointment animal, and Care Assistant species controls each use one scalar selection value. Source review did not find a state path that marks multiple options selected within one filter group. They now expose radio-group/radio selected semantics. The confirmed simultaneous selected styling was the responsive website's open “More” toggle beside the current route; that overlay and style are fixed.

## Verification

- `apps/mobile`: `tsc --noEmit` — passed.
- `apps/mobile`: ESLint — passed.
- `packages/config`: TypeScript check — passed.
- `apps/web`: TypeScript check — passed.
- `apps/web`: ESLint for `FloatingNav.tsx` — passed.
- `apps/web`: `next build` — passed; 50 static pages generated.
- `expo install --check` — dependencies are up to date.
- `expo export --platform web` — passed; generated `favicon.ico`.
- `expo export --platform android` — passed; Android JS bundle emitted.
- `expo export --platform ios` — passed; iOS JS bundle emitted.
- `apps/mobile`: Vitest — 6 files and 14 tests passed after the fixes.
- With the isolated local Supabase stack, authenticated smoke checks passed: taxonomy GET 200, animal create/list/delete 201/200/200, and conversation/appointment/provider list GETs 200. Invalid appointment, conversation, and Care Assistant payloads returned 422. Temporary local users and animal data were removed; no external AI provider was called.
- LAN checks returned HTTP 200 for the web home, Expo status/manifest, and Supabase Auth health endpoint. The Android Metro bundle was fetched through the LAN URL and contains the configured local API and Supabase hosts.
- No Android emulator/`adb` or connected iOS device session was available, and the Playwright test package is not installed; direct screen/tap interaction has not been verified and no native binary/install was built.

## Remaining phone checks

- The ignored local Expo and web environments point their API/Supabase URLs at the development computer's LAN host. The isolated local Supabase stack, Next.js, and Expo Metro respond over that interface; authenticated API smoke flows pass. Keep a phone on the same network and refresh the ignored local host values if the computer's LAN address changes. See OQ-023.
- Run the full interaction flow on a real 320–430 px device/browser, including opening/closing the responsive menu and verifying no underlying controls receive taps.
- Run Android and iOS native installs and validate login, navigation, filters, menu overlay, and API actions on real devices after device access is available.
