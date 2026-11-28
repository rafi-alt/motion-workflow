# FX: every sound effect spotted to the animation keys, tonal ones tuned to the score (F major pentatonic), printed with a shared room
import sys,os,json,time,csv
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
CAT=json.load(open(r"<scratch>",encoding='utf8'))
def entry(name):
    for e in CAT:
        if e['name']==name: return e
    for e in CAT:
        if e['name'].startswith(name): return e
    raise KeyError(name)
NOTE={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'Bb':10,'B':11}
def nm(s):
    p=s[:-1]; return NOTE[p]+12*(int(s[-1])+1)
def midi(f): return 69+12*np.log2(f/440.0)
PENT=[5,7,9,0,2]
def tune(f0,target=None):
    # semitones to reach a named note, or the nearest note of the pentatonic
    m=midi(f0)
    if target: return nm(target)-m
    best=None
    for o in range(1,10):
        for pc in PENT:
            c=12*o+pc
            if best is None or abs(c-m)<abs(best-m): best=c
    return best-m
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
    # settle the tail
    f=min(int(0.01*SR),x.shape[0]//4); x=x.copy(); x[-f:]*=np.linspace(1,0,f)[:,None]
    x=x*undb(-k_momentary_peak(x))
    _prep[k]=(x,on,tp); return _prep[k]
cues=[]
def C(t,name,lvl,anchor='on',st=0.0,hp=None,lp=None,pan=0,rev=None,dur=None,fade=0.05,tag=''):
    # the quiet layer was disappearing under the voice in the audit; bring it up so it is felt
    if lvl<=-41: lvl+=4
    elif lvl<=-36: lvl+=2.5
    cues.append(dict(t=float(t),name=name,lvl=float(lvl),anchor=anchor,st=float(st),hp=hp,lp=lp,pan=pan,rev=rev,dur=dur,fade=fade,tag=tag))
KIND={'soft':[('Texter, Gratonal, Button_5',1478),('Texter, Gratonal, Button_4',829),('Texter, Gratonal, Button_6',2218)],
 'bright':[('Texter, Gratonal, Button_6',2218),('Gratonal, Text, One_1',2218),('Gratonal, Text, One',1483)],
 'body':[('Select, Button, Gratonal, Shimmer_7',835),('Select, Button, Gratonal, Shimmer_2',1109),('Select, Button, Gratonal, Shimmer_5',1486),('Select, Button, Gratonal, Shimmer_9',2228),('Select, Button, Gratonal, Shimmer_1',740)],
 'word':[('Gratonal, Text, One',1483),('Gratonal, Text, One_1',2218)],
 'pop':[('Pop, Button, Scale, Transform, Ui_13',854),('Pop, Button, Scale, Transform, Ui_18',1019),('Pop, Button, Scale, Transform, Ui_12',1304),('Pop, Button, Scale, Transform, Ui_19',759)]}
def Tk(t,note,kind='soft',lvl=-33,pan=0,rev=-20,tag=''):
    base=min(KIND[kind],key=lambda b:abs(nm(note)-midi(b[1])))
    C(t,base[0],lvl,'on',st=nm(note)-midi(base[1]),pan=pan,rev=rev,tag=tag)
def Pop(t,note,lvl=-32,pan=0,rev=-20,tag=''): Tk(t,note,'pop',lvl,pan,rev,tag)
WH={'short':'Filmkid_Simple Swoosh Wind Short','liquid':'Filmkid_Swoosh Movement Liquidy Pass Short','cold':'Filmkid_Cold AIr Swing','bellow':'Filmkid_Air Bellow Deep','thud':'Filmkid_Thud Air Blow','rapid':'Filmkid_Rapid Warper','flame':'Filmkid_Shaky Flame Out','low':'Filmkid_Low Wind Blow','long':'Filmkid_Simple Swoosh Deep Long','heavy':'Filmkid_Heavy Depth Air','rev':'Filmkid_Reverse Cinematic Dark Shaky Low','crisp':'Filmkid_Crisp High Short Reverb','echo':'Filmkid_Crisp Wind Long Echo','hit':'Filmkid_Cinematic Buffed Hit'}
def W(t,kind,lvl=-32,hp=150,pan=0,rev=-22,tag=''): C(t,WH[kind],lvl,'tp',hp=hp,pan=pan,rev=rev,tag=tag)
MENU='Select, Dropdown, Menu_2'; BLIP='Error Message, Button_3'; TOGGLE='Gratonal Button, Select_4'; COIN='Cash, Coin, Paid'
def Toggle(t,note,lvl=-30,pan=0): C(t,TOGGLE,lvl,'on',st=tune(833,note),pan=pan,rev=-20,tag='toggle')
# ---------------------------------------------------------------- COLD OPEN
W(2.126,'heavy',-35,hp=45,tag='swell into NO TEAM')
Tk(1.292,'F6','soft',-37,tag='small line')
W(2.146,'thud',-28,hp=45,tag='NO TEAM stamp'); Tk(2.126,'F5','body',-30,rev=-12,tag='NO TEAM tone')
C(2.875,BLIP,-39,hp=300,tag='flicker'); C(2.96,BLIP,-43,hp=300,st=1,tag='flicker')
W(3.90,'liquid',-32,hp=150,tag='map in'); Pop(3.75,'A5',-32,pan=-.25,tag='SF chip')
W(5.05,'short',-31,hp=140,pan=(-.35,.35),tag='map pan')
for k in range(14):
    u=k/13; t=4.75+1.667*(1-(1-u)**2.2); Tk(t,['C7','D7','F7'][0],'bright',-43,tag='count')
Tk(6.417,'C6','body',-34,tag='count lands'); Pop(6.292,'C6',-32,pan=.3,tag='VA chip')
Tk(6.333,'F6','soft',-37,tag='small line'); Tk(6.458,'A6','body',-32,tag='WHAT WORKED')
W(7.46,'cold',-39,hp=250,tag='back to A-roll')
for t,n in ((8.126,'F6'),(8.251,'A6'),(8.376,'C7')): Tk(t,n,'soft',-37,pan=-.3,tag='name super')
# ---------------------------------------------------------------- CHAPTER 01
W(9.98,'long',-29,hp=40,tag='ch01 build')
C(9.98,'Granular Riser, Whoosh_2',-40,'tp',st=tune(739,'F5'),hp=400,rev=-16,tag='ch01 riser')
Tk(10.167,'C6','body',-31,rev=-12,tag='ch01 index')
C(10.501,WH['hit'],-24,'tp',hp=35,rev=-22,tag='ch01 hit'); C(10.46,'Text, Button, Gratonal, Shimmer, Pad_13',-34,st=tune(1483,'F6'),rev=-10,tag='ch01 pad')
W(12.12,'short',-33,hp=120,tag='ch01 out')
# ---------------------------------------------------------------- CALENDAR
W(14.52,'liquid',-32,hp=150,tag='calendar in'); Tk(14.583,'F6','soft',-37,tag='date')
for k,t in enumerate(np.arange(14.75,15.19,.0417)): Tk(t,['F6','G6','A6','C7','D7'][k%5],'bright',-46,tag='dots')
Tk(15.25,'C6','body',-30,tag='shoot day 1'); Tk(15.417,'F6','body',-30,tag='shoot day 2')
for k,t in enumerate(np.arange(15.667,16.38,.0417)): Tk(t,['D7','C7','A6','G6','F6'][k%5],'bright',-49,tag='dots')
W(17.75,'low',-41,hp=120,tag='pull out')
# ---------------------------------------------------------------- DIAGRAM
W(33.85,'cold',-35,hp=200,tag='diagram in'); C(33.79,'Texter, Texture, Grainy_4',-45,hp=1500,dur=1.0,tag='lines draw')
Pop(34.708,'C6',-32,tag='lead dot'); Tk(35.042,'F6','soft',-37,tag='callout'); Tk(35.375,'A6','soft',-37,tag='label')
Pop(36.375,'F5',-32,tag='producer dot'); C(36.458,'Texter, Texture, Grainy_5',-45,hp=1200,dur=1.5,pan=(-.2,.3),tag='path')
Pop(38.042,'A5',-32,tag='callout end'); Tk(38.375,'C7','soft',-37,tag='label')
# ---------------------------------------------------------------- CALL SHEET
W(41.55,'bellow',-33,hp=140,tag='card up'); Tk(41.583,'F6','soft',-38,tag='header'); Tk(41.833,'A6','soft',-41,tag='date')
Pop(42.583,'C6',-32,tag='status dot'); C(43.25,MENU,-41,tag='rule')
# ---------------------------------------------------------------- LIST
W(47.1,'cold',-38,hp=220,tag='list in')
for t,n in ((47.292,'F5'),(47.458,'G5'),(47.625,'A5'),(48.25,'C6'),(49.375,'D6')): Tk(t,n,'body',-32,tag='list item')
# ---------------------------------------------------------------- CHAPTER 02
C(54.46,WH['rev'],-31,'tp',hp=70,tag='push into ch02'); W(54.55,'short',-29,hp=90,tag='ch02 card')
Tk(54.709,'C6','body',-31,rev=-12,tag='ch02 index')
C(55.042,WH['hit'],-26,'tp',hp=40,rev=-22,tag='ch02 hit'); C(55.0,'Text, Button, Gratonal, Shimmer, Pad_16',-37,st=tune(2211,'C7'),rev=-10,tag='ch02 pad')
W(56.62,'short',-34,hp=130,tag='ch02 out')
# ---------------------------------------------------------------- CREW MONDAY
W(60.72,'liquid',-32,hp=150,tag='crew in'); Tk(60.792,'F6','soft',-38,tag='card'); Tk(60.958,'A6','soft',-38,tag='card')
for t in (61.375,61.542,61.708): Tk(t,'C7','soft',-44,tag='row')
Toggle(62.262,'F5'); Toggle(62.622,'G5'); Toggle(64.022,'A5')
# ---------------------------------------------------------------- CUT
W(68.80,'cold',-35,hp=220,tag='zip into cut'); C(68.85,'Select, Dropdown, Menu_4',-43,tag='ruler')
for t,n in zip((69.0,69.083,69.25,69.333,69.5,69.583,69.75),('F5','G5','A5','C6','D6','F6','G6')): Pop(t,n,-37,tag='clip')
for t in (69.793,70.043,70.293): Tk(t,'C6','soft',-41,tag='slot')
Tk(71.233,'F6','soft',-37,tag='playhead')
C(73.853,'Texter, Texture, Grainy_5',-43,hp=1200,dur=1.6,pan=(-.4,.4),tag='playhead run')
for t,n in ((74.345,'F6'),(74.495,'A6'),(74.788,'C7')): Tk(t,n,'body',-31,tag='pickup')
for t,n in ((75.715,'A6'),(75.84,'C7'),(75.958,'D7')): Tk(t,n,'soft',-36,tag='marker')
W(76.3,'cold',-39,hp=220,tag='zoom out')
# ---------------------------------------------------------------- CREW TUESDAY
W(77.43,'liquid',-31,hp=150,tag='crew in'); Tk(77.583,'F6','soft',-39,tag='scope'); Tk(77.75,'A6','soft',-39,tag='label')
Toggle(78.6,'G5')
C(82.79,MENU,-43,tag='rule'); Tk(82.957,'C7','soft',-39,tag='row'); Tk(83.207,'F6','soft',-43,tag='toggle in'); Tk(83.29,'A6','soft',-43,tag='toggle in'); Toggle(84.42,'A5')
# ---------------------------------------------------------------- A DECISION
Tk(100.222,'F6','soft',-37,tag='small line'); W(100.548,'thud',-28,hp=45,tag='A DECISION stamp'); Tk(100.528,'F5','body',-30,rev=-12,tag='A DECISION tone')
Tk(101.418,'A6','soft',-38,tag='small line'); C(102.417,BLIP,-39,hp=300,tag='flicker'); C(102.5,BLIP,-43,hp=300,st=1,tag='flicker')
# ---------------------------------------------------------------- THE WEEK BEFORE
W(106.78,'liquid',-32,hp=150,tag='calendar in'); Tk(107.547,'F6','soft',-37,tag='date'); Tk(107.713,'A6','soft',-39,tag='weekdays')
C(107.963,'Transform, Gratonal, Text, Move_3',-37,st=tune(1961,'A6'),rev=-14,tag='week ring')
W(109.75,'low',-35,hp=100,tag='pull out')
# ---------------------------------------------------------------- SPONSOR BREAK
W(110.2,'rapid',-34,hp=80,tag='into break'); C(111.62,WH['cold'],-39,'tp',hp=250,tag='music opens')
W(114.2,'cold',-38,hp=220,tag='budget in')
for t,n in ((114.208,'F5'),(114.667,'A5'),(115.125,'C6'),(115.792,'F6')): Tk(t,n,'body',-31,tag='budget line')
Tk(116.0,'A6','soft',-39,tag='take-home')
C(116.667,'Error, Wrong, Mistake',-31,st=tune(360,'F4'),hp=150,rev=-18,tag='missed line')
for t,n in ((117.625,'C6'),(117.792,'A5'),(117.958,'F5')): Pop(t,n,-33,tag='dot falls')
Tk(119.125,'C6','body',-34,tag='lower third'); W(119.2,'cold',-41,hp=250,tag='lower third'); Tk(124.875,'F5','soft',-42,tag='lower third out')
W(125.55,'bellow',-32,hp=140,tag='window'); W(126.1,'cold',-39,hp=220,tag='card docks')
C(126.833,'Click, Button, Mouse',-33,tag='thumb')
W(129.25,'cold',-38,hp=220,tag='card docks'); C(129.292,'Noise, Select, Digital, Gratonal_9',-45,hp=800,dur=1.4,tag='digits roll')
for t,n in ((130.125,'F6'),(130.333,'G6'),(130.542,'A6'),(130.75,'C7')): Tk(t,n,'soft',-36,tag='digit stops')
W(132.35,'cold',-39,hp=220,tag='card docks')
for t,n in ((134.875,'F5'),(135.333,'A5'),(135.75,'C6')): Tk(t,n,'body',-31,tag='added row')
W(140.15,'cold',-38,hp=220,tag='card docks'); Toggle(141.875,'A5',-29); Tk(141.95,'C7','body',-34,rev=-14,tag='clean estimate')
# refund
C(146.667,MENU,-43,tag='hairline')
for t,(nme,s) in zip((146.68,147.625,147.75,147.917,148.0,148.083),(('Texter, Gratonal, Button_2',0.0),('Texter, Gratonal, Button_1',0.5),('Texter, Gratonal, Button_2',-1.0),('Texter, Gratonal, Button_7',0.3),('Texter, Gratonal, Button_2',0.6),('Texter, Gratonal, Button_1',-0.5))):
    C(t,nme,-36,st=s,hp=200,tag='keystroke')
for t,n in ((148.167,'F6'),(148.583,'G6'),(148.667,'A6'),(148.917,'C7')): Tk(t,n,'word',-39,tag='word')
for k,t in enumerate(np.linspace(148.75,149.208,12)): Tk(t,['F6','G6','A6','C7','D7'][k%5],'bright',-45,tag='month counts')
for t,n in ((149.708,'F6'),(150.0,'G6'),(150.292,'A6'),(150.542,'C7')): Tk(t,n,'word',-38,tag='word')
C(150.6,COIN,-32,'tp',hp=300,rev=-18,tag='dollar back')
for t,n in ((151.125,'C7'),(151.292,'A6'),(151.542,'F6')): Tk(t,n,'word',-39,tag='word')
# end card
W(152.42,'cold',-34,hp=200,tag='end card')
for k,t in enumerate(np.linspace(152.417,152.958,9)): Tk(t,['D7','C7','A6','G6','F6','D6','C6','A5','F5'][k],'soft',-45,tag='month drains')
Tk(152.833,'C6','body',-32,tag='address'); Pop(154.292,'F5',-32,tag='tile')
for t,n in ((154.375,'A6'),(154.708,'A6'),(154.917,'C7')): Tk(t,n,'soft',-39,tag='arrow')
# ---------------------------------------------------------------- CHAPTER 03
W(155.36,'liquid',-34,hp=150,tag='back to it')
W(156.40,'short',-29,hp=90,tag='ch03 card'); Tk(156.625,'C6','body',-31,rev=-12,tag='ch03 index')
C(156.959,WH['hit'],-28,'tp',hp=50,rev=-22,tag='ch03 hit'); C(156.92,'Text, Button, Gratonal, Shimmer, Pad_12',-39,st=tune(1483,'F6'),rev=-10,tag='ch03 pad')
W(158.3,'low',-43,hp=110,tag='slow move'); W(160.1,'cold',-37,hp=220,tag='list in')
for t,n in ((160.292,'F5'),(160.417,'A5'),(160.542,'C6'),(160.667,'F6')): Tk(t,n,'body',-32,tag='four things')
Tk(160.917,'A6','soft',-39,tag='marker'); C(161.667,COIN,-34,'tp',hp=300,rev=-18,tag='money clears')
W(163.42,'cold',-38,hp=220,tag='shift'); Tk(163.542,'F6','soft',-38,tag='fact'); Tk(163.75,'A6','soft',-38,tag='fact')
W(170.25,'cold',-37,hp=220,tag='shift'); Tk(172.208,'C6','body',-31,tag='tick 2')
for t,n in ((176.25,'F6'),(176.542,'G6'),(177.292,'A6'),(177.667,'C7')): Tk(t,n,'word',-41,tag='fact')
W(181.87,'cold',-37,hp=220,tag='shift'); Tk(183.292,'A5','body',-31,tag='tick 3')
W(184.1,'liquid',-34,hp=150,tag='street map in')
for t,n in zip((184.125,184.208,184.25,184.292,184.333,184.417,184.458,184.5),('F6','G6','A6','C7','D7','C7','A6','G6')): Tk(t,n,'bright',-44,tag='block')
Pop(184.58,'C6',-32,tag='location'); Tk(185.417,'F6','soft',-38,tag='caption'); W(188.05,'cold',-41,hp=250,tag='back to map')
keys=[191.48,191.63,191.71,191.93,192.05,192.31,192.42,192.68,192.83,192.92,193.2,193.34,193.46,193.73,193.86]
for k,t in enumerate(keys): C(t,['Type (one)_4','Type (one) _1'][k%2],-41-(k%3),st=[0.4,-0.3,0.1][k%3],hp=110,tag='hands typing')
Tk(193.958,'F6','body',-31,tag='tick 4')
for t,n in ((194.292,'F6'),(194.708,'G6'),(195.292,'A6'),(195.875,'C7')): Tk(t,n,'word',-41,tag='fact')
C(197.25,'Gratonal Button, Select _6',-32,st=tune(1483,'F6'),rev=-14,tag='highlight')
# ---------------------------------------------------------------- HANDOFF
W(200.42,'cold',-37,hp=220,tag='handoff in')
for t,n in ((200.375,'F6'),(202.833,'A6'),(204.083,'C7')): C(t,'Text, Transform, Gratonal, Move_2',-36,st=tune(1983,n),rev=-16,tag='dial')
Tk(204.958,'F6','body',-30,rev=-14,tag='step done')
C(207.811,'Granular Riser, Whoosh_4',-39,'tp',st=tune(1631,'A6'),hp=500,rev=-16,tag='into the lift'); W(207.84,'short',-32,hp=100,tag='lift')
# ---------------------------------------------------------------- PAPERWORK
C(210.333,MENU,-41,tag='rule'); Tk(210.458,'F5','body',-32,tag='crew line'); Tk(211.625,'A5','body',-32,tag='payroll line'); Pop(211.833,'C6',-37,tag='plus')
C(212.5,MENU,-41,tag='rule'); Pop(212.542,'D6',-37,tag='plus'); Tk(212.833,'C6','body',-32,tag='final'); Tk(213.083,'F6','body',-31,tag='number')
C(213.25,MENU,-43,tag='rule'); C(213.333,MENU,-43,tag='rule'); W(213.478,'thud',-30,hp=60,tag='full stop'); Tk(213.458,'F5','soft',-37,tag='full stop')
# ---------------------------------------------------------------- IT UNFOLDS
for t,s,n in ((225.458,'Rustle, Button, Gratonal','F6'),(226.125,'Rustle, Button, Gratonal','G6'),(226.875,'Rustle, Button, Gratonal','A6'),(227.458,'Rustle, Button, Gratonal_2','C7'),(228.167,'Rustle, Button, Gratonal_2','D7')):
    C(t+.12,s,-37,'tp',st=tune(1482 if s.endswith('Gratonal') else 2213,n),rev=-18,tag='fold'); W(t+.17,'cold',-43,hp=300,tag='fold air')
# ---------------------------------------------------------------- TELEPHONE
W(235.5,'cold',-38,hp=220,tag='telephone in')
C(235.667,'Text, Transform, Gratonal, Move_2',-37,st=tune(1983,'F6'),rev=-16,tag='hop'); Pop(236.167,'C6',-32,tag='person fills')
C(236.708,'Text, Transform, Gratonal, Move_2',-38,st=tune(1983,'A6'),rev=-16,tag='hop'); Pop(237.125,'D6',-32,tag='person fills')
for t,l in zip((238.25,238.4,238.55,238.7,238.85),(-37,-40,-43,-46,-49)): Tk(t,'A6','soft',l,tag='message runs out')
W(240.2,'short',-31,hp=110,tag='regroup')
C(240.875,'Transform, Gratonal, Text, Move_3',-36,st=tune(1961,'C7'),rev=-14,tag='one line'); Tk(241.417,'F6','body',-30,rev=-12,tag='same page')
# ---------------------------------------------------------------- MAP, TRUST
W(243.7,'liquid',-34,hp=150,tag='map in'); C(243.583,'Texter, Texture, Grainy_16',-45,hp=1500,dur=2.05,tag='route')
Pop(245.583,'C6',-32,tag='chip'); W(246.4,'low',-37,hp=110,tag='push in'); Tk(246.333,'F6','soft',-38,tag='line')
# ---------------------------------------------------------------- YOU KEEP THE CLIENT
C(250.985,'Granular Riser, Whoosh_2',-40,'tp',st=tune(739,'F5'),hp=400,rev=-16,tag='into last section'); W(251.0,'short',-29,hp=90,tag='a-roll moves')
for t,n,l in ((253.125,'F5',-31),(253.417,'A5',-31),(253.667,'C6',-31),(253.833,'F6',-29)): Tk(t,n,'body',l,rev=-14,tag='I KEEP')
for t,n in ((255.292,'F6'),(255.418,'A6'),(255.543,'C7')): Tk(t,n,'soft',-37,pan=-.3,tag='sign-off super')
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
print("cues",len(rows),"different files",len(used),"botanica",sum(1 for r in rows if r[2]=='BOT'),"filmkid",sum(1 for r in rows if r[2]=='FK'))
# the shared room: a short decorrelated decay that glues the effects to the score
r=np.random.default_rng(7); Lr=int(1.3*SR); tt=np.arange(Lr)/SR
ir=r.normal(size=(Lr,2))*np.exp(-tt*6.9/1.05)[:,None]; ir[:int(.012*SR)]=0
ir=apply_eq(ir,[('hp',300,0.707,0),('lp',6500,0.707,0)],SR); ir=ir/np.sqrt(np.sum(ir**2,axis=0,keepdims=True))
wet=np.stack([fftconv(send[:,c],ir[:,c]) for c in range(2)],axis=1)
fx=fx+wet
# lows in the middle
lo,hi=split_bands(fx,[110]); fx=hi+np.repeat(lo.mean(1,keepdims=True),2,axis=1)
fa=int(258.125*SR); fb=int(258.875*SR); g=np.ones(LEN); g[fa:fb]=np.cos(np.linspace(0,np.pi/2,fb-fa))**2; g[fb:]=0; fx=fx*g[:,None]
print("FX peak",round(float(db(np.abs(fx).max())),2),"LUFS",round(lufs(fx,SR)[0],2),"tp",round(true_peak(fx),2))
write_wav(os.path.join(WORK,"FX.wav"),fx,SR,bits=32)
with open(os.path.join(WORK,"cue_sheet.csv"),'w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f); w.writerow(['time_s','moment','pack','file','pitch_semitones','level_db','aligned_on','highpass_hz','pan','room_send_db']); w.writerows(rows)
print("done",round(time.time()-t0,1),"s")
