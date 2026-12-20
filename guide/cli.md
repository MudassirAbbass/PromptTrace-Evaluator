# PromptTrace Evaluator command line

Run commands from the repository root. This guide covers **Replay answers** and its command-line equivalents. The model-backed interface uses `python server.py`.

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
