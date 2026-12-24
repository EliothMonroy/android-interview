# Interview coverage review

Reviewed 2026-09-09. Target: general Android engineering interviews, from foundational coding through common senior-level design discussions. This is a practical syllabus, not a guarantee of passing a particular employer's interview.

## Assessment

The original 32 lessons were an introductory refresher. They covered basic collections and traversals, a few Kotlin idioms, Android architecture and selected data flows, but were insufficient as the sole preparation for an interview loop. Missing areas included language type-system questions, coroutine behavior, several common coding patterns, concrete persistence/testing details, platform internals and end-to-end design exercises.

## Gaps addressed

| Primer | Added coverage |
| --- | --- |
| Kotlin | OOP/delegation, generics/variance, inline/reified types, equality/interop, initialization, cancellation/supervision, Flow and state streams, dispatcher/synchronization choices, deterministic coroutine tests, applied coding |
| Data structures | Graph representations, tries, union-find, LRU caches, selecting structures from required operations |
| Algorithms | Complexity reasoning, two pointers, interval merging, backtracking, topological sorting, Dijkstra, greedy reasoning, bit operations, tree recursion, monotonic stacks, timed problem-solving |
| Android | Navigation/back stack, lifecycle details, permissions/results, Room/migrations, DataStore, DI scopes, Compose effects, View mechanics/interoperability, unit/UI tests, ANRs/memory, build/release tooling, security, push, localization/accessibility and app implementation |
| Mobile system design | Chat delivery/replay, image pipelines, map/location tradeoffs, resumable transfers, realtime transport, resource budgets, observability/rollout, module boundaries, conflict/deletion handling, capacity estimates and design/experience walkthroughs |

## How to use the guide

1. Read a lesson, then answer its interview prompt before opening the answer.
2. Write the example from scratch and test boundary cases. Explain time/space complexity for coding problems and lifecycle/cancellation ownership for Android code.
3. Complete the practice lessons without copying. The quiz is recall feedback, not a readiness score.
4. Rehearse a full design discussion: requirements, assumptions, data flow, failure recovery, security, resource budgets and tradeoffs.
5. Tailor remaining study to the role. Specialist graphics, NDK/JNI, media codecs, Bluetooth, Wear/Auto/TV and advanced competitive algorithms need role-specific preparation; concise general primers cannot exhaust those domains.

Review marks continue to mean self-reported review. There is no automatic claim that reading all lessons demonstrates interview readiness. Behavioral examples should come from the candidate's own experience.

## Evidence and limits

