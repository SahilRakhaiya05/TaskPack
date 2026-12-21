# Replaying real offline regressions

These are historical case studies. The repositories were selected from known fix commits. The model received a browser task, uncached URL choices and failed requests. It did not receive the fix, the future source, repository history or the upstream patch. This is a constrained selection test, not a blind benchmark of arbitrary software.

| Fixture | What ran | What this cannot establish |
| --- | --- | --- |
| [Hush JSON](https://github.com/sky-jiangcheng/hush-json/tree/f41c7ca7b6f6aae052e0cbe25ae1f8fed97863b8/docs) | Fill the input with JSON, click Format and require the value in the output. [Later upstream change](https://github.com/sky-jiangcheng/hush-json/commit/bf5bd2382ac580bcf2f85ea370fdc48228f11cca) | Visual fidelity, every editor command or desktop builds |
| [SaiU Timetable](https://github.com/y-bow/SaiU-Timetable/tree/3294beaef8cd035ebefcf9dce1b4538b259292a8) | Open mobile navigation, dismiss with Escape and reopen. [Later upstream change](https://github.com/y-bow/SaiU-Timetable/commit/e871f2ad8c31ca5275cdc98f83f969b1bf8aaf57) | Live schedule data or all controls. The school picker and close-button variant failed online. A banner ReferenceError persisted. |

## Run the experiments

1. In GitHub Actions select **Compare offline repair strategies**. Each clean Chromium profile registers the actual native service worker before the first visit to the app. The runner clears HTTP cache, cuts the origin, sets the context offline, and checks that the document came from a service worker. This tests a cold start after installation. A prior online visit could warm runtime caches and hide the bug.
2. **Native offline regression lab** takes one fixture and one model size. Set GROQ_API_KEY only in Actions secrets. A separate credential-free job collects the online and offline traces. Omega's Repairer uses Tirion to select asset indices. A second Omega agent using Groq structured output picks a file to delete. Only the proposal job receives a model credential. A new runner inserts the chosen paths into a copy of the actual precache array, reruns offline, removes the witness file in another installation and requires the task to break. Download the patch and inspect it. No patch is sent upstream.
3. **Replay a native repair** accepts an existing proposal run ID and fixture. It reuses that decision unchanged and tests a fresh upstream checkout. Check that the source run and replay use the same fixture revision. The associated SonarQube gate analyzes TaskPack on main, not either upstream project.
4. Open **Proof lab** in the dashboard to inspect recorded examples. The gallery is versioned. It does not stream workflow results. Compare the pinned commit and agent trace IDs to the linked GitHub artifacts.

## Why the distinction matters

[Controlled comparison](https://github.com/SahilRakhaiya05/TaskPack/actions/runs/50737571003) uses three rules. The first caches only failed requests. A missing parent can prevent a child request ever being made. The second treats a cached pathname as coverage for every version. Browser caches can use the complete query string. The third keeps exact URL versions and excludes 13-digit v timestamps, a fixture-specific heuristic. All three are deterministic. The final rule adds 17 assets on SaiU and 2 on Hush. The 18-entry SaiU agent patch also restores navigation but retains one redundant build timestamp. Do not claim a smaller patch or superior accuracy for AI. None of the results prove minimality.

## Connect another app

For a simple static build, place a copy under the repository root and open Settings → Connect an app. Choose the entry page, starting cache paths, one optional click and the result text. Download both files and use them at the root of a separate checkout. Use the CLI or dashboard to test. Add fill, press and further click steps to the JSON for richer tasks. The basic path generates a Workbox test worker.

For a custom native service worker, adapt bench/apps.json with a reviewed repository, immutable commit, static root, workflow and precache array. The adapter supports a root sw.js and a single literal array declared as const NAME = [. It does not parse arbitrary JavaScript. Keep query versions, test the online control first, and require a specific visible result. Update the workflow's app choices and review the generated patch. Use only trusted public test builds with no personal data. Private web sessions, server APIs, cross-origin data and arbitrary website URLs are outside this adapter.

## Attribution

Screenshots show the pinned upstream applications. Their MIT notices are included alongside the images under web/proof. No current-release bug is claimed.
