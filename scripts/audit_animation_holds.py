import os
import sys
import subprocess
import json
import numpy as np

def analyze_video_holds(video_path, threshold=0.003, fps=30):
    if not os.path.exists(video_path):
        print(f"Error: {video_path} not found.")
        sys.exit(1)

    # Probe duration and dimensions
    cmd_probe = [
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,nb_frames,r_frame_rate",
        "-of", "json", video_path
    ]
    res = subprocess.run(cmd_probe, capture_output=True, text=True)
    probe_data = json.loads(res.stdout)
    width = 360  # Downscale for fast differential calculation
    height = 640

    # Read downscaled grayscale frames via ffmpeg pipe
    cmd_ffmpeg = [
        "ffmpeg", "-i", video_path,
        "-vf", f"scale={width}:{height},format=gray",
        "-f", "rawvideo",
        "-pix_fmt", "gray",
        "-"
    ]
    pipe = subprocess.Popen(cmd_ffmpeg, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)

    frame_size = width * height
    frame_idx = 0
    prev_frame = None

    diffs = []
    holds = []
    current_hold_start = None

    print(f"Analyzing {video_path} at {width}x{height} (Sliding 6s Window + Zero-Holds)...")

    while True:
        raw = pipe.stdout.read(frame_size)
        if not raw or len(raw) < frame_size:
            break
        
        curr_frame = np.frombuffer(raw, dtype=np.uint8).astype(np.float32) / 255.0
        
        if prev_frame is not None:
            # Mean absolute difference between consecutive frames
            diff = float(np.mean(np.abs(curr_frame - prev_frame)))
            diffs.append((frame_idx, diff))

            is_static = (diff < threshold)
            if is_static:
                if current_hold_start is None:
                    current_hold_start = frame_idx
            else:
                if current_hold_start is not None:
                    duration_frames = frame_idx - current_hold_start
                    duration_sec = duration_frames / fps
                    if duration_sec >= 0.5:
                        holds.append({
                            "start_frame": int(current_hold_start),
                            "end_frame": int(frame_idx - 1),
                            "duration_frames": int(duration_frames),
                            "duration_sec": round(float(duration_sec), 2),
                            "time_start_sec": round(float(current_hold_start / fps), 2),
                            "time_end_sec": round(float((frame_idx - 1) / fps), 2)
                        })
                    current_hold_start = None

        prev_frame = curr_frame
        frame_idx += 1

    pipe.wait()

    if current_hold_start is not None:
        duration_frames = frame_idx - current_hold_start
        duration_sec = duration_frames / fps
        if duration_sec >= 0.5:
            holds.append({
                "start_frame": int(current_hold_start),
                "end_frame": int(frame_idx - 1),
                "duration_frames": int(duration_frames),
                "duration_sec": round(float(duration_sec), 2),
                "time_start_sec": round(float(current_hold_start / fps), 2),
                "time_end_sec": round(float((frame_idx - 1) / fps), 2)
            })

    total_frames = frame_idx
    static_frames_count = sum(1 for _, d in diffs if d < threshold)
    pct_static = (static_frames_count / max(1, len(diffs))) * 100.0

    # Calculate Global Motion Contrast
    diff_values = np.array([d for _, d in diffs], dtype=np.float32)
    seconds_count = int(np.ceil(len(diff_values) / fps))
    per_sec_means = []
    for s in range(seconds_count):
        chunk = diff_values[s * fps : (s + 1) * fps]
        if len(chunk) > 0:
            per_sec_means.append(float(np.mean(chunk)))
    
    mean_motion = float(np.mean(per_sec_means)) if per_sec_means else 0.0
    std_motion = float(np.std(per_sec_means)) if per_sec_means else 0.0
    global_motion_contrast_pct = (std_motion / max(1e-6, mean_motion)) * 100.0

    # =========================================================================
    # REGRA 2 DO PADRÃO V6: QA DE MOVIMENTO POR JANELA DESLIZANTE DE 6 SEGUNDOS
    # "Em qualquer janela de 6s o movimento tem que variar pelo menos 40%
    # (calmo vs pico). Não aceitar a média global, pois 2 picos escondem 30s planos."
    # =========================================================================
    win_size = int(6.0 * fps)
    step_size = int(1.0 * fps)
    total_diff_count = len(diff_values)
    
    windows_6s = []
    failing_windows_6s = []

    for start_f in range(0, max(1, total_diff_count - win_size + 1), step_size):
        end_f = min(total_diff_count, start_f + win_size)
        chunk = diff_values[start_f:end_f]
        if len(chunk) < win_size * 0.7:
            continue
        
        calm = float(np.percentile(chunk, 10))
        peak = float(np.percentile(chunk, 90))
        variation_pct = ((peak - calm) / max(1e-6, peak)) * 100.0
        std_mean_pct = (float(np.std(chunk)) / max(1e-6, float(np.mean(chunk)))) * 100.0

        win_info = {
            "start_frame": int(start_f),
            "end_frame": int(end_f),
            "time_start_sec": round(float(start_f / fps), 2),
            "time_end_sec": round(float(end_f / fps), 2),
            "calm": round(calm, 5),
            "peak": round(peak, 5),
            "variation_pct": round(variation_pct, 1),
            "std_mean_pct": round(std_mean_pct, 1),
            "passed": bool(variation_pct >= 40.0)
        }
        windows_6s.append(win_info)
        if variation_pct < 40.0:
            failing_windows_6s.append(win_info)

    pct_failing_windows = (len(failing_windows_6s) / max(1, len(windows_6s))) * 100.0

    # Gate Status V6
    passed_static = (pct_static < 5.0)
    passed_holds = (len(holds) == 0)
    passed_sliding_windows = (len(failing_windows_6s) == 0)
    gate_passed = passed_static and passed_holds and passed_sliding_windows

    print(f"\n=================================================================")
    print(f"--- RELATÓRIO DO GATE DETERMINÍSTICO V6: {video_path} ---")
    print(f"=================================================================")
    print(f"Total de Quadros Analisados: {total_frames} ({total_frames/fps:.2f}s)")
    print(f"1. Quadros Estáticos (< {threshold} diff): {static_frames_count} ({pct_static:.2f}%) [Teto: < 5,00%]")
    print(f"2. Holds Contínuos >= 0,5s: {len(holds)} [Teto: 0]")
    print(f"3. Contraste Global (Std/Mean por seg): {global_motion_contrast_pct:.1f}%")
    print(f"4. Janelas Deslizantes de 6s Analisadas: {len(windows_6s)}")
    print(f"   - Janelas Aprovadas (>= 40% calmo vs pico): {len(windows_6s) - len(failing_windows_6s)}")
    print(f"   - Janelas Reprovadas (< 40% calmo vs pico): {len(failing_windows_6s)} ({pct_failing_windows:.1f}%) [Teto: 0]")

    if holds:
        print("\n[ALERTA] Holds >= 0,5s detectados:")
        for h in holds:
            print(f"  - Frames {h['start_frame']}..{h['end_frame']} ({h['time_start_sec']}s - {h['time_end_sec']}s): {h['duration_sec']}s")

    if failing_windows_6s:
        print("\n[ALERTA] Janelas de 6s com variação insuficiente (< 40% calmo vs pico):")
        for fw in failing_windows_6s[:10]:
            print(f"  - Janela {fw['time_start_sec']}s - {fw['time_end_sec']}s: variação = {fw['variation_pct']}% (calm={fw['calm']}, peak={fw['peak']})")
        if len(failing_windows_6s) > 10:
            print(f"  ... e mais {len(failing_windows_6s) - 10} janelas.")

    print(f"\nSTATUS DO GATE DETERMINÍSTICO V6: {'APROVADO (GREEN)' if gate_passed else 'REPROVADO (RED)'}")
    print(f"=================================================================\n")

    report_path = "reports/AUDIT-HOLDS.json"
    os.makedirs("reports", exist_ok=True)
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump({
            "video": video_path,
            "gate_passed": gate_passed,
            "total_frames": int(total_frames),
            "pct_static": round(float(pct_static), 2),
            "holds_count": len(holds),
            "global_motion_contrast_pct": round(float(global_motion_contrast_pct), 1),
            "sliding_windows_count": len(windows_6s),
            "failing_windows_6s_count": len(failing_windows_6s),
            "holds": holds,
            "failing_windows_6s": failing_windows_6s
        }, f, indent=2)

    if not gate_passed:
        sys.exit(1)
    else:
        sys.exit(0)

if __name__ == "__main__":
    v_path = sys.argv[1] if len(sys.argv) > 1 else "out/bugi-teletransporte.mp4"
    analyze_video_holds(v_path)
