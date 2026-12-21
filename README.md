# TaskPack

TaskPack checks whether named browser tasks work with the application server disconnected. When a file is missing from a Workbox precache it proposes a small manifest change, tests a clean installation, and leaves the original source alone.

This prototype was built with Codex. The optional Tirion repair mode requires a configured provider. The default mode uses a deterministic rule. See the [Actions runs](https://github.com/SahilRakhaiya05/TaskPack/actions) for verification.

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

## Optional integrations

Set TIRION_BIN to the installed executable or install tirion on PATH. Configure a provider in Tirion or set GROQ_API_KEY privately in the runner environment. The environment-key path selects Groq's openai/gpt-oss-120b model. The command requests one JSON manifest from Tirion with tools disabled. It sends workflow names and asset paths to your configured provider. A failed request is reported and never replaced with the rule-based result.

For SonarQube Cloud set SONAR_PROJECT_KEY and, where needed, SONAR_TOKEN in the environment before starting the dashboard. The report reads the project's current gate. Repository Actions variables SONAR_PROJECT_KEY and SONAR_ORGANIZATION plus Actions secret SONAR_TOKEN enable the separate CI quality job. Without them it is skipped. CI runs the browser demo with no provider credentials. No quality gate settings are modified.

## Evidence and scope

An experimental historical reuse hypothesis is not used to approve repairs. This prototype runs deterministic Omega tools. It has not demonstrated an unattended six-hour agent team, live model repair, or a passing event gate on main. For a qualifying project, review [the official event requirements](https://www.wemakedevs.org/hackathons/nightshift/rules) before submission.

### Hosted model opt-in

The CI workflow verifies a pinned Tirion binary and archive checksum on Ubuntu. A normal run uses the rule-based repair without model credentials. To request the hosted repair on a trusted build, save GROQ_API_KEY as a private Actions secret and set the repository Actions variable TASKPACK_ENABLE_TIRION to true. Push a reviewed change on main or re-run the workflow with the updated settings. This replaces the rule step and may incur model usage. The model job fails if the key is missing or the candidate has the wrong author. Turn the variable off after testing to return to credential-free runs. Manual workflow dispatch in GitHub's UI requires the workflow to be available on the default branch.
