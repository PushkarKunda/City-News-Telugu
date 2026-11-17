# Way2News Feature Parity & Implementation Plan

> **Source analysed:** `C:\A\Way2News.apk` (Way2News `12.0.9`, release build, Dec 2022)
> **Target app:** City News Telugu (`C:\A\City-News-Telugu`, Expo 52 / React Native 0.76)
> **Purpose:** Identify which Way2News product features can be implemented here, what already exists, and in what order to build the rest.
>
> **Important:** This is a **feature-level, clean-room analysis**. No Way2News source code, drawables, copy, API endpoints, or branding should be reused. The APK is proprietary and its class names are obfuscated.

---

## 1. What is inside the APK

| Item | Finding |
| :--- | :--- |
| App version | `12.0.9` (`versionCode 1`), release build, 14 Dec 2022 |
| Android package | `sun.way2sms.hyd.com` (legacy package name) |
| Code | 4 DEX files, ~37 MB of bytecode, obfuscated app classes |
| Resources | `resources.arsc`, ~900 layouts, ~4,600 files, ~66 MB total |
| Location data | Bundled district / mandal / city JSON assets (Tamil example present) |
| Major SDKs | Firebase (Auth, Firestore, Messaging, Crashlytics, Config), AdMob + multiple mediation networks, ExoPlayer/Media3, Lottie, Glide, Room, Retrofit/OkHttp, Meta SDK, YouTube player |
| Non-obvious features | WNN reporter programme, self-serve local ads, jobs, astrology/panchangam, magazines, quizzes, leaderboard, offline downloads, coach-mark tutorials, rich notifications |

The APK contains **resources and bytecode only** (no readable Java/Kotlin source). The feature inventory below is reconstructed from layout names, string resources, manifest clues, and embedded help/FAQ copy.

---

## 2. Way2News feature inventory

### 2.1 Hyperlocal news feed

| Capability | What Way2News does |
| :--- | :--- |
| Location model | State → District → Mandal/Taluk → Village, with a district-locked edition |
| Feed | Swipeable short-news cards, top stories, breaking strip, viral/buzz section, categories, similar stories |
| Edition switching | Language edition changes feed, categories and district content |
| Search | Keyword search, trending tags, voice search, location search, recent searches |
| Localisation | 8 language editions (Telugu, Tamil, Kannada, Malayalam, Bengali, Gujarati, Marathi, Hindi/English) |
| Extra feed cards | Ads, polls, quizzes, jobs, surveys, ratings, quotes, GIF posts, audio posts, magazines |

**Evidence:** `activity_main*`, `activity_swipe_deck`, `top_stories*`, `type_*` layouts, `activity_select_village*`, `activity_lang_select*`, `activity_main_search`, `district_tamil.json`.

### 2.2 Content formats

Way2News treats the feed as a stream of typed cards rather than only articles:

- Normal text + image, full-image, headline-only, image gallery, text gallery
- Video, YouTube video, vertical reels, audio post
- Breaking news, buzz/viral, quote, magazine gallery
- Poll, quiz, survey, rating
- Job post, local compose, WhatsApp share card
- Native/banner/full-image ads interleaved

**Evidence:** ~50 `type_*.xml` layouts (`type_normal_pagetelugu`, `type_gallery`, `type_quiz`, `type_poll`, `type_job_post`, `type_audio_post`, `type_breaking_news`, `type_normal_reels`, etc.).

### 2.3 Reader experience

- Bookmark and download/offline reading (`ic_download_news`, `reload_bookmarks`)
- Font-size control (`layout_fonts`)
- Share sheet: WhatsApp, Facebook, Twitter, Telegram, Instagram story, copy link
- WhatsApp-optimised share cards and share-count strip
- Comments, likes/claps, comment reporting, report-a-mistake
- Related/similar stories, image zoom, full-screen gallery
- First-run coach marks explaining swipe, bookmark, share, comments, location change

**Evidence:** `activity_share_screen`, `share_dialog*`, `whatsapp_sharecount_strip`, `report_mistake*`, `tut_*` layouts, `activity_image_expand`.

#### 2.3.1 News sharing (observed behaviour)

Way2News makes WhatsApp the default destination and treats sharing as a first-class action:

