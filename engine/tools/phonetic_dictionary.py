#!/usr/bin/env python3
"""phonetic_dictionary.py — Pré-processamento fonético centralizado PT-BR antes do TTS (Studio V2).

Uso CLI:
  python engine/tools/phonetic_dictionary.py projects/meu-video/script.json --out projects/meu-video/script_tts.json --prompt projects/meu-video/tts_prompt.txt
  python engine/tools/phonetic_dictionary.py roteiro.txt --out roteiro_tts.txt
"""
import argparse
import json
import re
from pathlib import Path

DICT_PATH = Path(__file__).resolve().with_name("phonetic_dictionary.json")


def load_dictionary(path: Path = DICT_PATH) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _compile_flags(flag_str: str) -> int:
    f = 0
    if "i" in (flag_str or "").lower():
        f |= re.IGNORECASE
    return f


def apply_phonetics(text: str, dictionary: dict = None) -> str:
    if not text:
        return ""
    d = dictionary or load_dictionary()
    out = str(text)
    for group in ("properNames", "unitsAndSymbols", "acronyms"):
        for rule in d.get(group, []):
            out = re.sub(rule["pattern"], rule["replace"], out, flags=_compile_flags(rule.get("flags", "")))
    out = re.sub(r"[ \t]{2,}", " ", out)
    return out.strip()


def find_unexpanded_tokens(tts_text: str, dictionary: dict = None) -> list:
    d = dictionary or load_dictionary()
    hits = []
    for pat in d.get("forbiddenRawForTts", []):
        if re.search(pat, tts_text or ""):
            hits.append(pat)
    return hits


def preprocess_script_obj(script_obj: dict, dictionary: dict = None) -> dict:
    d = dictionary or load_dictionary()
    out = json.loads(json.dumps(script_obj, ensure_ascii=False))
    turns = out.get("turns", [])
    for t in turns:
        disp = t.get("displayText") or t.get("text") or ""
        t["displayText"] = disp
        t["ttsText"] = apply_phonetics(disp, d)
    out["phoneticsApplied"] = True
    out["phoneticVersion"] = d.get("version", "2.0")
    out["dictionary"] = str(DICT_PATH.name)
    return out


def format_tts_prompt(script_tts_obj: dict) -> str:
    lines = [
        "# ROTEIRO FONÉTICO PRONTO PARA GEMINI 3.8 FLASH TTS (Charon = Lua | Puck = Bugui)",
        "# Observação: Bugui grafado como Búgui + siglas/unidades expandidas foneticamente.",
        ""
    ]
    for idx, t in enumerate(script_tts_obj.get("turns", [])):
        sp_raw = str(t.get("speaker", "narrator")).lower()
        voice = "Puck (Búgui)" if sp_raw in ("bugui", "bugi") else "Charon (Lua)"
        txt = t.get("ttsText") or apply_phonetics(t.get("text", ""))
        notes = []
        if t.get("energy"):
            notes.append(f"energy={t['energy']}")
        if t.get("speed"):
            notes.append(f"speed={t['speed']}x")
        if t.get("overlapMs"):
            notes.append(f"overlapMs={t['overlapMs']}")
        tag = f" [{', '.join(notes)}]" if notes else ""
        lines.append(f"[T{idx} · {voice}]{tag}: {txt}")
    return "\n".join(lines) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input", help="Arquivo .json (script.json / script_tts.json) ou .txt")
    ap.add_argument("--out", help="Saída JSON/TXT fonética")
    ap.add_argument("--prompt", help="Opcional: arquivo .txt formatado para Gemini TTS")
    ap.add_argument("--check", action="store_true", help="Valida se o arquivo já está livre de tokens fonéticos sem conversão")
    args = ap.parse_args()

    src = Path(args.input)
    d = load_dictionary()
    raw = src.read_text(encoding="utf-8")

    if args.check:
        issues = []
        if src.suffix.lower() == ".json":
            obj = json.loads(raw)
            if not obj.get("phoneticsApplied"):
                issues.append("phoneticsApplied != true")
            for idx, t in enumerate(obj.get("turns", obj.get("parts", obj.get("segments", [])))):
                txt = t.get("ttsText") if isinstance(t, dict) else str(t)
                if txt is None and isinstance(t, dict):
                    txt = t.get("text", "")
                bad = find_unexpanded_tokens(txt or "", d)
                if bad:
                    issues.append(f"turn[{idx}]: {bad}")
        else:
            bad = find_unexpanded_tokens(raw, d)
            if bad:
                issues.append(f"tokens={bad}")
        if issues:
            print("PHONETIC_CHECK_FAIL:", "; ".join(issues))
            raise SystemExit(1)
        print(f"PHONETIC_CHECK_OK -> {src}")
        return

    if src.suffix.lower() == ".json":
        obj = json.loads(raw)
        res = preprocess_script_obj(obj, d)
        out_path = Path(args.out) if args.out else src.with_name(src.stem + "_tts.json")
        out_path.write_text(json.dumps(res, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"✔ Fonética V2 aplicada -> {out_path} ({len(res.get('turns', []))} turnos)")
        if args.prompt:
            p_path = Path(args.prompt)
            p_path.write_text(format_tts_prompt(res), encoding="utf-8")
            print(f"✔ Prompt TTS pronto -> {p_path}")
    else:
        res_txt = apply_phonetics(raw, d)
        out_path = Path(args.out) if args.out else src.with_name(src.stem + "_tts.txt")
        out_path.write_text(res_txt + "\n", encoding="utf-8")
        print(f"✔ Fonética V2 aplicada -> {out_path}")


if __name__ == "__main__":
    main()
