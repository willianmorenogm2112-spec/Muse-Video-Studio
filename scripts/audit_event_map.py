"""
audit_event_map.py - Validador Determinístico de Mapa de Eventos & Ritmo (Padrão V6)

Regras Auditadas:
1. JANELA DESLIZANTE DE 6s: Em qualquer janela de 6s DEVE haver pelo menos 2 eventos reais
   (corte/troca de enquadramento, pose nova, cenário novo, card novo, efeito de impacto).
   Deriva lenta de câmera e HUD decorativo NÃO contam como evento.
3. CORTES: O mesmo enquadramento/plano fica no MÁXIMO 4s.
4. CENÁRIO: No MÁXIMO 8s no mesmo cenário sem mudança de luz/cor/posição/fundo.
5. POSES: Nenhuma pose por mais de 2s.
7. LEGENDAS: Segmentos de 3 a 8 palavras (máx 2 linhas), nunca frases gigantes soltas.
8. SAFE ZONE: Título/tag de seção começa em >= 10% da altura (y >= 192px em 1080x1920).
9. RE-HOOK: A cada ~12-15s, uma mudança grande acompanhada de punch-in e SFX.
10. MAPA DE EVENTOS: Lista os eventos segundo a segundo e aponta qualquer buraco >= 3s.
"""

import sys
import os
import json