- A bottom share dialog ("Share") with a drag handle, article entry points and "Share as Image" / "Share as PDF" rows.
- A WhatsApp-specific share card ("Share with friends") that previews the story image, the contact being shared with, a primary **Share** button and a secondary **Share More** button.
- A share-count strip under stories showing the category hashtag, a WhatsApp share count and a **SHARE** action.
- Article text is appended with `\n\nShared via Way2News`; install prompts use the developer's own store links.
- WhatsApp intents target `com.whatsapp` / `com.whatsapp.w4b`, with a `wa.me` fallback.

**Clean-room implementation:** `components/ShareSheet.tsx` and `utils/share.ts` reproduce the *behaviour* (WhatsApp first, story preview, public link, copy link, share count, branded attribution) using this app's own copy, layout, colours and assets. No Way2News layouts, strings, assets or APIs are copied. **Share as image** is implemented as an original branded card (`components/ShareImageCard.tsx` + `utils/shareImage.ts`): the app renders its own portrait story card, captures it with `react-native-view-shot` and hands the bitmap to the OS share sheet via `expo-sharing`. No Way2News templates, fonts or assets are reused.

### 2.4 Shorts / reels

- Full-screen vertical video feed
- Reels categories, like, mute, download, share, comments
- Ads inserted into the reels feed

**Evidence:** `type_normal_reels`, `item_reels_categories`, `reels_bottom_layout_clap`, `ic_download_reels`, `ic_love_on_reels`.

### 2.5 Way2News Network (WNN) — citizen reporter programme

This is Way2News's biggest differentiator and the largest backend/compliance lift.

| Capability | Detail from APK |
| :--- | :--- |
| Registration | "Register as journalist": name, email, mobile, district; OTP flow |
| District lock | A reporter writes for **one district only**, to build mandal/taluk-level network strength |
| Reporter levels | Junior → Senior automatically at **500 coins**; senior gets bonus coins, early features, support |
| Redemption | Junior can withdraw at **500 coins**; senior at **1,000 coins**; payout via **Paytm** |
| Earnings | Coin ledger, transaction history, my-earnings screen, wallet |
| Identity | Digital ID card / virtual ID |
| Quality control | Trust score, publishing ratio, copied-content blocking, story review/reports |
| Community | Top reporters, reporter dashboard, village dashboard, rules, FAQ |
| Monetisation | Reporters earn from stories/videos; local ad revenue programme |

**Evidence:** `activity_wnn*` (dashboard, wallet, earnings, profile, signup, OTP, digital ID, reports, rules, redeem, village dashboard), `top_reporters`, `reporter_level_*`, embedded FAQ copy ("Once you reach 500 coins…", "minimum 1000 for a senior reporter", "redeem via Paytm").

### 2.6 Self-serve local advertising

| Capability | Detail |
| :--- | :--- |
| Ad creation | Image/video/audio ad, headline, description, CTA |
| Targeting | District selection, campaign date range, preview |
| Workflow | Draft → schedule → review → running, with admin approval |
| Measurement | Views/reach, reports, bills, ad wallet |
| Payment | Wallet + Paytm/QR flow |
| Inventory | Feed native ads, full-image ads, video ads, banner, rewarded ads |

**Evidence:** `activity_ads_*` (dashboard, preview, schedule, story image/video, reports, bill details, post review), `activity_wnn_post_my_ad`, `fragment_wnn_ads*`, `item_ads_*`, `qr_scan_screen`, embedded FAQ copy ("From kirana to real estate, any kind of product…", "select the district and preview your advertisement").

### 2.7 Engagement & gamification

- Polls with result bars and multi-poll cards
- Quizzes with result screen
- Contests (video contest, contest products, leaderboard)
- Points/coins, daily login, reading/sharing challenges
- Leaderboard, top reporters
- Rewarded ads and offer-wall style rewards
- Share cards and WhatsApp share counts

**Evidence:** `type_polls*`, `type_quiz*`, `activity_leaderboard`, `item_quiz*`, `polls_result*`, `quiz_result_new`, `contest*` layouts, `wheel_view`/`tut_wheel`.

### 2.8 Local jobs board

- Post a job (employer): role, salary, location, contact
- Browse jobs by district/mandal, job alerts, apply/share
- Dedicated job card type in the feed

**Evidence:** `activity_post_jobs`, `post_jobs_fragment`, `item_job_data`, `job_location_popup`, `type_job_post*`, `ic_job_*`.

### 2.9 Astrology, panchangam & festivals

