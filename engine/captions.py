
"""Legendas karaoke safe-zone: blocos 2-4 palavras, base >=22% livre, direita >=15%."""
SAFE=dict(top=0.12,bottom=0.22,right=0.15)
def blocks(words,max_words=3):
    out=[]
    for i in range(0,len(words),max_words):
        c=words[i:i+max_words]
        out.append(dict(start=c[0][0],end=c[-1][1],text=" ".join(w[2] for w in c)))
    return out
def ass_header(w=1080,h=1920):
    mv=int(h*SAFE["bottom"]); mr=int(w*SAFE["right"])
    return ("[Script Info]\nScriptType: v4.00+\nPlayResX: %d\nPlayResY: %d\n\n"
    "[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BorderStyle,Outline,Alignment,MarginL,MarginR,MarginV\n"
    "Style: Cap,Arial Black,64,&H00FFFFFF,&H00000000,1,6,2,60,%d,%d\n\n"
    "[Events]\nFormat: Layer,Start,End,Style,Text\n")%(w,h,mr,mv)
def ts(s): return "%d:%02d:%05.2f"%(s//3600,s//60%60,s%60)
def to_ass(words):
    return ass_header()+"".join("Dialogue: 0,%s,%s,Cap,%s\n"%(ts(b["start"]),ts(b["end"]),b["text"].upper()) for b in blocks(words))
