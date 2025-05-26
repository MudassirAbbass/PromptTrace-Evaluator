import argparse
import hashlib
import json
import os
import re
import time
import urllib.request
from collections import Counter
from pathlib import Path
from report import save


def digest(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()


def words(text):
    return ' '.join(re.findall(r'\w+', text.casefold()))


def contains(text, part):
    return bool(words(part)) and f' {words(part)} ' in f' {words(text)} '


def evaluate(reply, case):
    if case['expected'] is None:
        return [] if words(reply) == 'unknown' else ['failed_abstention']
    failures = []
    if not contains(reply, case['expected']):
        failures.append('missed_reference')
    if not contains(case['evidence'], reply):
        failures.append('not_exact_extract')
    return failures


def complete(model, prompt, endpoint):
    data = {'model': model, 'temperature': 0, 'messages':[{'role':'user', 'content':prompt}]}
    request = urllib.request.Request(endpoint, data=json.dumps(data).encode(), headers={
        'Content-Type':'application/json', 'Authorization':'Bearer '+os.environ['LLM_API_KEY']})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)['choices'][0]['message']['content']


def extractive(template,case):
    # A transparent baseline for testing instruction changes without an API.
    stop={'what','where','who','when','how','is','the','a','an','in','at','it','on','of','why'}
    keys=set(words(case['question']).split())-stop
    lines=[s.strip() for s in re.split(r'(?<=[.!?])\s+|\n+',case['evidence']) if s.strip()]
    if not lines:
        return 'UNKNOWN'
    score=lambda s:len(keys & set(words(s).split()))
    best=max(lines,key=score)
    if 'unknown' in words(template).split() and score(best)<len(keys):
        return 'UNKNOWN'
    if 'briefly' in words(template).split():
        return ' '.join(best.split()[-3:])
    return best


def run(suite, model=None, endpoint=None, repeat=1, extract=False):
    if not suite['prompts'] or not suite['cases'] or repeat < 1:
        raise ValueError('Need cases and positive repetitions')
    if len({c['id'] for c in suite['cases']}) != len(suite['cases']):
        raise ValueError('Duplicate case id')
    summary, rows = {}, []
    for version, template in suite['prompts'].items():
        errors = Counter()
        passed = 0
        for case in suite['cases']:
            prompt = template.format(question=case['question'], evidence=case['evidence'])
            for trial in range(repeat):
                start = time.perf_counter()
                answer = complete(model, prompt, endpoint) if model else (extractive(template,case) if extract else case['replay'][version])
                elapsed = time.perf_counter() - start
                fail = evaluate(answer, case)
                errors.update(fail)
                passed += int(not fail)
                rows.append(dict(version=version, case=case['id'], trial=trial+1, prompt=prompt,
                                 answer=answer, expected=case['expected'], failures=fail,
                                 api_ms=round(elapsed*1000, 2) if model else None))
        n = len(suite['cases']) * repeat
        summary[version] = dict(prompt_sha256=digest(template), passed=passed, attempts=n,
                                pass_rate=passed/n, failures=dict(errors))
    return dict(suite_sha256=digest(suite), mode=model or ('extractive baseline' if extract else 'fixture replay'), versions=summary, traces=rows)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--suite', type=Path, default=Path('suite.json'))
    p.add_argument('--out', type=Path, default=Path('outputs'))
    p.add_argument('--model')
    p.add_argument('--endpoint')
    p.add_argument('--repeat', type=int, default=1)
    p.add_argument('--extractive',action='store_true')
    a = p.parse_args()
    if a.extractive and a.model:
        p.error('Use a single evaluation mode')
    if bool(a.model) != bool(a.endpoint) or (a.endpoint and not a.endpoint.startswith('https://')):
        p.error('Supply both --model and a trusted HTTPS --endpoint for live testing')
    result = run(json.loads(a.suite.read_text(encoding='utf8')), a.model, a.endpoint, a.repeat, a.extractive)
    save(a.out, result)
    version = digest(result)
    (a.out / f'{version}.json').write_text(json.dumps(result, indent=2), encoding='utf8')


    import csv
    with (a.out/'comparison.csv').open('w',newline='',encoding='utf8') as f:
        writer=csv.writer(f)
        writer.writerow(['version','attempts','passed','pass_rate','failures'])
        for name,row in result['versions'].items():
            writer.writerow([name,row['attempts'],row['passed'],row['pass_rate'],json.dumps(row['failures'])])
    with (a.out/'traces.csv').open('w',newline='',encoding='utf8') as f:
        writer=csv.DictWriter(f,fieldnames=list(result['traces'][0]))
        writer.writeheader()
        writer.writerows(result['traces'])