- Rashi (zodiac) selection and daily/weekly `rashi phalalu`
- Panchangam (Telugu almanac) web content
- Festival calendar bottom sheet
- Dedicated tutorial for panchangam/rashi

**Evidence:** `activity_choose_your_rashi`, `layout_know_your_rashi_*`, `layout_rasi_phalalu_adapter`, `activity_panchangam_webview_layout`, `bottom_sheet_festivals`, `item_festival`, `tut_raasiphalalu`, `tut_telugu_panchangam`.

### 2.10 Magazines & e-paper

- Magazine list and gallery reader
- E-paper layout and top bar
- Issue/date browsing

**Evidence:** `activity_magazines_list`, `layout_magazine_gallery_adapter*`, `layout_epaper`, `magazine_topbar`, `ic_total_magazine`.

### 2.11 Notifications

- Multiple Android notification styles: big text, big picture, heads-up, two-line, full-image, local push
- Language-specific notification colours/text
- Notification settings, channel toggles, local stories on/off
- Push for comments, breaking news, cricket, contests

**Evidence:** ~25 `new_pugnotification_*` layouts, `activity_notification__settings`, `Notification_text_color_*`.

### 2.12 Growth, onboarding & operations

- Language → state → district → mandal/village → interests onboarding
- First-run tutorial overlays
- Invite/referral assets and share messages
- District-change alerts
- Force app update / update screen
- Account deletion, terms, privacy, FAQ/help
- Remote config driven content/feature flags

**Evidence:** `tut_*`, `district_change_alert_popup`, `layout_appupdate`, `activity_update_screen`, `delete_account_layout`, `firebase remote_config_defaults`, `sm_invite`.

---

## 3. Gap analysis vs City News Telugu

Legend: **✅ implemented** · **◐ partial** · **✗ absent**

| Capability | Way2News | City News Telugu | Status / action |
| :--- | :--- | :--- | :--- |
| Hyperlocal feed | State → district → mandal → village | State → district → city only | ◐ Add mandal/village columns, picker, filters |
| Short swipe cards | Yes | Yes (`ImmersiveNewsCard`) | ✅ |
| Full article reader | Yes | Yes (`app/news/[id].tsx`) | ✅ |
| Card → detail navigation | Yes | Home card does not open detail | ◐ Fix navigation |
| Video shorts | Yes, with categories/ads | Yes (`app/(tabs)/shorts.tsx`) | ✅ |
| Breaking / trending / search | Yes | Yes in Discover | ◐ Fix broken `/posts/[uid]` links |
| Polls | Yes | Yes (`PollCard`, vote + results) | ✅ |
| Quizzes / contests / leaderboard | Yes | Rewards/leaderboard routes exist, no UI | ✗ Build UI + services |
| Rewards / coins / wallet | Yes | Profile displays coins from dashboard; no earning/spending | ◐ Wire existing `/rewards/*` routes |
| Referral / invite | Yes | Route exists, no UI | ✗ Build |
| Daily login / streak / badges | Yes | Absent | ✗ Build |
| WNN reporter programme | Full (levels, wallet, payout) | Publisher dashboard only (write articles) | ◐ Extend into WNN model |
| Reporter payouts | Paytm, 500/1000 coin thresholds | Absent | ✗ Backend + compliance |
| Self-serve local ads | Yes | Admin-managed ads only | ✗ Build marketplace |
| Jobs board | Yes | Absent | ✗ New backend + UI |
| Magazines / e-paper | Yes | Absent | ✗ Content + reader |
| Astrology / panchangam | Yes | Absent | ✗ Content vertical |
| Festivals | Yes | Absent | ✗ |
| Fact-check / report mistake | Yes | Flag route exists, no UI | ✗ Wire flagging |
| Audio / listen to article | Yes (audio posts) | Absent | ✗ Add TTS first |
| Offline / downloads | Yes | Absent | ✗ Add local save |
| Reading history | Yes | Route commented out | ✗ Re-enable |
| Bookmarks | Yes | Yes | ✅ |
| Comments / likes | Yes | Yes (comments, likes partial) | ◐ Fix detail like |
| Share cards / counts | WhatsApp cards + counts | Branded WhatsApp-first share sheet with copy link, web link, share-as-image card and share count | ✅ Phase 1 |
| Coach marks / tutorials | Yes | Absent | ✗ Build lightweight overlays |
| Rich notifications | Big picture / heads-up | Standard via Expo | ◐ Add image/big-text payloads |
| Languages | 8 | 3 (`te`, `hi`, `en`) | ◐ Add 4–5 Indian languages |
| Dark mode / font size | Font size yes | Both | ✅ |
| Ad monetisation | AdMob + mediation | No mobile ad SDK | ✗ Only if business requires |
| Force update | Yes | Absent | ✗ Add version gate |

