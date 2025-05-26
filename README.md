# PromptTrace Evaluator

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

The initial page displays a saved example. Use **Evaluate prompts** for a new result. The browser saves each run under outputs/runs with separate input and result files. Previous runs reopens reports and does not restore input fields. The command line defaults to outputs. Only use trusted files. Uploads and results remain locally in plain text or their original format, including any partially completed run. For upload-enabled projects keep the batch below 32 MB.

## Verification

Run python -m unittest -v to exercise core functions, the local server, an end-to-end run and downloads. Tests use temporary folders. The base path is tested on Windows with Python 3.12. The supplied examples are for checking the workflow. They do not establish accuracy on a real dataset.

The live LLM endpoint requires credentials and can incur charges. It was tested with a simulated response only.

## Command line

Run versioned prompt comparisons against saved responses or a chat completions endpoint. Group failures by prompt and preserve content-addressed traces.

## Quick start

Run in this directory with Python 3.11 or 3.12. A virtual environment is recommended.

~~~sh
python -m pip install -r requirements.txt
python main.py
python -m unittest -v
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
