"""Type specimens: shapes the name with HarfBuzz, writes outlined SVGs and index.html.
Run: ~/.local/venvs/brand/bin/python identity/specimens/build.py"""
import os, html, uharfbuzz as hb
H=os.path.dirname(os.path.abspath(__file__)); F=os.path.join(H,"..","fonts")
FAM=[ # label, latin (file, {weight: axes}), arabic or None
 ("Fustat","fustat/Fustat[wght].ttf","fustat/Fustat[wght].ttf"),
 ("IBM Plex Sans + Plex Sans Arabic","ibmplexsans/IBMPlexSans[wdth,wght].ttf","PLEX"),
 ("Kufam","kufam/Kufam[wght].ttf","kufam/Kufam[wght].ttf"),
 ("Readex Pro","readexpro/ReadexPro[HEXP,wght].ttf","readexpro/ReadexPro[HEXP,wght].ttf"),
 ("Bricolage Grotesque (no Arabic)","bricolagegrotesque/BricolageGrotesque[opsz,wdth,wght].ttf",None),
 ("Instrument Sans (no Arabic)","instrumentsans/InstrumentSans[wdth,wght].ttf",None)]
PLEX={400:"ibmplexsansarabic/IBMPlexSansArabic-Regular.ttf",700:"ibmplexsansarabic/IBMPlexSansArabic-Bold.ttf"}
LAT=["El Hassan Services","ElHassan Services"]; AR="الحسن للخدمات"
def outline(path,text,w,rtl):
    face=hb.Face(hb.Blob.from_file_path(os.path.join(F,path))); font=hb.Font(face)
    v={"wght":w}
    if "opsz" in path: v["opsz"]=96
    font.set_variations(v)
    b=hb.Buffer(); b.add_str(text); b.direction="rtl" if rtl else "ltr"; b.script="Arab" if rtl else "Latn"; b.language="ar" if rtl else "en"
    hb.shape(font,b,{"kern":True,"liga":True})
    if any(i.codepoint==0 for i in b.glyph_infos): raise SystemExit(f"missing glyph: {path} {text}")
    x=0; out=[]; y0=y1=0
    for i,p in zip(b.glyph_infos,b.glyph_positions):
        s=[]; fn=hb.DrawFuncs()
        fn.set_move_to_func(lambda a,c,_:s.append(f"M{a:g} {-c:g}")); fn.set_line_to_func(lambda a,c,_:s.append(f"L{a:g} {-c:g}"))
        fn.set_cubic_to_func(lambda a,c,d,e,g,h,_:s.append(f"C{a:g} {-c:g} {d:g} {-e:g} {g:g} {-h:g}"))
        fn.set_quadratic_to_func(lambda a,c,d,e,_:s.append(f"Q{a:g} {-c:g} {d:g} {-e:g}")); fn.set_close_path_func(lambda _:s.append("Z"))
        font.draw_glyph(i.codepoint,fn)
        if s: out.append(f'<path transform="translate({x+p.x_offset:g} {-p.y_offset:g})" d="{"".join(s)}"/>')
        e=font.get_glyph_extents(i.codepoint)
        if e: y1=max(y1,e.y_bearing+p.y_offset); y0=min(y0,e.y_bearing+e.height+p.y_offset)
        x+=p.x_advance
    u=face.upem; return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {-1.15*u:g} {x:g} {1.7*u:g}" fill="currentColor" role="img" aria-label="{html.escape(text)}">{"".join(out)}</svg>'
css=[];body=[]
def ff(n,p,w): css.append(f'@font-face{{font-family:"{n}";font-weight:{w};src:url("../fonts/{p}")}}')
for n,(label,lp,ap) in enumerate(FAM):
    ff(f"L{n}",lp,"200 800")
    if ap=="PLEX": [ff(f"A{n}",p,w) for w,p in PLEX.items()]
    elif ap: ff(f"A{n}",ap,"200 800")
    rows=[]
    for w in (400,700):
        items=[(t,lp,False) for t in LAT]+([(AR,PLEX[w] if ap=="PLEX" else ap,True)] if ap else [])
        cells=""
        for k,(t,p,r) in enumerate(items):
            svg=outline(p,t,w,r); open(f"{H}/svg/{n}-{w}-{k}.svg","w").write(svg); cells+=f'<div class="big">{svg}</div>'
        rows.append(f'<div class="row">{cells}</div>')
        if w==700: small="".join(f'<span class="s" style="height:{px*1.7:g}px">{outline(p,t,w,r)}</span>' for px in (32,16) for t,p,r in items)
    # live Chrome text beside the HarfBuzz outline, to check Arabic shaping
    chk=f'<div class="chk"><span dir="rtl" lang="ar" style="font:700 64px/1.7 A{n}">{AR}</span>{outline(PLEX[700] if ap=="PLEX" else ap,AR,700,True)}</div>' if ap else ""
    body.append(f'<section id="f{n}"><h2>{label}</h2><div class="p">{"".join(rows)}<div class="small">{small}</div></div><div class="p dark">{rows[1]}<div class="small">{small}</div></div>{chk}</section>')
open(f"{H}/index.html","w").write(f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>Type specimens</title><style>{"".join(css)}
body{{margin:0;padding:32px;font:15px/1.5 sans-serif;color:#111;background:#e9e9e9}}h1{{font-size:20px}}h2{{font-size:15px;margin:40px 0 8px}}
.p{{background:#fff;padding:24px 32px}}.dark{{background:#111;color:#fff}}.row{{display:flex;gap:56px;align-items:center;flex-wrap:wrap}}
.big svg{{height:84px;width:auto;display:block}}.small{{display:flex;gap:24px;align-items:center;margin-top:16px;flex-wrap:wrap}}.s svg{{height:100%;width:auto;display:block}}
.chk{{display:flex;gap:40px;align-items:center;background:#fff;border-top:1px solid #ccc;padding:0 32px}}.chk svg{{height:109px;width:auto}}</style>
<h1>The name in each candidate typeface, unmodified</h1><p>Each block: regular, bold, then 32 px and 16 px, on white and on black. The last line compares the browser's own Arabic (left) with the outlined version (right) as a shaping check.</p>
{"".join(body)}</html>''')
