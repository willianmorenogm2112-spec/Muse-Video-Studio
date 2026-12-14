#!/usr/bin/env python3
"""
find_outliers.py — Radar de Outliers e Teste de Autocompletar YouTube (Workflow V9 — E Se Bugasse?).

Mede a força de vídeos pela razão `views / mediana_do_canal` (em vez de olhar só views absolutas),
e valida títulos/termos no autocompletar público do YouTube Brasil.

Uso:
  python engine/tools/find_outliers.py --suggest "mito da vó" "engolir chiclete" "banho depois de comer"
  python engine/tools/find_outliers.py --channels "@contodosmitos" "@MundoDaLumi" --limit 18
  python engine/tools/find_outliers.py --search "curiosidades corpo humano shorts" --out out/outliers.json
"""
import argparse
import json
import statistics
import sys
import urllib.parse
import urllib.request
from pathlib import Path

try:
    import yt_dlp
except ImportError:
    yt_dlp = None


def yt_autocomplete(query: str, hl: str = "pt", gl: str = "BR") -> list[str]:
    """Consulta sugestões públicas do autocompletar da barra de busca do YouTube."""
    url = (
        "https://suggestqueries.google.com/complete/search?"
        + urllib.parse.urlencode({"client": "firefox", "ds": "yt", "hl": hl, "gl": gl, "q": query})
    )
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            if isinstance(data, list) and len(data) > 1 and isinstance(data[1], list):
                return [str(x) for x in data[1]]
    except Exception as exc:
        return [f"[erro_autocomplete: {exc}]"]
    return []


def extract_flat(target: str, limit: int = 18) -> dict:
    if yt_dlp is None:
        raise RuntimeError("yt_dlp não está instalado neste ambiente Python.")
    opts = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": True,
        "playlistend": limit,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        return ydl.extract_info(target, download=False) or {}


def score_channel(channel_handle_or_url: str, tab: str = "shorts", limit: int = 20) -> list[dict]:
    u = channel_handle_or_url.strip()
    if not u.startswith("http"):
        handle = u if u.startswith("@") else f"@{u}"
        u = f"https://www.youtube.com/{handle}/{tab}"
    info = extract_flat(u, limit=limit)
    entries = [e for e in (info.get("entries") or []) if e and e.get("id")]
    views_list = [int(e["view_count"]) for e in entries if e.get("view_count") is not None and int(e["view_count"]) > 0]
    if not views_list:
        return []
    median_v = max(1.0, float(statistics.median(views_list)))
    rows = []
    for e in entries:
        vc = e.get("view_count")
        if vc is None:
            continue
        vc = int(vc)
        ratio = round(vc / median_v, 2)
        rows.append({
            "id": e.get("id"),
            "url": f"https://www.youtube.com/watch?v={e.get('id')}",
            "channel": info.get("channel") or info.get("uploader") or channel_handle_or_url,
            "title": e.get("title") or "",
            "views": vc,
            "channel_median": int(median_v),
            "outlier_x": ratio,
            "duration": e.get("duration"),
        })
    rows.sort(key=lambda r: r["outlier_x"], reverse=True)
    return rows


def search_videos(query: str, limit: int = 10) -> list[dict]:
    info = extract_flat(f"ytsearch{limit}:{query}", limit=limit)
    out = []
    for e in (info.get("entries") or []):
        if not e or not e.get("id"):
            continue
        out.append({
            "id": e.get("id"),
            "url": f"https://www.youtube.com/watch?v={e.get('id')}",
            "channel": e.get("channel") or e.get("uploader") or "",
            "title": e.get("title") or "",
            "views": e.get("view_count"),
            "duration": e.get("duration"),
        })
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description="Radar de Outliers & Autocompletar YouTube (V9)")
    ap.add_argument("--suggest", nargs="+", default=[], help="Termos para testar no autocompletar do YouTube")
    ap.add_argument("--channels", nargs="+", default=[], help="Handles/URLs de canais para medir views/mediana")
    ap.add_argument("--tab", default="shorts", choices=["shorts", "videos"], help="Aba do canal")
    ap.add_argument("--search", nargs="+", default=[], help="Consultas ytsearch para mapear demandas")
    ap.add_argument("--limit", type=int, default=18, help="Itens por canal/busca")
    ap.add_argument("--min-x", type=float, default=2.0, help="Filtro mínimo de múltiplo outlier (padrão 2.0x)")
    ap.add_argument("--hl", default="pt", help="Idioma autocomplete")
    ap.add_argument("--gl", default="BR", help="País autocomplete")
    ap.add_argument("--out", default="", help="Salvar relatório JSON neste caminho")
    args = ap.parse_args()

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    report = {"autocomplete": {}, "channel_outliers": [], "search_hits": {}}

    for q in args.suggest:
        sugs = yt_autocomplete(q, hl=args.hl, gl=args.gl)
        report["autocomplete"][q] = sugs
        print(f"\n[Autocompletar '{q}' ({args.gl}/{args.hl})]")
        if not sugs:
            print("  (sem sugestões)")
        for i, s in enumerate(sugs[:8], 1):
            print(f"  {i}. {s}")

    all_outliers = []
    for ch in args.channels:
        try:
            rows = score_channel(ch, tab=args.tab, limit=args.limit)
        except Exception as exc:
            print(f"\n[Canal {ch}] erro: {exc}")
            continue
        top = [r for r in rows if r["outlier_x"] >= args.min_x]
        all_outliers.extend(top)
        med = rows[0]["channel_median"] if rows else 0
        print(f"\n[Outliers {ch} ({args.tab}) | mediana={med:,}]")
        for r in top[:8]:
            mark = "🔥" if r["outlier_x"] >= 10 else "•"
            print(f"  {mark} {r['outlier_x']:>6.1f}x | {r['views']:>9,} views | {r['title']} ({r['url']})")
    all_outliers.sort(key=lambda r: r["outlier_x"], reverse=True)
    report["channel_outliers"] = all_outliers

    for q in args.search:
        try:
            hits = search_videos(q, limit=min(12, args.limit))
        except Exception as exc:
            print(f"\n[Busca '{q}'] erro: {exc}")
            continue
        report["search_hits"][q] = hits
        print(f"\n[Busca '{q}']")
        for h in hits[:8]:
            vc = f"{h['views']:,}" if h.get("views") is not None else "n/a"
            print(f"  • {vc:>10} views | {h.get('duration') or '?'}s | {h['channel']} | {h['title']}")

    if args.out:
        p = Path(args.out)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nRelatório salvo em: {p}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
