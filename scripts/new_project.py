#!/usr/bin/env python3
"""Cria projeto novo multiplataforma: python scripts/new_project.py slug [--canal easter]"""
import argparse, os, re, sys
DIRS = ["assets", "audio", "keyframes", "takes", "output", "auditoria"]
FILES = {
    "roteiro.md": "# Roteiro\n\nTitulo (<=45 chars, duvida, sem entregar resposta):\n\nGancho falado frame 0:\n\nNumero-regua:\n\nLoop sintatico (fim emenda no inicio):\n\nVoto binario fixado:\n",
    "plano-takes.md": "# Plano de takes\n\n| Take | Cena | Acao unica | Outcome travado | Custo |\n|---|---|---|---|---|\n| T1 climax | | | | |\n\nClimax primeiro, auditado antes de gastar nos demais.\n",
    "pacote-postagem.md": "# Pacote de postagem\n\nCanal destino (confirmar na tela antes do upload):\nTitulo:\nDescricao:\nCapa (tecnica + numero + duvida):\nComentario fixado:\nIA: sim | Criancas: nao | Idioma: pt-BR | Categoria: Entretenimento\n",
}
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--canal", default="")
    a = ap.parse_args()
    slug = re.sub(r"[^a-z0-9-]", "-", a.slug.lower()).strip("-")
    root = os.path.join("projects", slug)
    if os.path.exists(root):
        print(f"ja existe: {root}"); return 1
    for d in DIRS:
        os.makedirs(os.path.join(root, d))
    for name, body in FILES.items():
        with open(os.path.join(root, name), "w", encoding="utf-8") as f:
            f.write(body + (f"\nCanal: {a.canal}\n" if a.canal and name == "pacote-postagem.md" else ""))
    print(f"projeto criado: {root}")
    return 0
if __name__ == "__main__":
    sys.exit(main())