### Important code-level findings

1. **Rewards API routes already exist** in `services/api/routes.ts` (`/rewards/me`, `/rewards/daily-login`, earn-read/share/comment/like/bookmark, referral, leaderboard, bingo, transactions), but **no service, hook, or screen consumes them**. This is the cheapest large feature to unlock.
2. `app/(tabs)/_layout.tsx` still has **commented-out routes** for reading history, polls, events, articles and interests.
3. `app/(tabs)/profile.tsx` already displays `coins`, `points` and `level_name` from the dashboard response, but there is no way to earn or redeem them.
4. `services/api/content.ts` has **event, flag, tag and analytics** endpoints that are not surfaced in UI.
5. The **backend source is not in this checkout** (README references `backend/`, but the folder is absent). Any feature needing new tables/endpoints must be coordinated with the backend repository.
6. ~~Home feed cards are visual but do not navigate to `news/[id]`; Discover pushes a non-existent `/posts/[uid]` route.~~ **Fixed in Phase 1:** feed headlines now open the reader and `app/posts/[id].tsx` exists.

---

## 4. Implementability tiers

### Tier A — Frontend-only quick wins (no backend changes)

Estimated **7–10 working days**.

1. **Listen to article (TTS)**
   - Add `expo-speech`; Telugu voice (`te-IN`) with play/pause/stop, speed, and graceful fallback when no Telugu voice is installed.
   - Extract plain text from article body; show progress state.
2. **Reading history**
   - AsyncStorage/Zustand store of opened articles; re-enable hidden route; clear-history action.
3. **Offline saves**
   - Persist article JSON + image URI locally; "Saved offline" section; retry/refresh.
4. **Article font size**
   - Reader currently ignores `readerFontStore`; apply it to body, headline and caption.
5. **Report content / report a mistake**
   - Wire existing `content.flagContent` route plus a reason sheet.
6. **Share upgrade** ✅ Phase 1
   - WhatsApp-first bottom sheet (`components/ShareSheet.tsx`) with story preview, public web link, copy link, Facebook/Telegram and the native share sheet.
   - Branded message format: headline → short excerpt → public link → "Shared via City News Telugu"; per-platform share analytics.
   - **Share as image**: a fixed-size portrait card (`components/ShareImageCard.tsx`: logo/wordmark, category, hero photo, Telugu headline + excerpt, source, date, site) is captured at 1080×1440 with `react-native-view-shot` and shared through `expo-sharing`. On web the PNG is shared via the Web Share API or downloaded.
   - Share-as-PDF remains deferred; no PDF module or backend template is required for the image flow.
7. **Coach marks**
   - One-time overlays for swipe, bookmark, share and location change using AsyncStorage flags.
8. **Navigation fixes**
   - Home card → detail; create `app/posts/[id].tsx`; fix Discover "See all"/nearby handlers.
9. **Language expansion (content preferences)**
   - Add Tamil, Kannada, Malayalam, Bengali, Marathi to language selection and preferences; keep UI strings English/Telugu until i18n is added.

### Tier B — Use existing backend routes (small backend verification)

Estimated **2–3 weeks**.

1. **Rewards service + hooks**
   - Create `services/api/rewards.ts` and `hooks/useRewards.ts` around existing routes.
2. **Wallet / earnings screen**
   - Coin balance, level, today's earnings, transaction list, "how to earn" rules.
3. **Earn actions**
   - Daily login, read, share, comment, like, bookmark — with idempotency and optimistic UI.
4. **Referral**
   - Referral code, invite link, share sheet, apply-code input, reward status.
5. **Leaderboard**
   - Weekly/all-time tabs, current user highlight, top reporters.
6. **Quizzes**
   - Needs backend quiz endpoints and content schema; build card + result screen + leaderboard hook.
7. **Events**
   - Surface `content.events` in Local/Discover; event detail screen.
