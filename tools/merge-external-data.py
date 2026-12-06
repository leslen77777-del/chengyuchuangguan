# -*- coding: utf-8 -*-
"""把外部 chinese-xinhua 数据源清洗、去重后合并进小程序现有题库。

用法：
    python tools/merge-external-data.py

源数据：
    D:/upload/chinese-xinhua-master/chinese-xinhua-master/data/idiom.json
    D:/upload/chinese-xinhua-master/chinese-xinhua-master/data/xiehouyu.json

说明：微信主包上限为 2MB，30,895 条成语 + 14,032 条歇后语无法全量打包。
本脚本优先保留现有人工校验过的条目，再按质量筛选补充，控制总包体积。
生成后必须执行 node tools/build-data.js 重新编译 JS 模块。
"""
import json
import random
import re
import shutil
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
BACKUP = ROOT / 'tools' / 'backup' / 'before-merge'

SRC_IDIOM = Path(r'D:/upload/chinese-xinhua-master/chinese-xinhua-master/data/idiom.json')
SRC_XIEHOUYU = Path(r'D:/upload/chinese-xinhua-master/chinese-xinhua-master/data/xiehouyu.json')

TARGET_IDIOMS = 4000
TARGET_XIEHOUYU = 1200
HANZI4 = re.compile(r'^[\u4e00-\u9fa5]{4}$')
COMMON_CHARS = set('一二三四五六七八九十人心意大天小山海风火日月无有不相邻得失时力光名声气色学问思想家国平安成功事业道理情前后来上下高低明暗白千万自言行马龙花口手目')

rng = random.Random(20261204)


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def save(path, data):
    Path(path).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def strip_tone(text):
    """把带声调拼音转成无声调，便于现有拼音搜索。"""
    return ''.join(
        ch for ch in unicodedata.normalize('NFKD', text or '')
        if not unicodedata.combining(ch)
    ).strip()


def clean_text(text, limit):
    value = re.sub(r'\s+', ' ', str(text or '')).strip()
    return value[:limit]


def normalize_xhy_answer(raw):
    """源数据的答案常为「答案；别名（解释）」，拆出主答案与别名。"""
    text = re.sub(r'[（(][^）)]*[）)]', '', str(raw or ''))
    parts = [part.strip(' 。；;，,') for part in re.split(r'[；;，,、/]', text)]
    parts = [part for part in parts if part]
    if not parts:
        return '', []
    return parts[0][:12], parts[1:4]


def guess_difficulty(word):
    score = sum(1 for ch in word if ch in COMMON_CHARS)
    return 1 if score >= 3 else (2 if score >= 1 else 3)


def guess_category(word, explanation):
    text = explanation + word
    if any(k in text for k in ('寓言', '故事', '传说')):
        return '寓言故事'
    if any(k in text for k in ('形容', '性格', '态度', '人的', '心情')):
        return '描写人物'
    if any(k in text for k in ('春天', '秋天', '山水', '天气', '自然', '冰雪')):
        return '自然风光'
    return '常见成语'


def backup_existing():
    BACKUP.mkdir(parents=True, exist_ok=True)
    for name in ('idioms.json', 'xiehouyu.json'):
        source = DATA / name
        if source.exists():
            shutil.copy2(source, BACKUP / name)


def merge_idioms(existing):
    result = [dict(item) for item in existing]
    seen = {item['word'] for item in result}
    source = load(SRC_IDIOM)
    added = 0
    skipped = {'length': 0, 'duplicate': 0, 'pinyin': 0, 'explanation': 0, 'example': 0}

    for item in source:
        if len(result) >= TARGET_IDIOMS:
            break
        word = str(item.get('word') or '').strip()
        if not HANZI4.match(word):
            skipped['length'] += 1
            continue
        if word in seen:
            skipped['duplicate'] += 1
            continue
        pinyin = strip_tone(item.get('pinyin'))
        if not pinyin:
            skipped['pinyin'] += 1
            continue
        explanation = clean_text(item.get('explanation'), 45)
        if not (6 <= len(explanation) <= 45):
            skipped['explanation'] += 1
            continue
        example = clean_text(str(item.get('example') or '').replace('～', word), 35)
        if not example:
            skipped['example'] += 1
            continue

        seen.add(word)
        result.append({
            'id': '',
            'word': word,
            'pinyin': pinyin,
            'firstChar': word[0],
            'lastChar': word[-1],
            'explanation': explanation,
            'example': example,
            'difficulty': guess_difficulty(word),
            'category': guess_category(word, explanation)
        })
        added += 1

    for index, item in enumerate(result, start=1):
        item['id'] = 'idiom_%04d' % index
    return result, added, skipped


def merge_xiehouyu(existing):
    result = [dict(item) for item in existing]
    seen_front = {item['front'] for item in result}
    source = load(SRC_XIEHOUYU)
    answer_pool = [item['answer'] for item in result]
    added = 0
    skipped = {'length': 0, 'duplicate': 0}

    for item in source:
        if len(result) >= TARGET_XIEHOUYU:
            break
        front = clean_text(item.get('riddle'), 30)
        answer, aliases = normalize_xhy_answer(item.get('answer'))
        if not (2 <= len(front) <= 30) or not (1 <= len(answer) <= 12):
            skipped['length'] += 1
            continue
        if front in seen_front:
            skipped['duplicate'] += 1
            continue

        seen_front.add(front)
        answer_pool.append(answer)
        result.append({
            'id': '',
            'front': front,
            'answer': answer,
            'aliases': [alias for alias in aliases if alias != answer],
            'explanation': '歇后语「%s」的后半句是「%s」。' % (front, answer),
            'origin': '民间俗语',
            'difficulty': 1 if len(answer) <= 3 else (2 if len(answer) <= 6 else 3),
            'category': '民间俗语',
            'options': []
        })
        added += 1

    pool = list(dict.fromkeys(answer_pool))
    for item in result:
        answer = item['answer']
        similar = [a for a in pool if a != answer and abs(len(a) - len(answer)) <= 2]
        candidates = similar if len(similar) >= 3 else [a for a in pool if a != answer]
        distractors = rng.sample(candidates, 3)
        options = [answer] + distractors
        rng.shuffle(options)
        item['options'] = options

    for index, item in enumerate(result, start=1):
        item['id'] = 'xhy_%04d' % index
    return result, added, skipped


def main():
    backup_existing()
    existing_idioms = load(DATA / 'idioms.json')
    existing_xhy = load(DATA / 'xiehouyu.json')

    idioms, idiom_added, idiom_skipped = merge_idioms(existing_idioms)
    xhy, xhy_added, xhy_skipped = merge_xiehouyu(existing_xhy)

    save(DATA / 'idioms.json', idioms)
    save(DATA / 'xiehouyu.json', xhy)

    print('成语：原 %d 条，新增 %d 条，合计 %d 条；过滤 %s' % (
        len(existing_idioms), idiom_added, len(idioms), idiom_skipped))
    print('歇后语：原 %d 条，新增 %d 条，合计 %d 条；过滤 %s' % (
        len(existing_xhy), xhy_added, len(xhy), xhy_skipped))
    print('原库备份目录：', BACKUP)
    print('下一步：node tools/build-data.js')


if __name__ == '__main__':
    main()
