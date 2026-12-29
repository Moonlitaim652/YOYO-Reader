"""Validate the published data and derived tables without contacting Ollama."""
import json, itertools, pathlib, datetime
from unittest.mock import patch
from analyze import CA, MODELS, rows, derive, stats, ROOT, hits
import run
from matplotlib.image import imread

def verify_protocol():
    # Frozen from c8046b1. Exercise the real request builder without a server.
    baseline = json.loads(pathlib.Path(__file__).with_name('protocol.json').read_text(encoding='utf8'))
    assert MODELS == baseline['models']
    for kind, system in baseline['system'].items():
        sample = {'id': kind + '01', 'input': '示例材料'}
        with patch.object(run, 'call') as send:
            run.chat(MODELS[0], sample, 101)
            send.assert_called_once_with('chat', {
                'model': MODELS[0], 'stream': False, 'keep_alive': '15m',
                'options': {**baseline['options'], 'seed': 101},
                'messages': [{'role': 'system', 'content': system},
                             {'role': 'user', 'content': sample['input']}],
            })


def verify():
    if not __debug__:
        raise RuntimeError('Run without -O to enable validation')
    verify_protocol()
    assert set(CA)=={f'{t}{i:02d}' for t in 'RW' for i in range(1,11)}
    assert hits('R03','9分钟 十分钟 难度')==[True]*3
    assert not any(hits('R03',''))
    raw=rows('raw.csv')
    assert len(raw)==120
    assert {(r['model'],r['id'],r['round']) for r in raw}==set(itertools.product(MODELS,CA,'123'))
    meta=json.loads((ROOT/'environment.json').read_text(encoding='utf8'))
    assert len(meta['warmups'])==6 and len({v['digest'] for v in meta['models'].values()})==2
    for i,r in enumerate(raw,1):
        assert int(r['order'])==i and int(r['seed'])==100+int(r['round'])
        assert datetime.datetime.fromisoformat(r['time']).tzinfo
        assert float(r['seconds'])>0
        if not r['error']:
            assert int(r['tokens'])>0 and int(r['eval_ns'])>0
    for k in range(3):
        start=k*40
        assert [r['id'] for r in raw[start:start+20]]==[r['id'] for r in raw[start+20:start+40]]
    d=list(map(derive,raw))
    for actual,expected in [(rows('metrics.csv'),d),(rows('summary.csv'),[stats(d,m,t) for t in ['R','W',''] for m in MODELS])]:
        assert actual==[{k:str(v) for k,v in x.items()} for x in expected]
    key=rows('key.csv'); blind=rows('blind.csv')
    assert len(key)==len(blind)==120 and len(set(x['order'] for x in key))==120
    for a,b in zip(key,blind):
        r=raw[int(a['order'])-1]
        assert a['code']==b['编号'] and a['model']==r['model'] and b['回答']==r['output'] and b['输入']==CA[r['id']]['input']
    for filename in ['outputs.png','latency.png']:
        img=imread(ROOT.parent/'figures'/filename)
        assert img.shape[1]>=1500 and img.std()>.02
    print('PASS: 20 cases, 120 paired records, 6 warmups, summaries, blind sheets and 2 charts')

if __name__=='__main__':verify()
