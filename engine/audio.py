"""Audio: loudnorm alvo -12.5..-11 LUFS / TP <= -1, ducking de trilha sob voz,
respiro seco nas viradas. So monta comandos ffmpeg (testavel sem executar)."""

def loudnorm_filter(i=-11.7, tp=-1.2, lra=7.0):
    return f"loudnorm=I={i}:TP={tp}:LRA={lra}"

def ducking_filter(threshold=0.02, ratio=8, attack=5, release=250):
    """Sidechain: trilha abaixa quando a voz entra. Uso: [mus][voz]sidechaincompress."""
    return (f"sidechaincompress=threshold={threshold}:ratio={ratio}"
            f":attack={attack}:release={release}")

def silence_gaps(word_times, min_gap=0.35):
    """Pausas mortas entre palavras (remover ou encurtar na edicao)."""
    gaps = []
    for (s1, e1, _), (s2, e2, _) in zip(word_times, word_times[1:]):
        if s2 - e1 >= min_gap:
            gaps.append((round(e1, 3), round(s2, 3)))
    return gaps

def master_cmd(src, dst, i=-11.7, tp=-1.2):
    return ["ffmpeg", "-y", "-i", src, "-af", loudnorm_filter(i, tp),
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", dst]