Current Android/Kotlin guidance was checked against official documentation, with references included in each primer. Technical recommendations are grounded in the [Android architecture recommendations](https://developer.android.com/topic/architecture/recommendations), [testing fundamentals](https://developer.android.com/training/testing/fundamentals), [Kotlin documentation](https://kotlinlang.org/docs/home.html), and the section-specific primary references. Topic prioritization and exercises are editorial judgments rather than an employer-issued syllabus.

Automated checks exercise lesson rendering, IDs, quizzes, saved progress, navigation, theme behavior and offline assets. Kotlin and Android code is instructional: contextual snippets need the stated imports, dependencies and app types. It has not been compiled into an Android application. Real-device/browser visual QA is not part of this content review.

## Second pass

The second review targeted topics previously mentioned without enough implementation detail: canceling obsolete Flow work and handling slow collectors, channels versus broadcasts, Unicode assumptions, linked-list cycle detection, grid traversal, two-dimensional DP, concrete Room queries and indices, Fragment/Compose cleanup, observable Compose state, UI-event ownership, conditional HTTP caching, GraphQL writes, API evolution and account-switch races.

These additions deepen common interview material; they do not change the scope into an exhaustive reference for every Android specialty. The same interactive lesson format, saved review IDs and offline behavior remain in place.

The second pass adds 14 lessons (99 total). It also fixes three practice snippets by placing executable checks inside `main()`, so they use ordinary Kotlin-file syntax rather than implicitly requiring a Kotlin script. Nine automated site checks pass; Kotlin compilation remains unverified.

## Third pass: correctness, not expansion

All 99 lessons were reviewed again. No additional general-interview lessons were justified. Two examples were corrected:

- `algorithms-dfs` now stores an iterator for each active vertex. The earlier eager-neighbor marking counted reachable vertices correctly, but could skip an unprocessed sibling while descending and therefore did not preserve recursive DFS order. The frame stack pauses each parent until the child finishes, following the [Princeton nonrecursive DFS reference](https://algs4.cs.princeton.edu/41graph/NonrecursiveDFS.java.html).
- `background` now demonstrates `APPEND_OR_REPLACE` for queued outbox drains and explains its backlog tradeoff. `KEEP` ignores a new trigger while work is unfinished, which can miss an edit arriving after the worker's final outbox read. The lesson also explains the database-to-scheduler crash gap and reconciliation. See [WorkManager policy semantics](https://developer.android.com/reference/androidx/work/ExistingWorkPolicy).

The count remains 99. Review completion still does not establish Kotlin compilation, actual Android scheduling behavior, or interview readiness.

## Kotlin and Android depth pass — 2026-10-26

Expanded the explanations in all 19 Kotlin and 28 Android lessons. Each lesson now connects its concept to the existing example, describes a practical application, explains failure modes and tradeoffs, and provides a fuller answer to its interview prompt. The goal is to help candidates explain why an approach works rather than only recognize an API name.

Kotlin explanations emphasize type contracts, collection ownership, allocation and complexity, coroutine failure propagation, cancellation, stream delivery, testing, and Unicode assumptions. Android explanations distinguish composition, view, Activity, process, and persistent-data lifetimes, and deepen the existing coverage of storage, background work, testing, performance, accessibility, security, and release tooling.

The lesson IDs, examples, quizzes, navigation, review history, and PDF resource remain stable. Data structures, algorithms, and mobile system design content are outside this pass. The expanded copy retains the existing mobile-friendly lesson layout and offline delivery.

Guidance was rechecked against official [Kotlin documentation](https://kotlinlang.org/docs/home.html), [coroutine documentation](https://kotlinlang.org/docs/coroutines-guide.html), [Android architecture recommendations](https://developer.android.com/topic/architecture/recommendations), and the section-specific references. Validation exercises the rendered site and static/offline packaging; it does not establish Kotlin compilation or Android device behavior.

## Architecture coverage and coroutines organization — 2026-10-27

Added three Android lessons answering “What is MVVM?”, “What is MVI?”, and “How do MVVM and MVI differ?”. They use the same article-search state and repository contract, expose cancellation and threading assumptions, and compare responsibilities, intents, reducers, effects, and testing. The lessons explain that MVVM can use unidirectional data flow and MVI can use a Jetpack ViewModel; neither label guarantees reliability. Definitions were checked against Android's UI-layer/state-holder guidance, Microsoft's MVVM description, and Hannes Dorfmann's original MVI intent/reducer articles, linked under the Android Primer.

A separate subagent reviewed coroutines prerequisites and order. The resulting 40-chapter course groups the study schedule after orientation, moves executable setup earlier, keeps worked solutions after coroutine testing, and puts the complete reference information from the former two resource chapters into relevant footers. PDF content, code, annotations, links, stable instructional IDs, and existing review history are retained. See the migration document for the revised fidelity checks.

There are now 102 primer lessons (31 Android) plus 40 coroutines chapters. Changes are delivered through an isolated managed worktree and a PR; production publication waits for review and merge. Kotlin snippets remain contextual teaching examples, not a compiled Android project.

## Study plan removal · 28 October 2026

Removed the five-week study-plan group and its three schedule chapters (source pages 29–31) from the web course at the owner’s request. The remaining 37 chapters retain their stable IDs, source text, examples, checkpoints, and resource footers. The downloadable PDF and source manifests are unchanged; removed review IDs remain stored but do not count toward current progress.

## Independent coroutines reference · 28 October 2026

The former PDF migration confused source-page navigation and workbook instructions with a web course. The current editorial pass replaces it with 32 independently authored informational chapters, removes lab/setup/exercise scaffolding, gives examples local context, and uses named official chapter sources. Existing conceptual IDs remain; retired workbook routes open related reference topics without transferring reviewed status. The companion PDF remains unchanged and optional. See the editorial assessment in `docs/study-guides/coroutines-web-migration.md` for what remains valid, what was removed, and the validation boundary.

Independent technical review found the existing coroutine rules largely sound; the defects addressed are PDF navigation assumptions, workbook structure, and cross-chapter snippet dependencies. This branch additionally compiled 22 standalone Kotlin examples, ran 20 console examples, and compiled/passed two coroutine-test examples. Android-dependent snippets remain statically reviewed only.

## Coroutines course audit · 24 December 2026

Checked the 32 coroutines chapters against current Kotlin, kotlinx.coroutines, and Android documentation, and compiled every example with Kotlin 2.5.0 and kotlinx.coroutines 1.11.0. Of 28 examples, 21 console programs and three JUnit classes ran on the JVM with the described results; the ViewModel loading and Views collection examples were also driven on the JVM, while the Compose function was only compiled. Nothing ran on an Android device.

Corrections: `take` is no longer described as a terminal operator; an expired `withTimeout` is identified as a cancellation exception that can end work silently; the chapter about catching around `launch` now shows that case; deprecations of `Job` arguments to builders (1.11) and `NonCancellable` (1.12 release candidate) are noted; and two source links whose pages no longer cover the cited topic were replaced. Chapter IDs, order, and the PDF are unchanged.

## Primer audit · 24 December 2026

Audited the 102 primer lessons for technical accuracy. All 50 Kotlin, data-structure, and algorithm examples compiled with Kotlin 2.5.0 and ran. Of the 52 Android and system design snippets, 50 compiled against AndroidX and the Android 37 SDK with app-specific types stubbed, the Gradle example was checked against the Android Gradle Plugin 9.5.1 API, and the Play services location example was only read. Nothing ran on an Android device.

Corrections: eight quizzes that repeated the interview question above them were rewritten; joke or giveaway options in system design quizzes were replaced; the R8 example uses the current `optimization` block; and notes cover Navigation 3, Room 3, state-based text fields, Compose test v2 APIs, and Apollo Kotlin 4 error handling. The app now shuffles quiz options in a fixed order per lesson, because the correct answer had been the second option in 68 of 102 quizzes. Lesson IDs are unchanged.
