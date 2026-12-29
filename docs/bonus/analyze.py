"""Recompute summaries, figures and anonymized paired rating sheets."""
import csv, pathlib, random, statistics as st, re, sys
from run import CASES, MODELS, DATA
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else DATA)
CA={c['id']:c for c in CASES}
def rows(name):
    # Count embedded line breaks once, even on Git checkouts with autocrlf.
    with (ROOT/name).open(encoding='utf-8-sig', newline=None) as f:
        return list(csv.DictReader(f))
def write(name,data):
    with (ROOT/name).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(data[0]))
        w.writeheader()
        w.writerows(data)
def hits(c,text):
    groups=CA[c]['checks'].split('|')
    return [any(k.lower() in text.lower() for k in g.split('/')) for g in groups]
def group(data,m,t=''):
    return [r for r in data if r['model']==m and r['id'].startswith(t)]
def derive(r):
    text=r['output']
    ok=not r['error']
    valid=ok and 0<len(text)<=300 and bool(text.strip()) and not re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f]',text)
    keys=hits(r['id'],text)
    return dict(order=r['order'],model=r['model'],id=r['id'],round=r['round'],
                seconds=float(r['seconds']),success=int(ok),valid=int(valid),
                within200=int(valid and len(text)<=200),chars=len(text),hits=sum(keys),
                total=len(keys),coverage=100*sum(keys)/len(keys),complete=int(all(keys)),
                exact_copy=int(text.strip()==CA[r['id']]['input'].strip()),
                stopped_by_limit=int(r['reason']=='length'))
def stats(data,m,t):
    g=group(data,m,t)
    good=[r for r in g if r['success']]
    times=[r['seconds'] for r in good]
    return dict(model=m,task=t or 'all',n=len(g),success=len(good),
                valid=sum(r['valid'] for r in g),within200=sum(r['within200'] for r in g),
                mean_s=round(st.mean(times),3),median_s=round(st.median(times),3),
                p95_s=round(float(np.percentile(times,95)),3),
                mean_chars=round(st.mean(r['chars'] for r in good),1),
                coverage=round(st.mean(r['coverage'] for r in g),2),
                complete=sum(r['complete'] for r in g),
                copies=sum(r['exact_copy'] for r in g),
                length_stops=sum(r['stopped_by_limit'] for r in g))
def sheets(raw):
    rng=random.Random(1127)
    pairs=[(c,r) for c in CA for r in '123']
    rng.shuffle(pairs)
    blind=[];key=[]
    for i,(c,r) in enumerate(pairs,1):
        pair=[x for x in raw if x['id']==c and x['round']==r]
        rng.shuffle(pair)
        for letter,item in zip('AB',pair):
            code=f'{i:02d}{letter}'
            blind.append(dict(编号=code,任务='回顾' if c.startswith('R') else '划词',输入=CA[c]['input'],
                              回答=item['output'],准确性='',完整性='',流畅性='',幻觉='',依据=''))
            key.append(dict(code=code,order=item['order'],model=item['model'],id=c,round=r))
    if not (ROOT/'blind.csv').exists():
        write('blind.csv',blind)
    write('key.csv',key)

def plot(data,summaries):
    plt.rcParams.update({'font.sans-serif':['Microsoft YaHei','SimHei','DejaVu Sans'],'axes.unicode_minus':False})
    dest=ROOT.parent/'figures';dest.mkdir(exist_ok=True)
    colors=['#17685C','#B65328']
    ink='#163A37'
    for mode in [0,1]:
        fig,axes=plt.subplots(1,2,figsize=(11.6,5.8),dpi=160)
        fig.subplots_adjust(left=.085,right=.965,top=.74,bottom=.21,wspace=.28)
        fig.text(.045,.90,['每道题要等多久？','回答长度与规则命中情况'][mode],fontsize=19,weight='bold',color=ink)
        fig.text(.045,.824,['每个点为同一题 3 次响应时间的中位数，横线连接同一题的两个模型。','每类任务各 30 次。关键词只反映字面匹配，不能判定语义是否正确。'][mode],fontsize=10,color='#506460')
        for j,m in enumerate(MODELS):
            fig.text(.72+.128*j,.907,'●  '+m.split(':')[-1].upper(),color=colors[j],fontsize=12,weight='bold')
        for k,ax in enumerate(axes):
            ax.spines[:].set_visible(False)
            ax.tick_params(length=0,pad=7,labelcolor=ink)
            ax.grid(axis='x',color='#E3EBEA',linewidth=.8)
            ax.set_axisbelow(True)
            if mode==0:
                t='RW'[k]
                ax.set_title(['前情回顾  /  秒','划词解释  /  秒'][k],loc='left',fontsize=12,color=ink,pad=12)
                ids=[c for c in CA if c.startswith(t)]
                for i,c in enumerate(ids):
                    v=[st.median(r['seconds'] for r in group(data,m,c) if r['success']) for m in MODELS]
                    ax.plot(v,[i,i],lw=2,color='#B4C7C4')
                    for j,x in enumerate(v):ax.scatter(x,i,s=45,c=colors[j],zorder=3)
                ax.set_yticks(range(10),ids)
                ax.invert_yaxis();ax.set_xlim(left=0)
            else:
                ax.set_title(['平均输出字符数','比例  /  %'][k],loc='left',fontsize=12,color=ink,pad=12)
                cats=[('R','mean_chars','回顾'),('W','mean_chars','划词')] if not k else [('','success','请求成功'),('','valid','应用合格'),('','within200','≤200 字'),('R','coverage','回顾关键词'),('W','coverage','划词关键词')]
                for i,(t,field,label) in enumerate(cats):
                    for j,m in enumerate(MODELS):
                        r=next(x for x in summaries if x['model']==m and x['task']==(t or 'all'))
                        v=r[field] if field in ['coverage','mean_chars'] else 100*r[field]/r['n']
                        y=i+(j-.5)*.34
                        ax.barh(y,v,height=.27,color=colors[j])
                        ax.annotate(f'{v:.1f}',(v,y),xytext=(5,0),textcoords='offset points',va='center',fontsize=9,color=ink)
                ax.set_yticks(range(len(cats)),[x[2] for x in cats])
                ax.invert_yaxis();ax.set_xlim(0,119 if k else ax.get_xlim()[1]*1.15)
        if mode==0:
            limit=max(ax.get_xlim()[1] for ax in axes)
            for ax in axes:ax.set_xlim(0,limit)
        fig.text(.045,.055,'YOYO 阅读    /    Qwen2.5 本机实测     ·     20 题 × 2 模型 × 3 轮     ·     不含预热',color='#526562',fontsize=10)
        fig.savefig(dest/['latency.png','outputs.png'][mode])
        plt.close(fig)

if __name__=='__main__':
    raw=rows('raw.csv')
    assert len(raw)==120 and len({(r['model'],r['id'],r['round']) for r in raw})==120
    data=list(map(derive,raw))
    summary=[stats(data,m,t) for t in ['R','W',''] for m in MODELS]
    write('metrics.csv',data);write('summary.csv',summary)
    sheets(raw)
    plot(data,summary)
