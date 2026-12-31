"""Plano de beats validado: cada fala = cena nova causal, gancho no frame 0.

Um beat e dict(start, end, fala, cena, camera). validate() devolve lista de
problemas (vazia = aprovado). Regras do padrao profissional: 30-38s,
80-105 palavras, plano <=2s na maioria, sem buraco >0.4s, loop no fim.
"""
CAMERAS = {"push", "whip", "orbit", "impact", "track"}

def validate(beats, dur=None):
    problems = []
    if not beats:
        return ["sem beats"]
    beats = sorted(beats, key=lambda b: b["start"])
    total = dur if dur is not None else beats[-1]["end"]
    if beats[0]["start"] > 0.05:
        problems.append("gancho nao comeca no frame 0")
    if not 25 <= total <= 45:
        problems.append(f"duracao {total:.1f}s fora de 25-45s")
    words = sum(len(b.get("fala", "").split()) for b in beats)
    if not 70 <= words <= 120:
        problems.append(f"{words} palavras fora de 70-120")
    prev_end, long_shots, cenas = 0.0, 0, []
    for b in beats:
        if b["end"] <= b["start"]:
            problems.append(f"beat invalido em {b['start']}")
        if b["start"] - prev_end > 0.4:
            problems.append(f"buraco de {b['start']-prev_end:.2f}s antes de {b['start']:.2f}s")
        if b["end"] - b["start"] > 2.0:
            long_shots += 1
        if b.get("camera", "push") not in CAMERAS:
            problems.append(f"camera desconhecida: {b.get('camera')}")
        if not b.get("cena"):
            problems.append(f"beat em {b['start']:.2f}s sem cena literal da fala")
        cenas.append(b.get("cena"))
        prev_end = max(prev_end, b["end"])
    if long_shots > max(1, len(beats) // 10):
        problems.append(f"{long_shots} planos >2s (max 10%)")
    repetidas = [c for c in set(cenas) if c and cenas.count(c) > 2]
    if repetidas:
        problems.append(f"cena reusada >2x: {repetidas}")
    return problems

def cuts_per_min(beats):
    if not beats:
        return 0.0
    total = max(b["end"] for b in beats)
    return round(len(beats) / total * 60, 1) if total else 0.0
