# usage: probe_mp4.py <file>...   streams and duration
import sys,os
import av
sys.stdout.reconfigure(encoding='utf8')
for p in sys.argv[1:]:
    c=av.open(p); print(os.path.basename(p),os.path.getsize(p),"bytes container dur",round(c.duration/1e6,3) if c.duration else None)
    for s in c.streams:
        if s.type=='video': print("  video",s.codec_context.name,s.codec_context.width,s.codec_context.height,s.average_rate,"frames",s.frames,"bitrate",s.codec_context.bit_rate)
        elif s.type=='audio': print("  audio",s.codec_context.name,s.codec_context.sample_rate,s.codec_context.channels,"bitrate",s.codec_context.bit_rate)
    c.close()
