# pull the raw tool result of the enhance speech call out of the session log
import sys,json
sys.stdout.reconfigure(encoding='utf8')
p=r"~\.claude\projects\C--Users-PC-AppData-Local-Claude-Data-claude-pzs8sxrjxfjjc-scratch-workspaces-0138798a-4ed6-40d4-bab9-aaea7e4a1b7d-5e453ca0-039a-4f2a-9569-c3a38a53b62d-scratch-2026-10-30-9b0d4f\e8479ece-34b3-42b3-813e-a0eb59c9ce6f.jsonl"
n=0
for line in open(p,encoding='utf8'):
    if 'enhanceSpeechPoll' not in line and '07b900ec' not in line: continue
    try: d=json.loads(line)
    except Exception: continue
    msg=d.get('message',{})
    c=msg.get('content')
    if isinstance(c,list):
        for b in c:
            if b.get('type')=='tool_result':
                t=b.get('content')
                if isinstance(t,list): t=" ".join(x.get('text','') for x in t if isinstance(x,dict))
                if t and ('enhanceSpeechPoll' in t or '07b900ec' in t):
                    print('--- tool_result',d.get('timestamp')); print(t[:4000]); n+=1
    if n>=3: break
