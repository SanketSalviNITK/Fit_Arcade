"""
Synthesize and studio-master all 21 Story Mode voiceover MP3 clips via edge-tts + ffmpeg:
  - NOVA   : Expressive energetic heroine voice (en-US-AvaMultilingualNeural) with warm clarity
  - VEX-9  : Deep menacing rogue AI (en-US-AndrewNeural) processed via ffmpeg pitch-drop +
             metallic robotic flanger + cavernous mainframe echo!
  - SYSTEM : Crisp sci-fi telemetry comms voice (en-US-EmmaMultilingualNeural) with subtle radio EQ

Outputs:
  assets/audio/story/<scene_id>_<beat_idx>.mp3 (128 kbps mono, lightweight & crisp)
  assets/audio/story/manifest.json (exact duration in seconds for every clip!)
"""
import asyncio
import json
import os
import subprocess
import tempfile
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "audio", "story")
os.makedirs(OUT_DIR, exist_ok=True)

# Load STORY_CAMPAIGN straight from js/story-data.js using Node so scripts NEVER drift!
def load_story_beats():
    cmd = [
        "node", "-e",
        "const fs=require('fs'),vm=require('vm');const c={window:{}};"
        "vm.runInNewContext(fs.readFileSync('js/story-data.js','utf8'),c);"
        "const s=c.window.STORY_CAMPAIGN;"
        "const out=[];"
        "const push=(sc)=>sc.beats.forEach((b,i)=>out.push({id:`${sc.id}_${i}`,speaker:b.speaker,text:b.text}));"
        "push(s.prologue);"
        "for(const ch of s.chapters){push(ch.intro);if(ch.postCutscene)push(ch.postCutscene);}"
        "push(s.epilogue);"
        "console.log(JSON.stringify(out));"
    ]
    res = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


VOICE_PROFILES = {
    "NOVA": {
        "voice": "en-US-AvaMultilingualNeural",
        "rate": "+4%",
        "pitch": "+2Hz",
        "filter": "highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=2.5,dynaudnorm=f=150:g=11"
    },
    "VEX-9": {
        "voice": "en-US-AndrewNeural",
        "rate": "-6%",
        "pitch": "-18Hz",
        # Deep cybernetic rogue AI: slight pitch drop + metallic flanger + mainframe hall echo
        "filter": "asetrate=48000*0.90,aresample=48000,highpass=f=70,lowpass=f=5200,flanger=delay=4:depth=2.5:regen=35:speed=1.8,aecho=0.8:0.75:32|64:0.28|0.18,dynaudnorm=f=150:g=11"
    },
    "SYSTEM": {
        "voice": "en-US-EmmaMultilingualNeural",
        "rate": "+2%",
        "pitch": "-2Hz",
        "filter": "highpass=f=220,lowpass=f=4200,aecho=0.8:0.85:22:0.16,dynaudnorm=f=150:g=11"
    }
}


def probe_duration(path):
    cmd = ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path]
    out = subprocess.check_output(cmd, text=True).strip()
    return round(float(out), 2)


async def synth_one(item, tmpdir):
    prof = VOICE_PROFILES.get(item["speaker"], VOICE_PROFILES["SYSTEM"])
    raw_mp3 = os.path.join(tmpdir, f"{item['id']}_raw.mp3")
    final_mp3 = os.path.join(OUT_DIR, f"{item['id']}.mp3")

    comm = edge_tts.Communicate(item["text"], voice=prof["voice"], rate=prof["rate"], pitch=prof["pitch"])
    await comm.save(raw_mp3)

    # Master via ffmpeg into crisp 96 kbps mono MP3 (tiny & punchy!)
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-i", raw_mp3,
        "-ar", "48000", "-ac", "1",
        "-af", prof["filter"],
        "-b:a", "96k",
        final_mp3
    ]
    subprocess.run(cmd, check=True)
    dur = probe_duration(final_mp3)
    return item["id"], dur


async def main():
    beats = load_story_beats()
    print(f"Synthesizing {len(beats)} Story Mode voiceover clips...")
    manifest = {}
    with tempfile.TemporaryDirectory() as tmpdir:
        # Run in controlled concurrency of 4 so edge-tts stays fast and polite
        sem = asyncio.Semaphore(4)
        async def run_item(b):
            async with sem:
                cid, dur = await synth_one(b, tmpdir)
                manifest[cid] = dur
                print(f"  [OK] {cid}.mp3 ({dur:.2f}s) [{b['speaker']}]")
        await asyncio.gather(*(run_item(b) for b in beats))

    mpath = os.path.join(OUT_DIR, "manifest.json")
    with open(mpath, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, sort_keys=True)
    total_kb = sum(os.path.getsize(os.path.join(OUT_DIR, f"{k}.mp3")) for k in manifest) / 1024
    print(f"Done! {len(manifest)} voice clips mastered ({total_kb:.0f} KB total).")


if __name__ == "__main__":
    asyncio.run(main())
