# TaskPack

TaskPack checks whether named browser tasks work with the application server disconnected. When a file is missing from a Workbox precache it proposes a small manifest change, tests a clean installation, and leaves the original source alone.

This prototype was built with Codex. The optional Tirion repair mode requires a configured provider. The default mode uses a deterministic rule. See the [Actions runs](https://github.com/SahilRakhaiya05/TaskPack/actions) for verification.

## Proof lab

Open **Proof lab** to switch between the original online task, the disconnected app, the proposed repair and the removal test. Inspect the [native integration guide and comparison](docs/native.md) for how to reproduce each result. To try your own static build, open **Settings → Connect an app**. The two configuration downloads do not overwrite your project.

## Try it

Use Node 22.18 or later. Node 22.22 is the tested version. On Windows, double-click Start-TaskPack.cmd when the dashboard is stopped. On a new checkout run

```sh
npm ci
npx playwright install chromium --only-shell
npm run doctor
npm start
```

Open [the local dashboard](http://127.0.0.1:4317). Choose **Run check**, select **Manifest repair**, enable single-file comparison and the crash drill, and press **Start check**. Multiple Chromium launches take time. Open the checklist row to compare screenshots. Inspect the candidate diff before downloading it. **Report** downloads the Markdown summary. Run history retains failed checks as well as successful checks.

The included Field Atlas example is an intentionally incomplete static app for a station inspection. The site brief and parts search are cached. The inspection checklist is missing. The fixture is synthetic. No customer's application or equipment is involved.

## Command line

```sh
npm test
npm run check -- --audit
npm run check -- --crash --sweep
npm run check -- --tirion
npm run check -- --resume RUN_ID
```

The audit exits nonzero for the broken example. An expected failing control is not an approval. The repair command returns success for a verified original or a candidate ready for human review. It never merges. Inspect runs/RUN_ID/state.json, report.md, candidate.json, repair.patch and the PNG evidence. Browser evidence can contain data visible on the tested pages. Runs are ignored by git. Use disposable builds and non-sensitive data.

The CLI and dashboard share the run directory. Avoid operating both concurrently. Use the dashboard stop and resume controls for manual interruption. A crash drill kills a real worker after the first offline test. The supervisor launches a new process with an Omega workflow checkpoint and a file-backed tool journal. Completed stages and individual sweep probes are cached. Interrupted work inside a stage can repeat. A changed build or runner invalidates resume. Do not use this as an exactly-once guarantee for external side effects.

## Bring your own project

Use a trusted, disposable, local static build under this repository. Edit taskpack.json. Set site to the public file directory and manifest to a separate JSON file with a files array of root-relative asset paths. Configure entry, an optional shared ready CSS selector, and a positive budget in uncompressed bytes. Name each workflow and specify actions and a final assertion. Supported actions are click, fill with value, and press. Assertions require a selector and visible text. See the shipped config for syntax.

TaskPack generates a temporary worker from that manifest. It is for simple static sites with root-relative public assets. This version does not import arbitrary existing service workers, backend APIs, authenticated sessions or multi-origin apps. The test origin drops requests after installation. This is not a system-wide network disconnect. Offline support for untested features is unknown. A missing stylesheet can leave functional assertions green. The tool does not deduce visual equivalence.

## How the stages work

1. Record the resources of each successful online task. Block analysis if a baseline fails.
2. Install a Workbox precache in a new Chromium context per task. Clear the ordinary HTTP cache, cut the origin, set the context offline, and run the same assertions.
3. Propose additions from online requests of failing workflows. The manifest rule and Tirion are distinct explicit modes. Reject unknown paths and any removal.
4. Install the candidate in fresh contexts and verify every configured task. Remove the entry page and each proposed file separately to check that the relevant task fails as expected.
5. With the sweep enabled, predict failures from observed traces and shared startup. Save predictions before testing every file against every task in reverse order. Show disagreements and withhold a recommendation if any occur. This is a benchmark mode. It incurs both sets of probes and is not a speedup for the complete run.
6. Write evidence and a proposed patch. Review with git apply --check before applying anything. A passing project snapshot is not approval of the patch.

## Hosted verification

Pushes to main run the deterministic repair and a separate quality check. SonarQube Cloud analyzes this project automatically. The Actions check looks up the analysis for the Git commit and requires its own gate status to be OK. The dashboard reads a project snapshot using SONAR_PROJECT_KEY. A passing gate for main does not certify an unmerged candidate. Forks need their own Sonar project key in check.yml.

For live repair, install Tirion and configure its provider or set GROQ_API_KEY privately. Use TIRION_BIN to override the executable. On GitHub, add GROQ_API_KEY as a repository secret and dispatch **TaskPack offline verification** on main with **hosted** selected. Ordinary pushes never request the model. Hosted runs use a checksum-pinned Tirion CLI, Groq and openai/gpt-oss-120b. Workflow names and public asset paths go to the provider. Use non-sensitive fixtures. Model usage can incur charges.

Omega runs two separate agents through the Tirion CLI. Repairer compares online and offline traces and proposes a minimal list of additions. Witness sees online requests and the proposed additions, then chooses which task should break if each file disappears. A deterministic validator rejects unsupported choices. Chromium tests each prediction, then checks every file against every task. A rejected candidate stops the run without a rule-based fallback.

## Overnight test

Dispatch **TaskPack hosted night shift** on main. Leave **smoke** selected for a short rehearsal. Clear it for the full test. Compact and desktop jobs run sequentially on separate hosted runners. Each job repeats the crash drill and live repair, installs the candidate into a persistent Chromium profile, clears the HTTP cache and disconnects the origin. Every five minutes for three hours it checks three workflows, rotating the order and restarting Chromium on alternate rounds without reinstalling. Every navigation must come from the service worker.

A full successful run records 222 task checks and 36 browser restarts across two installations. These are expected counts. See the run summary and artifacts for observed results. The morning job requires six combined observation hours, four distinct Omega traces, two recovered workers and successful assertions. The model agents work during repair and test selection. The time-based checks run in an Omega tool. This measures offline durability on a synthetic fixture, not six hours of continuous model inference or testing independent production apps.

## Submission evidence

The initial prototype was developed with Codex. [Tirion build run 50734043131](https://github.com/SahilRakhaiya05/TaskPack/actions/runs/50734043131) authored src/summary.mjs, which counts distinct restarts and groups failures for morning review. Keep build evidence separate from repair traces. Confirm the assigned event quality gate and eligibility against the [Night Shift rules](https://www.wemakedevs.org/hackathons/nightshift/rules). A demo should show a real failed task, the worker interruption, recovery, the patch, negative controls and the actual gate for the submitted revision.
