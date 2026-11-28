# FX: every sound effect spotted to the same animation keys as before, now mostly non-tonal UI from Botanica v4 and a good deal louder. printed with a light shared room
import sys,os,json,time,csv,re
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
def nn(s): return re.sub(r'\s+',' ',s.rsplit('.',1)[0]).strip().lower()
CAT={}
for p in (r"<scratch>",r"<scratch>"):
    for e in json.load(open(p,encoding='utf8')): CAT.setdefault(nn(e['name']),e)
def entry(name):
    k=nn(name+'.x')
    if k in CAT: return CAT[k]
    for c,e in CAT.items():
        if c.startswith(k): return e
    raise KeyError(name)
_cache={}
def load(name):
    if name not in _cache:
        e=entry(name); _cache[name]=(decode_any(e['path'],sr=SR).astype(np.float64),e)
    return _cache[name]
_prep={}
def prep(name,st=0.0,hp=None,lp=None,dur=None,fade=0.05):
    k=(name,round(st,3),hp,lp,dur,fade)
    if k in _prep: return _prep[k]
    x,e=load(name); r=1.0
    if abs(st)>0.01:
        r=2**(st/12.0); x=resample_ratio(x,r)
    on=e['on']/r; tp=e['tpk']/r
    if hp: x=apply_eq(x,[('hp',hp,0.541,0),('hp',hp,1.307,0)],SR)
    if lp: x=apply_eq(x,[('lp',lp,0.707,0)],SR)
    if dur:
        a=int((on+dur)*SR)
        if a<x.shape[0]:
            f=int(fade*SR); x=x[:a].copy(); x[-f:]*=np.linspace(1,0,f)[:,None]
    f=min(int(0.01*SR),x.shape[0]//4); x=x.copy(); x[-f:]*=np.linspace(1,0,f)[:,None]
    x=x*undb(-k_momentary_peak(x))
    _prep[k]=(x,on,tp); return _prep[k]
cues=[]
def C(t,name,lvl,anchor='tp',st=0.0,hp=None,lp=None,pan=0,rev=None,dur=None,fade=0.05,tag=''):
    cues.append(dict(t=float(t),name=name,lvl=float(lvl),anchor=anchor,st=float(st),hp=hp,lp=lp,pan=pan,rev=rev,dur=dur,fade=fade,tag=tag))
G='Granular, Button, Select (%d)'
SETS={'tick':[G%23,G%19,G%2,G%16,G%14,G%9],
 'bright':[G%1,G%10,G%11,G%21,G%18],
 'pop':['Magnetic, Button (4)','Magnetic, Button (5)','Magnetic, Button (3)',G%6,G%26,'Magnetic, Button (2)'],
 'click':['Mouse, Cursor, Click (2)','Mechanical, Click (2)','Mouse, Click, Cursor, Button (4)','Mouse, Cursor, Click (3)','Mechanical, Click (3)']}
LV={'tick':-23,'bright':-24,'pop':-21,'click':-24}
JIT=[0,-.35,.25,-.15,.4,-.25,.15]
_rr={k:0 for k in SETS}
def T(t,kind='tick',lvl=None,st=0.0,pan=0,rev=-26,tag=''):
    i=_rr[kind]; _rr[kind]+=1
    C(t,SETS[kind][i%len(SETS[kind])],LV[kind] if lvl is None else lvl,'tp',st=st+JIT[i%len(JIT)],hp=120,pan=pan,rev=rev,tag=tag)
def P(t,st=0.0,lvl=None,pan=0,tag=''): T(t,'pop',lvl,st,pan,tag=tag)
WH={'mid':'Deep, Mini, Whoosh (5)','body':'Deep, Mini, Whoosh (6)','bright':'Deep, Mini, Whoosh (4)','air':'Deep, Mini, Whoosh (3)','pass':'Deep, Mini, Whoosh (9)','soft':'Deep, Mini, Whoosh (10)','low':'Deep, Mini, Whoosh (7)','cold':'Filmkid_Cold AIr Swing'}
def W(t,kind='mid',lvl=-24,hp=150,pan=0,rev=-28,tag=''): C(t,WH[kind],lvl,'tp',hp=hp,pan=pan,rev=rev,tag=tag)
THUMP='Hit Impact (with fx) (9)'; CRACK='Glitch, Impact'; SNAP=G%13
def Stamp(t,lvl=-15,tag=''):
    C(t,THUMP,lvl,'tp',rev=-22,tag=tag+' thump'); C(t,CRACK,lvl-1,'tp',hp=70,rev=-20,tag=tag+' crack'); C(t,SNAP,lvl-4,'tp',hp=800,tag=tag+' snap')
def Small(t,tag=''):
    C(t,THUMP,-20,'tp',rev=-24,tag=tag+' thump'); P(t,lvl=-21,tag=tag)
def Chapter(tc,hit,idx,out,tag,riser=True):
    if riser:
        C(hit,'Riser Granular (1)',-25,'tp',hp=300,rev=-24,tag=tag+' riser'); C(hit,'Riser Faster',-27,'tp',tag=tag+' low rise')
    W(tc+.06,'mid',-24,tag=tag+' card in'); P(idx,tag=tag+' index'); Stamp(hit,-13,tag=tag+' hit')
    if out: W(out,'pass',-25,tag=tag+' card out')
def Sw(t,tag='toggle'): C(t,'Magnetic, Button (5)',-21,'tp',hp=150,rev=-26,tag=tag)
def Check(t,tag=''): C(t,G%12,-21,'tp',hp=150,rev=-24,tag=tag)
DOCK='Friction, Movement, Transform (2)'; TURN='Spin, Rotation, Flip (2)'
# ---------------------------------------------------------------- COLD OPEN
T(1.292,'tick',tag='small line')
Stamp(2.126,-15,tag='NO TEAM')
C(2.875,'Glitch, Flicker, Text (2)',-26,'on',hp=300,tag='flicker')
P(3.75,pan=-.25,tag='SF chip'); W(3.90,'mid',tag='map in')
W(5.05,'bright',-27,pan=(-.35,.35),tag='map pan')
C(6.417,'Count-up (1)',-29,'tp',tag='count')
P(6.292,pan=.3,tag='VA chip'); T(6.333,'bright',tag='small line'); Small(6.458,tag='WHAT WORKED')
W(7.46,'air',-26,tag='back to A-roll')
C(8.126,'Mini list up _1',-25,'on',pan=-.3,tag='name super')
# ---------------------------------------------------------------- CHAPTER 01
Chapter(9.917,10.501,10.167,12.12,'ch01')
# ---------------------------------------------------------------- CALENDAR
W(14.52,'mid',tag='calendar in'); T(14.583,'tick',tag='date')
C(14.75,'Mini list up _2',-26,'on',tag='dots')
P(15.25,tag='shoot day 1'); P(15.417,st=1,tag='shoot day 2')
C(15.667,'Mini list down',-26,'on',tag='dots')
W(17.75,'soft',-25,tag='pull out')
# ---------------------------------------------------------------- DIAGRAM
W(33.85,'pass',tag='diagram in'); C(33.79,'Scan, Flicker, Text (2)',-31,'on',tag='lines draw')
P(34.708,tag='lead dot'); T(35.042,'tick',tag='callout'); T(35.375,'bright',tag='label')
P(36.375,tag='producer dot'); C(36.458,'Scan, Flicker, Text (8)',-31,'on',pan=(-.2,.3),tag='path')
P(38.042,tag='callout end'); T(38.375,'bright',tag='label')
# ---------------------------------------------------------------- CALL SHEET
W(41.55,'body',tag='card up'); T(41.583,'tick',tag='header'); T(41.833,'tick',tag='date')
P(42.583,tag='status dot'); T(43.25,'click',tag='rule')
# ---------------------------------------------------------------- LIST
W(47.1,'pass',-26,tag='list in')
for k,t in enumerate((47.292,47.458,47.625,48.25,49.375)): T(t,'pop',st=k*.6,tag='list item')
# ---------------------------------------------------------------- CHAPTER 02, the first beat rewinds out, the second lands on the stamp
C(54.98,'Spinback (2)',-23,'tp',hp=150,tag='beat rewinds')
Chapter(54.458,55.042,54.709,56.62,'ch02',riser=False)
# ---------------------------------------------------------------- CREW MONDAY
W(60.72,'mid',tag='crew in'); T(60.792,'tick',tag='card'); T(60.958,'tick',tag='card')
for t in (61.375,61.542,61.708): T(t,'bright',tag='row')
Sw(62.262); Sw(62.622); Sw(64.022)
# ---------------------------------------------------------------- CUT
W(68.80,'bright',-25,tag='zip into cut'); T(68.85,'click',tag='ruler')
for t,s in zip((69.0,69.083,69.25,69.333,69.5,69.583,69.75),(0,.5,1,1.5,2,2.5,3)): T(t,'bright',-26,st=s,tag='clip')
for t in (69.793,70.043,70.293): T(t,'tick',tag='slot')
T(71.233,'click',tag='playhead')
C(75.46,'Stretch 2',-30,'tp',pan=(-.4,.4),tag='playhead run')
for t in (74.345,74.495,74.788): P(t,tag='pickup')
for t in (75.715,75.84,75.958): T(t,'bright',-25,tag='marker')
W(76.3,'air',-25,tag='zoom out')
# ---------------------------------------------------------------- CREW TUESDAY
W(77.43,'mid',tag='crew in'); T(77.583,'tick',tag='scope'); T(77.75,'tick',tag='label')
Sw(78.6)
T(82.79,'click',-27,tag='rule'); T(82.957,'bright',-26,tag='row'); T(83.207,'tick',-25,tag='toggle in'); T(83.29,'tick',-25,tag='toggle in'); Sw(84.42)
# ---------------------------------------------------------------- A DECISION
T(100.222,'tick',tag='small line'); Stamp(100.528,-15,tag='A DECISION')
T(101.418,'bright',tag='small line'); C(102.417,'Glitch, Flicker, Text (5)',-27,'on',hp=300,tag='flicker')
# ---------------------------------------------------------------- THE WEEK BEFORE
W(106.78,'mid',tag='calendar in'); T(107.547,'tick',tag='date'); T(107.713,'tick',tag='weekdays')
C(107.963,TURN,-26,'on',tag='week ring'); W(109.75,'soft',-25,tag='pull out')
# ---------------------------------------------------------------- SPONSOR BREAK
C(110.17,'PowerDown 1 sec',-23,'on',hp=60,tag='beat powers down')
C(111.62,WH['cold'],-23,'tp',hp=200,tag='sponsor beat in')
W(114.2,'pass',-26,tag='budget in')
for k,t in enumerate((114.208,114.667,115.125,115.792)): T(t,'pop',st=k*.5,tag='budget line')
T(116.0,'bright',tag='take-home')
C(116.667,'Error, Button, Message, Negative (10)',-23,'tp',st=.44,hp=120,rev=-20,tag='missed line')   # 1081 Hz up to C#6, in the sponsor beat's key
for k,t in enumerate((117.625,117.792,117.958)): P(t,st=-k*.8,tag='dot falls')
T(119.125,'pop',tag='lower third'); W(119.2,'air',-26,tag='lower third'); T(124.875,'tick',-27,tag='lower third out')
W(125.55,'mid',tag='window'); C(126.1,DOCK,-27,'tp',hp=150,tag='card docks')
C(126.833,'Mouse, Click, Cursor, Button (2)',-22,'tp',hp=150,tag='thumb')
C(129.25,DOCK,-27,'tp',st=.5,hp=150,tag='card docks'); C(129.292,'Count-up (2)',-27,'on',tag='digits roll')
for k,t in enumerate((130.125,130.333,130.542,130.75)): T(t,'bright',st=k*.4,tag='digit stops')
C(132.35,DOCK,-27,'tp',st=-.5,hp=150,tag='card docks')
for k,t in enumerate((134.875,135.333,135.75)): T(t,'pop',st=k*.5,tag='added row')
C(140.15,WH['cold'],-23,'tp',hp=200,tag='card docks'); Sw(141.875)
C(141.95,'Correct, Approve , Button (9)',-24,'tp',st=-1.05,rev=-16,tag='clean estimate')   # 589 Hz down to C#5, in the sponsor beat's key
# refund
T(146.667,'click',tag='hairline')
C(147.625,'v1) Typing (short)_2',-27,'on',dur=.55,hp=200,tag='keystrokes')
for t in (148.167,148.583,148.667,148.917): T(t,'bright',-26,tag='word')
C(148.75,'Number Count-Down&up (4)',-26,'on',tag='month counts')
for t in (149.708,150.0,150.292,150.542): T(t,'bright',-26,tag='word')
C(150.6,'Coin Flip (Spin, Rotation) (2)',-24,'on',hp=300,rev=-20,tag='dollar back')
for t in (151.125,151.292,151.542): T(t,'bright',-26,tag='word')
# end card
W(152.42,'mid',tag='end card'); C(152.417,'Mini list down _2',-26,'on',tag='month drains')
T(152.833,'pop',tag='address'); P(154.292,tag='tile')
for t in (154.375,154.708,154.917): T(t,'tick',-26,tag='arrow')
# ---------------------------------------------------------------- CHAPTER 03
C(154.98,'PowerDown 0.5 sec',-23,'on',hp=60,tag='beat powers down')
W(155.36,'air',-26,tag='back to it')
Chapter(156.40,156.959,156.625,None,'ch03')
W(158.3,'soft',-26,tag='slow move'); W(160.1,'pass',-26,tag='list in')
for k,t in enumerate((160.292,160.417,160.542,160.667)): T(t,'pop',st=k*.6,tag='four things')
T(160.917,'bright',tag='marker'); C(161.667,'Coin Flip (Spin, Rotation) (1)',-23,'tp',hp=300,rev=-20,tag='money clears')
W(163.42,'cold',-23,hp=200,tag='shift'); T(163.542,'tick',tag='fact'); T(163.75,'tick',tag='fact')
W(170.25,'cold',-23,hp=200,tag='shift'); Check(172.208,tag='tick 2')
for t in (176.25,176.542,177.292,177.667): T(t,'bright',-24,tag='fact')
W(181.87,'cold',-23,hp=200,tag='shift'); Check(183.292,tag='tick 3')
W(184.1,'mid',tag='street map in'); C(184.125,'Mini list up _1',-25,'on',tag='block')
P(184.58,tag='location'); T(185.417,'tick',tag='caption'); W(188.05,'air',-25,tag='back to map')
keys=[191.48,191.63,191.71,191.93,192.05,192.31,192.42,192.68,192.83,192.92,193.2,193.34,193.46,193.73,193.86]
for k,t in enumerate(keys): C(t,['v4) type & delete (2)','v4) type & delete (4)','v4) Typing'][k%3],-27-(k%3),'tp',st=[0.4,-0.3,0.1][k%3],hp=110,tag='hands typing')
Check(193.958,tag='tick 4')
for t in (194.292,194.708,195.292,195.875): T(t,'bright',-24,tag='fact')
T(197.25,'pop',tag='highlight')
# ---------------------------------------------------------------- HANDOFF
W(200.42,'pass',-26,tag='handoff in')
for t,s in ((200.375,0),(202.833,.7),(204.083,1.4)): C(t,TURN,-26,'on',st=s,tag='dial')
Check(204.958,tag='step done')
C(207.811,'Riser Granular (1)',-26,'tp',hp=300,tag='into the lift'); W(207.84,'mid',-25,tag='lift')
# ---------------------------------------------------------------- PAPERWORK
T(210.333,'click',tag='rule'); T(210.458,'pop',tag='crew line'); T(211.625,'pop',st=.5,tag='payroll line'); P(211.833,tag='plus')
T(212.5,'click',tag='rule'); P(212.542,st=.5,tag='plus'); T(212.833,'pop',st=1,tag='final'); T(213.083,'pop',st=1.5,tag='number')
T(213.25,'click',-27,tag='rule'); T(213.333,'click',-27,tag='rule'); Small(213.478,tag='full stop')
# ---------------------------------------------------------------- IT UNFOLDS
for k,t in enumerate((225.458,226.125,226.875,227.458,228.167)): C(t+.12,'Paper Flip (2)',-25,'tp',st=k*.5,hp=200,rev=-22,tag='fold')
# ---------------------------------------------------------------- TELEPHONE
W(235.5,'pass',-26,tag='telephone in')
C(235.667,TURN,-26,'on',tag='hop'); P(236.167,tag='person fills')
C(236.708,TURN,-26,'on',st=.7,tag='hop'); P(237.125,st=.7,tag='person fills')
for t,l in zip((238.25,238.4,238.55,238.7,238.85),(-24,-25,-27,-29,-31)): T(t,'bright',l,tag='message runs out')
W(240.2,'mid',-25,tag='regroup'); C(240.875,'Spin, Rotation, Flip (1)',-26,'tp',tag='one line'); Check(241.417,tag='same page')
# ---------------------------------------------------------------- MAP, TRUST
W(243.7,'mid',tag='map in'); C(243.583,'Scan, Flicker, Text (5)',-31,'on',tag='route')
P(245.583,tag='chip'); W(246.4,'soft',-25,tag='push in'); T(246.333,'tick',tag='line')
# ---------------------------------------------------------------- YOU KEEP THE CLIENT
C(250.985,'Riser Granular (1)',-26,'tp',hp=300,tag='into last section'); W(251.0,'mid',-25,tag='a-roll moves')
for k,t in enumerate((253.125,253.417,253.667,253.833)): T(t,'pop',-23,st=k*.6,tag='I KEEP')
C(255.292,'Mini list up _1',-25,'on',pan=-.3,tag='sign-off super')
# ---------------------------------------------------------------- PRINT
fx=np.zeros((LEN,2)); send=np.zeros((LEN,2)); rows=[]; used={}
for c in sorted(cues,key=lambda c:c['t']):
    x,on,tp=prep(c['name'],c['st'],c['hp'],c['lp'],c['dur'],c['fade'])
    anch=on if c['anchor']=='on' else tp
    s=int(round((c['t']-anch)*SR)); a=max(0,s); b=min(LEN,s+x.shape[0])
    seg=x[a-s:b-s]*undb(c['lvl'])
    p=c['pan']
    if isinstance(p,tuple):
        q=np.linspace(p[0],p[1],seg.shape[0])
        gl=np.where(q>0,np.cos(q*np.pi/2),1.0); gr=np.where(q<0,np.cos(-q*np.pi/2),1.0); seg=seg*np.stack([gl,gr],axis=1)
    elif p:
        gl=np.cos(p*np.pi/2) if p>0 else 1.0; gr=np.cos(-p*np.pi/2) if p<0 else 1.0; seg=seg*np.array([gl,gr])
    fx[a:b]+=seg
    if c['rev'] is not None: send[a:b]+=seg*undb(c['rev'])
    e=entry(c['name']); used[e['path']]=used.get(e['path'],0)+1
    rows.append([round(c['t'],3),c['tag'],e['lib'],e['name'],round(c['st'],2),c['lvl'],c['anchor'],c['hp'] or '',str(p) if p else '',c['rev'] if c['rev'] is not None else ''])
libs={}
for r in rows: libs[r[2]]=libs.get(r[2],0)+1
print("cues",len(rows),"different files",len(used),"by pack",libs)
# the shared room: a short decorrelated decay, kept low so the effects stay close and dry like the rest of a modern edit
r=np.random.default_rng(7); Lr=int(1.0*SR); tt=np.arange(Lr)/SR
ir=r.normal(size=(Lr,2))*np.exp(-tt*6.9/.8)[:,None]; ir[:int(.012*SR)]=0
ir=apply_eq(ir,[('hp',300,0.707,0),('lp',6500,0.707,0)],SR); ir=ir/np.sqrt(np.sum(ir**2,axis=0,keepdims=True))
wet=np.stack([fftconv(send[:,c],ir[:,c]) for c in range(2)],axis=1)
fx=fx+wet
lo,hi=split_bands(fx,[110]); fx=hi+np.repeat(lo.mean(1,keepdims=True),2,axis=1)
fa=int(258.125*SR); fb=int(258.875*SR); g=np.ones(LEN); g[fa:fb]=np.cos(np.linspace(0,np.pi/2,fb-fa))**2; g[fb:]=0; fx=fx*g[:,None]
print("FX peak",round(float(db(np.abs(fx).max())),2),"LUFS",round(lufs(fx,SR)[0],2),"tp",round(true_peak(fx),2))
write_wav(os.path.join(WORK,"FX2.wav"),fx,SR,bits=32)
with open(os.path.join(WORK,"cue_sheet2.csv"),'w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f); w.writerow(['time_s','moment','pack','file','pitch_semitones','level_db','aligned_on','highpass_hz','pan','room_send_db']); w.writerows(rows)
print("done",round(time.time()-t0,1),"s")