8. **Rich notifications**
   - Image URL + big-text payload; deep link handling already exists.

### Tier C — New backend, money, and compliance

Estimated **6–12 weeks**, split into independent workstreams.

1. **WNN reporter programme**
   - Reporter application + district lock, reviewer approval
   - Coin ledger, levels (junior/senior thresholds), trust score, publishing ratio
   - Digital ID card, top reporters, reporter dashboard
   - Payouts (Razorpay/Paytm), KYC, TDS/GST records, fraud checks
   - Moderation: copied-content detection, strike/block workflow
2. **Self-serve local ads**
   - Campaign builder (creative, district, dates, budget), preview
   - Admin approval, wallet, invoices/bills, reporting
   - Payment gateway + refunds; ad policy review
3. **Jobs board**
   - Employer posting, moderation, job alerts, applications, expiry
4. **Ad monetisation SDK**
   - `react-native-google-mobile-ads` requires a dev build (not Expo Go), UMP consent, native ad components
5. **Content verticals**
   - Astrology/panchangam (content API + calendar), magazines/e-paper (PDF/web reader), festivals

---

## 5. Recommended roadmap

| Phase | Scope | Duration | Why first |
| :--- | :--- | :--- | :--- |
| **1. Quick wins** | TTS, reading history, offline saves, reader font size, flagging, coach marks, navigation fixes, extra languages | 1.5–2 weeks | High user-visible value, no backend dependency |
| **2. Engagement** | Rewards service, wallet UI, daily login, earn actions, referral, leaderboard | 2–3 weeks | Existing `/rewards/*` routes; closes the biggest gamification gap |
| **3. Reporter programme** | WNN application, district lock, levels, coin ledger, digital ID, payout design | 4–6 weeks | Biggest differentiator; needs backend + compliance |
| **4. Monetisation** | Self-serve ads, jobs board, ad SDK | 4–6 weeks | Revenue, but highest operational/compliance load |
| **5. Content verticals** | Astrology/panchangam, magazines/e-paper, festivals | 2–4 weeks each | Retention drivers; content-team dependent |

### Phase 1 implementation status

| Item | Status | Notes |
| :--- | :--- | :--- |
| Listen to article (TTS) | ✅ Done | `expo-speech` wrapper with Telugu/English detection, chunking and voice-availability warning. |
| Reading history | ✅ Done | Persisted Zustand store; "History & Offline" screen under More. |
| Offline saves | ✅ Done | Local snapshot + expo-image disk cache; reader falls back to the snapshot without a connection. |
| Reader font size | ✅ Done | Headline and body follow `readerFontStore`; `Aa` control in the reader. |
| Report content | ✅ Done | Five-reason sheet posts to `/content/:type/:id/flag`. |
| Share sheet | ✅ Done | WhatsApp-first sheet on the reader and feed/post cards; copy link, Facebook/Telegram, native fallback, share count, per-platform analytics. |
| Share as image | ✅ Done | `ShareImageCard` → `react-native-view-shot` capture (1080×1440) → `expo-sharing`; guarded lazy imports fall back to a notice + link share on builds without the native modules. Needs a dev-build rebuild. |
| Navigation fixes | ✅ Done | Home headline → reader; `/posts/[id]` route; back-handler route. |
| Coach marks | ⏳ Deferred | Needs one-time overlay flags and design review. |
| Extra languages | ⏳ Deferred | Requires backend `ALLOWED_LANGUAGE_CODES` and onboarding/location-flow changes. |

### Success metrics per phase

- Phase 1: article completion rate, shares per article, 7-day retention, offline opens.
- Phase 2: daily active earners, coins per DAU, referral installs, leaderboard participation.
- Phase 3: active reporters per district, approved stories/week, payout success rate, copy/strike rate.
- Phase 4: campaign fill rate, advertiser repeat rate, ad revenue per DAU, job applications.
- Phase 5: astrology/magazine weekly actives, sessions per user.

---

## 6. Technical notes for implementation

### Dependencies to add (Expo SDK 52 compatible)

```bash
npx expo install expo-speech expo-clipboard expo-file-system expo-sharing react-native-view-shot
# only when ad monetisation is approved (requires dev build):
# npx expo install react-native-google-mobile-ads
```

