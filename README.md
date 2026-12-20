# PromptTrace Evaluator

Measure what changes when the same retrieval question receives a different instruction prefix. Compare both variants against the expected article and investigate individual misses.

[MiniLM L6 · int8](study.py) · SQuAD 1.1 · [Command-line guide](guide/cli.md) · [Run locally](#run-locally)

![PromptTrace Evaluator — Split test](guide/screenshots/split-test.jpg)

## Investigate a regression

Keep A as the original question. Edit the prefix in B, choose an abstention threshold and evaluate. Open **Failure explorer** to isolate regressions, recoveries or abstentions. A regression means A returned the expected article and B missed it. Rank tracks the expected article even when a variant abstains.

![PromptTrace Evaluator — Failure explorer](guide/screenshots/failure-explorer.jpg)

## Reading a failed case

The two paths use identical MiniLM embeddings for the 24 candidate passages. Score drops count decreases in similarity to the expected paragraph, even if its rank stays first. The split test measures retrieval. Use the replay screen for response evaluation with supplied examples.

### Included reference run

**Original** 21/24 · **Variant** 19/24 · **Score drops** 22

The [reference report](reference.json) opens before the first run. Screenshots show fresh local runs. Measurements can vary between machines.

### Files to keep

Compare the expected source with A and B in results.csv. The rank columns retain the position of the expected source even after abstention. Use the saved-run menu to reopen a result. Download the files you need before deleting a run or signing out.

## Replay answers

Edit the suite and choose saved responses or the local extractive baseline. Review failures and download the comparisons. The live LLM client is available through the command line.

![PromptTrace Evaluator — Replay answers](guide/screenshots/replay-answers.jpg)

See the [CLI guide](guide/cli.md) for inputs, commands and optional dependencies.

## Run locally

Use Python 3.12 in a fresh environment. The first setup needs internet access for packages and checksum-verified assets.

~~~sh
git clone https://github.com/MudassirAbbass/PromptTrace-Evaluator.git
cd PromptTrace-Evaluator
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-service.txt
python fetch_assets.py
python server.py
~~~

On Windows, run `Setup.cmd` once and then `Start.cmd`. In PowerShell, the activation command is `.\.venv\Scripts\Activate.ps1`.

Open [localhost on port 8926](http://127.0.0.1:8926/). The service binds to loopback by default. Set `PORT` to change the port. In VS Code, open [PromptTrace-Evaluator.code-workspace](PromptTrace-Evaluator.code-workspace) and use **Terminal → Run Task** after setup.

## Verification

Run `python -m unittest -v` for the 12 Python tests. To exercise the interface, keep the local server running on its default port. In a second terminal at the repository root, run the following with Node.js and npm installed.

~~~sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/workflow.cjs
~~~

The browser test runs **Split test**, opens **Failure explorer**, submits the example in **Replay answers**, downloads an artifact and checks saved results and narrow-screen layout. It removes its test runs on success. Set `CAPTURE=1` to refresh the three screenshot files.

## Code and storage

- [frontend/](frontend/) contains the browser interface. [server.py](server.py) serves it with Flask and Waitress, manages sessions and indexes runs in SQLite.
- [study.py](study.py) runs MiniLM L6 · int8 on SQuAD 1.1. [fetch_assets.py](fetch_assets.py) defines asset URLs and SHA-256 checks.
- [app.py](app.py) handles inputs for **Replay answers**. [main.py](main.py) is the corresponding CLI. Run `python app.py` for that workflow alone.
- Local assets live in `assets/`. Service files stay under `outputs/service/` unless `DATA_DIR` is set. The browser cookie identifies the session. The service retains up to 50 runs per session and cleans expired runs after seven days. Files are unencrypted. Use non-sensitive data only.

The [Dockerfile](Dockerfile) uses internal port 8080 and `/data`. For private network hosting, configure `WORKSPACE_KEY` with at least 24 random characters, terminate TLS, enable `SECURE_COOKIES=1` and use one process per writable data directory. The shared key is a workspace gate. It does not provide per-user accounts. `PUBLIC_DEMO=1` restricts custom uploads when no key is set.

## Data and model credits

- [SQuAD 1.1](https://rajpurkar.github.io/SQuAD-explorer/), Rajpurkar et al., CC BY-SA 4.0. The evaluation samples the first paragraph of each of 24 development articles from Wikipedia. Excerpts, queries and derivative dataset material in the sample report retain the source licence.
- [Xenova MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2), quantized all-MiniLM-L6-v2 from sentence-transformers. Attention-masked mean pooling, 128-token limit, unit normalization.
- Model and dataset downloads are pinned by SHA-256. Upstream licences and attribution requirements continue to apply. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
