# Tạo sẵn file âm thanh (mp3) cho mọi từ, cụm, câu và lời bài khóa mà app đọc.
# Giọng 1: zh-CN-XiaoxiaoNeural (nữ), giọng 2: zh-CN-YunxiNeural (nam) — dùng cho vai thứ 2 trong bài khóa.
# Chỉ tạo file còn thiếu. Cách dùng (trong thư mục app/):  python scripts/make_audio.py
# Cần:  python -m pip install edge-tts
import asyncio, json, re, sys
from pathlib import Path

import edge_tts

sys.stdout.reconfigure(encoding='utf-8')
ROOT = Path(__file__).resolve().parent.parent
SESS = ROOT / 'src' / 'data' / 'sessions'
OUT = ROOT / 'public' / 'audio'
INDEX = ROOT / 'src' / 'data' / 'audio-index.json'
VOICES = {1: 'zh-CN-XiaoxiaoNeural', 2: 'zh-CN-YunxiNeural'}
CJK = re.compile(r'[\u3400-\u9fff]')
LATIN = re.compile(r'[A-Za-zÀ-ỹ]')


def norm(t: str) -> str:
    # Phải khớp với norm() trong src/tts.ts
    return re.sub(r'\s+', ' ', re.sub(r'[…]+', '，', t)).strip()


def fnv(s: str) -> str:
    # FNV-1a 32 bit trên đơn vị UTF-16, giống src/tts.ts
    h = 0x811C9DC5
    b = s.encode('utf-16-le')
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f'{h:08x}'


def key(slot: int, text: str) -> str:
    return fnv(f'{slot}|{norm(text)}')


def role_of(who: str) -> str:
    return who.split(' · ')[0].strip()


def slot_for(lines, who: str) -> int:
    if not who:
        return 1
    roles = []
    for l in lines:
        r = role_of(l['who'])
        if r and r not in roles:
            roles.append(r)
    return 2 if roles.index(role_of(who)) % 2 == 1 else 1


def collect():
    items = {}

    def add(text, slot=1):
        if not text or not CJK.search(text) or LATIN.search(text):
            return
        t = norm(text)
        items[key(slot, t)] = (slot, t)

    for f in sorted(SESS.glob('*.json')):
        s = json.loads(f.read_text(encoding='utf-8'))
        for v in s['vocab'] + s['extra']:
            add(v['hanzi'])
            for c in v.get('colloc', []):
                add(c['hanzi'])
        for x in s['sentences']:
            add(x['hanzi'])
        for p in s.get('patterns', []):
            add(p['pattern'])
        for d in s.get('dialogues', []):
            for l in d['lines']:
                add(l['hanzi'], slot_for(d['lines'], l['who']))
    # Câu nghe thử trong Cài đặt
    add('您好，我是阿明。请查收报价单。', 1)
    add('好的，谢谢！收到了。', 2)
    return items


async def gen(sem, k, slot, text, stats):
    out = OUT / f'{k}.mp3'
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, VOICES[slot]).save(str(out))
                stats['ok'] += 1
                return
            except Exception as e:  # noqa: BLE001
                if attempt == 3:
                    stats['fail'].append((text, str(e)))
                await asyncio.sleep(2 * (attempt + 1))


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    items = collect()
    todo = [(k, s, t) for k, (s, t) in items.items() if not (OUT / f'{k}.mp3').exists()]
    print(f'tổng {len(items)} câu/từ, cần tạo {len(todo)}')
    stats = {'ok': 0, 'fail': []}
    sem = asyncio.Semaphore(6)
    await asyncio.gather(*(gen(sem, k, s, t, stats) for k, s, t in todo))
    # Xóa file không còn dùng
    removed = 0
    for f in OUT.glob('*.mp3'):
        if f.stem not in items:
            f.unlink(); removed += 1
    have = sorted(f.stem for f in OUT.glob('*.mp3') if f.stat().st_size > 0)
    INDEX.write_text(json.dumps(have) + '\n', encoding='utf-8')
    size = sum(f.stat().st_size for f in OUT.glob('*.mp3'))
    print(f'tạo mới {stats["ok"]}, lỗi {len(stats["fail"])}, xóa {removed}; có {len(have)} file, {size / 1e6:.1f} MB')
    for t, e in stats['fail'][:10]:
        print('  lỗi:', t, e)


asyncio.run(main())