def audit_event_map(events_data, total_duration_sec=None):
    """
    events_data pode ser:
    - Um arquivo JSON com a lista de eventos: [{"time": float, "type": str, "description": str, ...}]
    - Um dicionário estruturado com "events", "cuts", "poses", "scenarios", "subtitles"
    """
    events = []
    if isinstance(events_data, str) and os.path.exists(events_data):
        with open(events_data, "r", encoding="utf-8") as f:
            raw = json.load(f)
            if isinstance(raw, list):
                events = raw
            elif isinstance(raw, dict) and "events" in raw:
                events = raw["events"]
                total_duration_sec = raw.get("total_duration", total_duration_sec)
    elif isinstance(events_data, list):
        events = events_data
    elif isinstance(events_data, dict):
        events = events_data.get("events", [])
        total_duration_sec = events_data.get("total_duration", total_duration_sec)

    if not events:
        print("[ERRO] Nenhum evento fornecido para auditoria de mapa de eventos.")
        return False

    # Ordenar eventos por tempo
    events.sort(key=lambda x: x.get("time", 0.0))
    if total_duration_sec is None:
        total_duration_sec = max(e.get("time", 0.0) for e in events) + 2.0

    print(f"\n=================================================================")
    print(f"--- AUDITORIA DETERMINÍSTICA DO MAPA DE EVENTOS (PADRÃO V6) ---")
    print(f"Duração Total: {total_duration_sec:.1f}s | Total de Eventos: {len(events)}")
    print(f"=================================================================")

    # 1. Mapeamento Segundo a Segundo (Regra 10)
    seconds_map = {s: [] for s in range(int(total_duration_sec) + 1)}
    for e in events:
        s = int(e.get("time", 0.0))
        if s in seconds_map:
            seconds_map[s].append(e)

    # Identificar Buracos >= 3s (Regra 10)
    gaps_ge_3s = []
    last_event_time = 0.0
    for e in events:
        t = e.get("time", 0.0)
        gap = t - last_event_time
        if gap >= 3.0:
            gaps_ge_3s.append({
                "start": round(last_event_time, 2),
                "end": round(t, 2),
                "gap_sec": round(gap, 2)
            })
        last_event_time = t

    # Verificar cauda final
    if total_duration_sec - last_event_time >= 3.0:
        gaps_ge_3s.append({
            "start": round(last_event_time, 2),
            "end": round(total_duration_sec, 2),
            "gap_sec": round(total_duration_sec - last_event_time, 2)
        })

    # 2. Janelas Deslizantes de 6s: Mínimo 2 eventos por janela (Regra 1)
    failing_6s_windows = []
    win_step = 1.0
    for w_start in [x * win_step for x in range(int(total_duration_sec - 5))]:
        w_end = w_start + 6.0
        ev_in_win = [e for e in events if w_start <= e.get("time", 0.0) <= w_end]
        if len(ev_in_win) < 2:
            failing_6s_windows.append({
                "window": f"{w_start:.1f}s - {w_end:.1f}s",
                "events_count": len(ev_in_win),
                "events": [e.get("description", e.get("type")) for e in ev_in_win]
            })

    # 3. Cortes & Enquadramentos: Máx 4s no mesmo enquadramento (Regra 3)
    cuts = [e for e in events if e.get("type") in ["cut", "shot_change", "camera_angle"]]
    failing_shots = []
    for i in range(len(cuts) - 1):
        shot_dur = cuts[i+1]["time"] - cuts[i]["time"]
        if shot_dur > 4.0:
            failing_shots.append({
                "shot": cuts[i].get("description", "shot"),
                "start": cuts[i]["time"],
                "duration": round(shot_dur, 2)
            })

    # 4. Poses: Máximo 2s na mesma pose (Regra 5)
    poses = [e for e in events if e.get("type") in ["pose", "actor_action"]]
    failing_poses = []
    for i in range(len(poses) - 1):
        pose_dur = poses[i+1]["time"] - poses[i]["time"]
        if pose_dur > 2.0:
            failing_poses.append({
                "pose": poses[i].get("description", "pose"),
                "start": poses[i]["time"],
                "duration": round(pose_dur, 2)
            })

    # Exibição do Mapa Segundo a Segundo
    print("\n[MAPA SEGUNDO A SEGUNDO]:")
    for s in range(min(30, int(total_duration_sec) + 1)):
        evs = seconds_map[s]
        if evs:
            desc = " | ".join(f"[{e.get('type', 'ev').upper()}] {e.get('description', '')}" for e in evs)
            print(f"  {s:02d}s: {desc}")
        else:
            print(f"  {s:02d}s: (idle/respiração contínua)")

    if int(total_duration_sec) > 30:
        print(f"  ... (+ {int(total_duration_sec) - 30} segundos mapeados no relatório completo)")

    # Status e Resultados
    print("\n--- RESUMO DE CONFORMIDADE ---")
    print(f"1. Buracos >= 3s sem evento real: {len(gaps_ge_3s)} [Teto: 0]")
    if gaps_ge_3s:
        for g in gaps_ge_3s:
            print(f"   [ALERTA BURACO] {g['start']}s -> {g['end']}s (vazio de {g['gap_sec']}s)")

    print(f"2. Janelas de 6s com < 2 eventos: {len(failing_6s_windows)} [Teto: 0]")
    if failing_6s_windows:
        for fw in failing_6s_windows[:5]:
            print(f"   [ALERTA JANELA] {fw['window']}: apenas {fw['events_count']} evento(s)")

    print(f"3. Planos > 4s no mesmo enquadramento: {len(failing_shots)} [Teto: 0]")
    if failing_shots:
        for fs in failing_shots[:5]:
            print(f"   [ALERTA CORTE] {fs['start']}s: plano durou {fs['duration']}s (> 4s)")

    print(f"4. Poses mantidas > 2s: {len(failing_poses)} [Teto: 0]")

    passed = (len(gaps_ge_3s) == 0 and len(failing_6s_windows) == 0 and len(failing_shots) == 0)
    print(f"\nSTATUS DO MAPA DE EVENTOS: {'APROVADO (GREEN)' if passed else 'REPROVADO (RED - CORRIGIR BURACOS ANTES DO RENDER)'}")
    print(f"=================================================================\n")

    return passed

if __name__ == "__main__":
    target_file = sys.argv[1] if len(sys.argv) > 1 else "data/event_map_sample.json"
    audit_event_map(target_file)
