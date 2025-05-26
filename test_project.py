import unittest, tempfile, json
from pathlib import Path
import main as m


class Tests(unittest.TestCase):
    def test_abstention(self):
        self.assertFalse(m.evaluate('Unknown.', {'expected':None}))
        self.assertTrue(m.evaluate('Unknown but Tuesday', {'expected':None}))

    def test_boundary(self):
        self.assertFalse(m.contains('123', '12'))
        self.assertTrue(m.contains('Hall C.', 'Hall C'))

    def test_api_contract(self):
        from unittest.mock import patch, MagicMock
        import io
        body = {'choices':[{'message':{'content':'test reply'}}]}
        stub = MagicMock()
        stub.__enter__.return_value = io.BytesIO(json.dumps(body).encode())
        with patch.dict(m.os.environ, {'LLM_API_KEY':'fake-key'}), patch.object(m.urllib.request, 'urlopen', return_value=stub) as send:
            self.assertEqual(m.complete('model','example','https://example.invalid'), 'test reply')
            data = json.loads(send.call_args.args[0].data)
            self.assertEqual(data['messages'][0]['content'], 'example')

    def test_repeat(self):
        s = json.loads(Path('suite.json').read_text())
        result = m.run(s, repeat=2)
        self.assertEqual(result['versions']['v2']['passed'], 6)
        self.assertEqual(result['versions']['v1']['passed'], 2)


    def test_local_prompt_effect(self):
        case={'question':'What is the fee?', 'evidence':'Registration is open.'}
        self.assertEqual(m.extractive('say UNKNOWN',case),'UNKNOWN')
        self.assertEqual(m.extractive('quote',case),'Registration is open.')
