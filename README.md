# Android Interview Field Guide

**Live site: https://eliothmonroy.github.io/android-interview/**

A mobile-first, dependency-free study website with 102 primer lessons across Kotlin, data structures, algorithms, Android (Views and Compose), and mobile system design, plus a 32-chapter Kotlin Coroutines course with chapter-specific resource footers.

Each lesson has a Kotlin example, a practical use case, a pitfall, a revealable interview answer, and an immediate-feedback quiz. The algorithms section also includes a step-through binary search lab. Reviewed lessons and light/dark/system preferences stay in local browser storage. The app makes no analytics or remote calls.

**Search** (⌘K or Ctrl+K) finds lessons by title, explanation, code, and interview question, and works offline. Quizzes are not searched, and a match inside a hidden answer is labelled without quoting the answer.

## Kotlin Coroutines course

Select **Kotlin Coroutines** for an independent web reference: suspension, async/await, ownership, cancellation, failures, dispatchers, streams, Android lifecycle, testing, and shared state. Each topic provides explanations and focused examples, with relevant official documentation in its footer. Chapter navigation, code copying, revealable interview answers, and local review tracking work offline.

The PDF is optional further reading. The web course does not reproduce its page map, weekly plan, lab setup, exercises, or capstone. Examples define local supporting code or identify their Android/API context. Existing conceptual IDs are preserved, and former workbook bookmarks open related topics without changing saved review history. See the [editorial review and compatibility map](docs/study-guides/coroutines-web-migration.md).

## Study guides

- [Kotlin coroutines study guide (PDF)](docs/study-guides/kotlin-coroutines-study-guide.pdf) - A 42-page guide to suspension, structured concurrency, cancellation, Flow, Android lifecycles, and testing, with a five-week study plan and worked exercises. In the web app, select **Kotlin Primer**, then **Open coroutines study guide** near the top. It opens in a new tab.

## Run offline

**From the live site:** open it once and wait for “Ready for offline study” (at the top on phones, in the sidebar on wider screens). After that the guide, including the PDF, opens without a connection, and also when the server is failing or takes more than three seconds to answer. You can install it from the browser menu. Reference links and other pages of the site still need internet. Clearing site data, or the browser evicting it, removes the cached files and your progress.

**From a local copy:** open `index.html` directly in a browser and keep the sibling files and the `docs/` directory with it. No installation, CDN, API, or network is required, so this is the most reliable long-term option. Copying code may require manual selection when clipboard permissions are unavailable.

To preview the service worker locally (it needs localhost or HTTPS), run this and open http://127.0.0.1:4173:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

## Develop and validate

Node (22.22.2+, 24.15+ or 26+, as jsdom requires) is only needed for development checks and packaging. The shipped site remains plain HTML, CSS, and JavaScript.

```sh
npm ci
npm test
npm run build
```

CI runs the same commands on every pull request and on pushes to `main`. GitHub Pages serves the root of `main` directly, so merging publishes the site; `npm run build` only packages the same files into a clean `dist/` for other hosts.

`jsdom` is a development-only test dependency. Tests execute every lesson, quiz answers, theme changes, local progress, navigation, binary-search outcomes, PDF packaging, and the service worker's install, update, and fallback rules. They do not replace real-device visual or offline-browser testing. Kotlin examples are statically reviewed teaching snippets, not an executable Android project; Android examples omit imports and app-specific setup.

### Files

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Page, styles, navigation, quizzes, progress, and theme |
| `course.js` | Rendering for the coroutines course |
| `search.js` | Search index, matching, and ranking; `app.js` draws the results |
| `content-kotlin.js` | Kotlin, data structures, and algorithms primers |
| `content-kotlin-review.js` | Further Kotlin, data structures, and algorithms lessons |
| `content-android.js` | Android and mobile system design primers |
| `content-android-architecture.js`, `content-android-review.js` | Further Android lessons, including MVVM and MVI |
| `content-design-extra.js`, `content-design-review.js` | Further system design lessons |
| `content-interview-extra.js` | Applied drills across the primers |
| `content-coroutines.js` | Coroutines course |
| `sw.js`, `manifest.webmanifest`, `icon.svg`, `icons/` | Offline support and installation |

Keep section/lesson IDs stable to preserve saved progress.

### Changing shipped files

Run `npm run bump` once per release that changes a shipped file. It raises the version in `sw.js` and the `?v=` URLs in `index.html`, so returning readers get the new files instead of cached ones. To add a file, list it in `ASSETS` in `sw.js` (the build uses the same list) and reference it from `index.html` or the manifest. Tests fail if the versions or lists disagree.

On browsers exposing `document.modelContext`, an optional `set_current_lesson_reviewed` tool mirrors the visible review button. Its contract is tested with a mock registry; registration in a live WebMCP-enabled browser has not been verified.

## Coverage review

The guide currently contains 102 primer lessons: 19 Kotlin, 12 data structures, 19 algorithms, 31 Android, and 21 mobile system design, plus the 32-chapter coroutines course. See [CONTENT_REVIEW.md](CONTENT_REVIEW.md) for the gap assessment, scope, sources and practice method. The Kotlin and Android lessons include expanded example walkthroughs, tradeoffs, and interview explanations. Android includes explicit MVVM, MVI, and MVVM-versus-MVI lessons using a common search screen. Reading completion is not a readiness certificate; use the applied drills and tailor specialist study to the target role.

## Contributing

Changes use `codex/` feature branches and pull requests to `main`. Run `npm test`, `npm run build`, and `git diff --check` before requesting review. Do not merge or publish the feature before the repository owner reviews and merges the PR. See [CONTRIBUTING.md](CONTRIBUTING.md).
