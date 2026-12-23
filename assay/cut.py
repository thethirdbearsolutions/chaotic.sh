"""Cut the four films into one: the same three jobs, side by side.  python3 cut.py FILM_DIR OUT.mp4"""
import json, subprocess, sys
D, out = sys.argv[1:]
APPS = ["main", "plumb", "sill", "stride"]
JOBS = ["1. Say yes to one piece of work, turn another down with a reason", "2. Give six tickets to Bo and make them high priority", "3. Cancel a ticket by mistake, and take it back"]
M = {a: json.load(open(f"{D}/{a}/{a}.json")) for a in APPS}
F = "fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
esc = lambda s: s.replace("'", "\u2019").replace(":", "\\:").replace(",", "\\,")
fc, parts, ins = [], [], []
for a in APPS: ins += ["-i", f"{D}/{a}/{a}.webm"]
for j, title in enumerate(JOBS):
    longest = max(M[a]["marks"][j]["to"] - M[a]["marks"][j]["from"] for a in APPS)
    for n, a in enumerate(APPS):
        m = M[a]["marks"][j]; d = m["to"] - m["from"]; note = M[a]["say"][j]
        done = f"done\\: {m['steps']} keys" + (f" ({esc(note)})" if note else "")
        fc.append(f"[{n}:v]trim={m['from']}:{m['to']},setpts=PTS-STARTPTS,fps=25,scale=960:600,tpad=stop_mode=clone:stop_duration={longest - d + .8},pad=960:640:0:40:color=0x16181d,"
                  f"drawtext={F}:text='{esc(M[a]['name'])}':x=14:y=11:fontsize=19:fontcolor=white,"
                  f"drawtext={F}:text='{done}':x=w-tw-14:y=12:fontsize=17:fontcolor=0x7fd89a:enable='gte(t,{d - 1.2})'[s{j}{n}]")
    fc.append("".join(f"[s{j}{n}]" for n in range(4)) + f"xstack=inputs=4:layout=0_0|960_0|0_640|960_640,pad=1920:1330:0:50:color=black,drawtext={F}:text='{esc(title)}':x=(w-tw)/2:y=13:fontsize=25:fontcolor=white,setsar=1[j{j}]")
fc.append("[j0][j1][j2]concat=n=3:v=1[v]")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *ins, "-filter_complex", ";".join(fc), "-map", "[v]", "-c:v", "libx264", "-crf", "24", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], check=True)
