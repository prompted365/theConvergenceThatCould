#!/usr/bin/env python3
"""
Test ElevenLabs Dubbing API with clips 1-5
Compare English vs Spanish output durations
"""
import os
import json
import time
import base64
import subprocess
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode

API_KEY = os.environ.get('ELEVENLABS_API_KEY')
BASE_DIR = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX")
EN_CLIPS_DIR = BASE_DIR / "outputs" / "final_with_vo_v2"
OUTPUT_DIR = BASE_DIR / "outputs" / "dubbing_test"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def get_duration(path):
    cmd = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)]
    result = subprocess.run(cmd, capture_output=True, text=True)
    return float(result.stdout.strip()) if result.returncode == 0 else 0

def create_dubbing_job(video_path, target_lang='es'):
    """Submit video to dubbing API"""
    import http.client
    import mimetypes
    
    # Read video file
    with open(video_path, 'rb') as f:
        video_data = f.read()
    
    # Create multipart form data
    boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW'
    
    body = []
    # Add file
    body.append(f'--{boundary}'.encode())
    body.append(f'Content-Disposition: form-data; name="file"; filename="{video_path.name}"'.encode())
    body.append(b'Content-Type: video/mp4')
    body.append(b'')
    body.append(video_data)
    
    # Add target_lang
    body.append(f'--{boundary}'.encode())
    body.append(b'Content-Disposition: form-data; name="target_lang"')
    body.append(b'')
    body.append(b'es')
    
    # Add source_lang
    body.append(f'--{boundary}'.encode())
    body.append(b'Content-Disposition: form-data; name="source_lang"')
    body.append(b'')
    body.append(b'en')
    
    # Add num_speakers
    body.append(f'--{boundary}'.encode())
    body.append(b'Content-Disposition: form-data; name="num_speakers"')
    body.append(b'')
    body.append(b'1')
    
    # Add name
    body.append(f'--{boundary}'.encode())
    body.append(b'Content-Disposition: form-data; name="name"')
    body.append(b'')
    body.append(f'mito_test_{video_path.stem}'.encode())
    
    body.append(f'--{boundary}--'.encode())
    body.append(b'')
    
    body_bytes = b'\r\n'.join(body)
    
    conn = http.client.HTTPSConnection("api.elevenlabs.io")
    headers = {
        'xi-api-key': API_KEY,
        'Content-Type': f'multipart/form-data; boundary={boundary}'
    }
    
    conn.request("POST", "/v1/dubbing", body_bytes, headers)
    response = conn.getresponse()
    data = response.read()
    conn.close()
    
    return json.loads(data)

def check_dubbing_status(dubbing_id):
    """Check status of dubbing job"""
    import http.client
    conn = http.client.HTTPSConnection("api.elevenlabs.io")
    headers = {'xi-api-key': API_KEY}
    conn.request("GET", f"/v1/dubbing/{dubbing_id}", headers=headers)
    response = conn.getresponse()
    data = response.read()
    conn.close()
    return json.loads(data)

def download_dubbed_audio(dubbing_id, lang_code, output_path):
    """Download dubbed result"""
    import http.client
    conn = http.client.HTTPSConnection("api.elevenlabs.io")
    headers = {'xi-api-key': API_KEY}
    conn.request("GET", f"/v1/dubbing/{dubbing_id}/audio/{lang_code}", headers=headers)
    response = conn.getresponse()
    data = response.read()
    conn.close()
    
    with open(output_path, 'wb') as f:
        f.write(data)
    return output_path

def main():
    print("="*70)
    print("DUBBING API TEST - Clips 1-5")
    print("="*70)
    
    if not API_KEY:
        print("ERROR: ELEVENLABS_API_KEY not set")
        return
    
    results = []
    
    for clip_id in range(1, 6):
        en_clip = EN_CLIPS_DIR / f"final_clip_{clip_id:03d}.mp4"
        if not en_clip.exists():
            print(f"Clip {clip_id}: NOT FOUND")
            continue
        
        en_duration = get_duration(en_clip)
        print(f"\n[Clip {clip_id}] EN duration: {en_duration:.3f}s")
        print(f"  Submitting to dubbing API...")
        
        # Submit job
        try:
            job = create_dubbing_job(en_clip)
            print(f"  Job ID: {job.get('dubbing_id')}")
            print(f"  Expected: {job.get('expected_duration_sec')}s")
            
            results.append({
                'clip_id': clip_id,
                'en_duration': en_duration,
                'dubbing_id': job.get('dubbing_id'),
                'expected_duration': job.get('expected_duration_sec')
            })
        except Exception as e:
            print(f"  ERROR: {e}")
            results.append({
                'clip_id': clip_id,
                'en_duration': en_duration,
                'error': str(e)
            })
    
    # Save initial results
    with open(OUTPUT_DIR / "dubbing_jobs.json", 'w') as f:
        json.dump(results, f, indent=2)
    
    print(f"\n{'='*70}")
    print(f"Submitted {len([r for r in results if 'dubbing_id' in r])} jobs")
    print(f"Results saved to: {OUTPUT_DIR / 'dubbing_jobs.json'}")
    print(f"\nRun check_dubbing_status.py to poll for completion")

if __name__ == '__main__':
    main()
