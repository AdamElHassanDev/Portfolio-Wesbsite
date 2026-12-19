"""Drawing workbench. Marks are SVG files drawn in black with a viewBox. Standard library only.
  bench.py sheet  OUT.png MARK.svg...            contact sheet, black on white, labelled by file name
  bench.py stress OUT.png MARK.svg [PHOTO.jpg]   size ladder, one colour, reversed, blurred, on a photo"""
import sys, os, re, base64, subprocess, tempfile, html, mimetypes
def uri(p):
    return f"data:{mimetypes.guess_type(p)[0]};base64,"+base64.b64encode(open(p,"rb").read()).decode()
def img(p,h,extra=""): return f'<img src="{uri(p)}" style="height:{h}px;{extra}">'
def shoot(body,out,w,h,css=""):
    page=f'<!doctype html><meta charset="utf-8"><style>*{{box-sizing:border-box}}body{{margin:0;background:#fff;font:12px sans-serif;color:#555}}{css}</style>{body}'
    with tempfile.TemporaryDirectory() as d:
        f=os.path.join(d,"p.html"); open(f,"w").write(page)
        subprocess.run(["google-chrome","--headless=new",f"--user-data-dir={d}/c","--hide-scrollbars",f"--window-size={w},{h}",f"--screenshot={os.path.abspath(out)}","file://"+f],check=True,timeout=90,stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL)
def sheet(out,marks,cols=6,cell=220):
    rows=-(-len(marks)//cols)
    body='<div class="g">'+"".join(f'<figure>{img(m,120,"max-width:170px;object-fit:contain")}<figcaption>{html.escape(os.path.splitext(os.path.basename(m))[0])}</figcaption></figure>' for m in marks)+"</div>"
    shoot(body,out,cols*cell,max(rows*cell,cell),f".g{{display:grid;grid-template-columns:repeat({cols},{cell}px)}}figure{{margin:0;height:{cell}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;outline:1px solid #eee}}")
def stress(out,mark,photo=None):
    inv="filter:brightness(0) invert(1);"; one="filter:brightness(0);"
    ladder=lambda f:"".join(f'<span>{img(mark,s,f)}<br>{s}</span>' for s in (512,128,64,32,24,16))
    ph=f'background:url({uri(photo)}) center/cover' if photo else "background:linear-gradient(120deg,#465a6b,#c9b48a 55%,#2d3338)"
    tiles=f'<div class="t">{img(mark,200,one)}<p>one colour</p></div><div class="t k">{img(mark,200,inv)}<p>reversed</p></div><div class="t">{img(mark,200,"filter:blur(8px)")}<p>blurred (seen from far)</p></div><div class="t" style="{ph}">{img(mark,200,inv)}<p style="color:#fff">{"on photo" if photo else "on mixed ground"}</p></div>'
    shoot(f'<div class="l">{ladder("")}</div><div class="l k">{ladder(inv)}</div><div class="r">{tiles}</div>',out,1440,1560,".l{height:580px;display:flex;align-items:flex-end;gap:56px;padding:24px 32px;text-align:center}.k{background:#111;color:#aaa}.r{display:grid;grid-template-columns:repeat(4,1fr)}.t{height:400px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px}")
if __name__=="__main__":
    a=sys.argv[1:]
    if len(a)<3 or a[0] not in("sheet","stress"): sys.exit(__doc__)
    for m in a[2:]:
        if m.endswith(".svg") and not re.search(r"<svg[^>]*viewBox",open(m).read()): sys.exit(f"{m}: needs a viewBox")
    sheet(a[1],a[2:]) if a[0]=="sheet" else stress(a[1],*a[2:4])
