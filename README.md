# PromptTrace

Compare a question with a prefixed version across a labelled retrieval set. The **Model study** tab runs MiniLM L6 · int8 on SQuAD 1.1. **Custom workspace** opens the separate original workflow with user-configurable inputs. The model study does not replace the algorithm in the custom workspace.

## Start the service

Use a clean Python 3.12 environment from this folder. Downloads happen during setup. Inference runs locally without contacting an external inference API.

~~~sh
python -m pip install -r requirements-service.txt
python fetch_assets.py
python -m unittest -v
python server.py
~~~

Open http://127.0.0.1:8080 in a browser. Change the abstention threshold control and select **Evaluate variants**. Use the history selector to reopen an earlier result, export it or delete the run. Inputs are limited to 1,200 characters in the study and 10 MB total uploads in the service UI. The initial result is a saved run, identified in the interface.

## Measured example

Original 21/24 · Variant 19/24 · Score drops 22

Top-1 retrieval on one labelled question per article. The variant changes the query prefix. This measures retrieval, not generation.

[Reference report](reference.json) · [Implementation](study.py) · [Verification and downloads](fetch_assets.py)

Results are illustrative and specific to the selected records and runtime. Rerun on representative data before relying on results. A model or metric change can also change the comparison.

## Sources

- [SQuAD 1.1](https://rajpurkar.github.io/SQuAD-explorer/), Rajpurkar et al., CC BY-SA 4.0. The evaluation samples the first paragraph of each of 24 development articles from Wikipedia. Excerpts, queries and derivative dataset material in the sample report retain the source licence.
- [Xenova MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2), quantized all-MiniLM-L6-v2 from sentence-transformers. Attention-masked mean pooling, 128-token limit, unit normalization.
- Model and dataset downloads are pinned by SHA-256. Upstream licences and attribution requirements continue to apply. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## Deployment and data handling

Build with Docker from this directory. For a private deployment, configure a random WORKSPACE_KEY of at least 24 characters through the hosting secret manager, set SECURE_COOKIES=1, terminate TLS at a reverse proxy, and mount a writable DATA_DIR for UID 10001. PORT defaults to 8080. GET /healthz checks SQLite and the presence of the assets. Use one instance and one WSGI process per data directory. No raw credentials should be committed.

The included Render blueprint is for a **public, temporary study preview**. It restricts custom uploads. The preview has no guaranteed persistence. Omit PUBLIC_DEMO and set the workspace key for private runs. Requests use browser-specific random HTTP-only cookies. A shared key is a workspace gate, not individual account management. Losing the cookie loses access to earlier runs. Download artifacts before signing out.

SQLite indexes runs and generated files live under DATA_DIR. Records are stored unencrypted at the application layer. Old runs expire after seven days and cleanup occurs on subsequent visits. The service limits retained runs to 50 per session and 500 total. Only one experiment runs at a time. For a live deployment configure backups, a disk quota, TLS, external rate limits, service monitoring and retention controls. Never submit confidential or identifiable data to the public preview.

## Lightweight desktop mode

The original desktop launcher runs the custom workflow only. Follow the instructions below for that mode and for optional backends.


## Open this project

This folder runs independently. Extract it completely. On Windows double-click Start.cmd. If Python packages are missing, use Setup.cmd to create a local virtual environment and install the base dependencies, then reopen Start.cmd. Python 3.11 or 3.12 is recommended. Where the installed Codex runtime is available, the launcher can use it directly. No other project directory is needed.

On any supported desktop, run these commands in this directory using the same Python environment.

~~~sh
python -m pip install -r requirements.txt
python app.py
~~~

The app opens in your browser on a loopback address. If it does not open, use the URL printed in the terminal. Keep the terminal open while working and press Ctrl+C to exit.

## Workflow

Edit the suite and choose saved responses or the local extractive baseline. Review failures and download the comparisons. The live LLM client is available through the command line.

The initial page displays a saved example. Use **Evaluate prompts** for a new result. The browser saves each run under outputs/runs with separate input and result files. Previous runs reopens reports and does not restore input fields. The command line defaults to outputs. Only use trusted files. Uploads and results remain locally in plain text or their original format, including any partially completed run. For upload-enabled projects keep the batch below 10 MB.

## Verification

Run python -m unittest test_app test_project to exercise core functions, the local server, an end-to-end run and downloads. Tests use temporary folders. The base path is tested on Windows with Python 3.12. The supplied examples are for checking the workflow. They do not establish accuracy on a real dataset.

The live LLM endpoint requires credentials and can incur charges. It was tested with a simulated response only.

## Command line

Run versioned prompt comparisons against saved responses or a chat completions endpoint. Group failures by prompt and preserve content-addressed traces.

## Quick start

Run in this directory with Python 3.11 or 3.12. A virtual environment is recommended.

~~~sh
python -m pip install -r requirements.txt
python main.py
python -m unittest test_app test_project
~~~

The default run uses local examples. Results go in `outputs/`. Repeating a command can replace its reports. Use `--out DIRECTORY` to keep runs separate.

## Design a suite

Edit suite.json. Each case requires a unique ID, evidence, a question and an expected phrase or null for unanswerable. Replay needs one saved answer per prompt version. The sample responses are hand-written fixtures. An answer must contain the expected phrase and be an exact contiguous passage after token normalization. Unanswerable cases must return UNKNOWN. This strict rubric penalizes paraphrases and is not a general truth checker.

For live runs set LLM_API_KEY privately in your environment and use the following with your provider's URL and model. Each case and prompt combination makes one paid request per repeat. Prompts leave your machine. Traces store prompts and answers in clear text. Never include secrets or sensitive data.

~~~sh
python main.py --suite suite.json --model MODEL_ID --endpoint https://provider.example/v1/chat/completions --repeat 2
~~~

Temperature zero does not guarantee identical outputs. Change the version name whenever editing a template. Compare prompt and suite hashes to track changes.

Use python main.py --extractive to run an offline rule-based baseline. It selects the sentence with most keyword overlap. UNKNOWN requires complete term coverage and briefly returns the last three words. These are the only two instructions it understands. Use the API command for actual LLM evaluation. The comparison.csv summary and traces.csv preserve failures and responses.