`expo-speech`, `expo-clipboard`, `expo-sharing` and `react-native-view-shot` ship native code, so an existing dev build must be rebuilt (`npx expo run:android` / EAS) before those features work. All four are loaded lazily and guarded, so older builds keep working and degrade to the link-share flow.

### Suggested new modules

```text
services/api/rewards.ts        # /rewards/* wrapper
services/api/wallet.ts         # balance, transactions, payout requests
services/api/jobs.ts           # jobs CRUD, alerts, applications
services/api/magazines.ts      # issues, pages, download URLs
services/api/astrology.ts      # rashi, panchangam, festivals
hooks/useRewards.ts
hooks/useReadingHistory.ts
hooks/useOfflineArticles.ts
store/readingHistoryStore.ts
store/offlineStore.ts
store/rewardStore.ts
components/ShareImageCard.tsx   # branded portrait card for share-as-image
utils/shareImage.ts             # capture + OS share bridge (guarded modules)
app/(tabs)/wallet.tsx
app/(tabs)/leaderboard.tsx
app/(tabs)/reading-history.tsx
app/(tabs)/jobs.tsx
app/(tabs)/magazines.tsx
app/(tabs)/astrology.tsx
app/posts/[id].tsx
```

### Backend tables required (Phase 3–4)

```text
reporter_profiles       user_id, district_id, level, trust_score, status, approved_by
coin_ledger             id, user_id, delta, reason, ref_type, ref_id, created_at
payout_requests         id, user_id, coins, amount, method, kyc_status, status, provider_ref
story_reviews           id, news_uid, reviewer_id, decision, reason, trust_delta
ad_campaigns            id, advertiser_id, creative, district_id, starts_at, ends_at, budget, status
ad_events               id, campaign_id, type (impression/click), user_id, created_at
ad_invoices             id, campaign_id, amount, tax, status, paid_at
jobs                    id, employer_id, title, description, district_id, salary, contact, status, expires_at
job_applications        id, job_id, user_id, status, created_at
magazine_issues         id, title, issue_date, cover_url, pdf_url, language_id
panchangam_days          date, language_id, content_json
```

### API contracts to add

- `GET/POST /reporter/application`, `GET /reporter/me`, `GET /reporter/earnings`
- `POST /reporter/payout`, `GET /reporter/payouts`
- `GET /reporter/leaderboard`, `GET /reporter/top`
- `GET/POST /ads/campaigns`, `POST /ads/campaigns/:id/submit`, `GET /ads/campaigns/:id/report`
- `GET/POST /jobs`, `GET /jobs/:id`, `POST /jobs/:id/apply`, `GET /jobs/alerts`
- `GET /magazines`, `GET /magazines/:id`
- `GET /astrology/rashi`, `GET /astrology/panchangam?date=`
- `GET /rewards/*` already declared — verify response schemas before building UI.

### Security & compliance

- Payouts require KYC, PAN, TDS records, fraud/velocity checks, and a licensed payment provider.
- Reporter-generated content needs moderation, copyright checks, and grievance/takedown workflow.
- Ad creatives need policy review and targeting consent.
- Store consent for personalised ads (UMP / ATT) if ad SDKs are added.
- Do not reuse Way2News trademarks, logos, article copy, or assets.

---

## 7. Legal guardrails (read before implementation)

1. **Features are not copyrightable, expression is.** Re-implement the *idea* with your own code, design, copy and assets.
2. **Do not copy APK resources** (drawables, fonts, layouts, JSON data) or decompiled code into the app.
3. **Do not call Way2News APIs** (`proapi.way2news.co`, `v1.way2news.co`, `ugcv1.way2news.co`, etc.) or scrape their content.
4. **Do not use the Way2News name, logo, reporter badge design, or "WNN" branding.** Use your own programme name.
5. **Payouts** must follow RBI/payment-provider rules, KYC, and tax withholding.
6. **User-generated content** needs Terms, Privacy, content policy, reporting and takedown flows.

---

## 8. Recommendation

Start with **Phase 1 + Phase 2**:

- They are frontend-heavy, low-risk, and immediately visible to users.
- Phase 2 reuses `/rewards/*` routes that already exist in `services/api/routes.ts`.
- Delay WNN payouts, self-serve ads, and jobs until the backend repository and compliance plan are ready.

The single highest-leverage feature to build first is the **rewards/wallet loop** (daily login → read/share/comment → coins → leaderboard → redeem), because the API surface already exists and the profile screen already displays coins.
