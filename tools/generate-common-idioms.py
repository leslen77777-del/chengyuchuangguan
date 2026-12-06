# -*- coding: utf-8 -*-
"""从现有词库生成学习页专用的常用 100 条成语模块。

优先使用 data/idioms.json 中人工校验过的释义与例句，
不足时回退到 data/idioms-preview.js 和 pkgDictA/B/C 的全量分片。

输出：data/common-idioms.js
格式：module.exports = [[word, pinyin, explanation, example], ...];
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

COMMON_WORDS = [
    '一心一意', '一举两得', '一鸣惊人', '一帆风顺', '一见如故',
    '一往无前', '一鼓作气', '一丝不苟', '一诺千金', '一日千里',
    '一言九鼎', '一箭双雕', '一叶知秋', '一马当先', '一模一样',
    '一针见血', '一望无际', '一清二楚', '一干二净', '一呼百应',
    '一板一眼', '一本正经', '一气呵成', '一如既往', '一尘不染',
    '一视同仁', '一言为定', '一劳永逸',
    '守株待兔', '画蛇添足', '掩耳盗铃', '井底之蛙', '狐假虎威',
    '刻舟求剑', '滥竽充数', '叶公好龙', '对牛弹琴', '自相矛盾',
    '亡羊补牢', '买椟还珠', '南辕北辙', '邯郸学步', '望梅止渴',
    '胸有成竹', '熟能生巧', '水滴石穿', '精卫填海', '愚公移山',
    '夸父逐日', '专心致志', '聚精会神', '全神贯注', '心花怒放',
    '心旷神怡', '心平气和', '心满意足', '万众一心', '全心全意',
    '三心二意', '问心无愧', '安居乐业', '意味深长', '意想不到',
    '如愿以偿', '大显身手', '大步流星', '大惊小怪', '百发百中',
    '大公无私', '爱不释手', '大海捞针', '八仙过海', '小心翼翼',
    '笨鸟先飞', '小试牛刀', '天衣无缝', '不可思议', '天高云淡',
    '天南地北', '天经地义', '天马行空', '按图索骥', '天长地久',
    '天下太平', '人山人海', '人定胜天', '安然无恙', '半途而废',
    '班门弄斧', '山清水秀', '成千上万', '水到渠成', '层出不穷',
    '高山流水', '风平浪静', '风和日丽', '风雨同舟', '出类拔萃',
    '日积月累', '日新月异'
]


def normalize_pinyin(value):
    return re.sub(r'\s+', '', str(value or '')).strip()


def load_js_rows(path):
    text = path.read_text(encoding='utf-8')
    if '=' not in text:
        return []
    payload = text[text.index('=') + 1:].strip()
    if payload.endswith(';'):
        payload = payload[:-1]
    data = json.loads(payload)
    return data if isinstance(data, list) else []


def build_map():
    result = {}
    curated = ROOT / 'data' / 'idioms.json'
    for item in json.loads(curated.read_text(encoding='utf-8')):
        word = str(item.get('word') or '').strip()
        if not word or word in result:
            continue
        result[word] = [
            word,
            normalize_pinyin(item.get('pinyin')),
            str(item.get('explanation') or '').strip(),
            str(item.get('example') or '').strip()
        ]

    sources = [ROOT / 'data' / 'idioms-preview.js']
    sources.extend(sorted(ROOT.glob('pkgDict*/data/chunk-*.js')))
    for path in sources:
        if not path.exists():
            continue
        for row in load_js_rows(path):
            if not isinstance(row, list) or len(row) < 4:
                continue
            word = str(row[0] or '').strip()
            if not word or word in result:
                continue
            result[word] = [
                word,
                normalize_pinyin(row[1]),
                str(row[2] or '').strip(),
                str(row[3] or '').strip()
            ]
    return result


def main():
    mapping = build_map()
    missing = []
    selected = []
    seen = set()

    for word in COMMON_WORDS:
        if word in seen:
            continue
        seen.add(word)
        row = mapping.get(word)
        if not row or not row[0] or not row[1] or not row[2]:
            missing.append(word)
            continue
        selected.append([row[0], row[1], row[2], row[3]])

    if missing:
        raise SystemExit('以下常用成语未找到完整数据：' + '、'.join(missing))
    if len(selected) != 100:
        raise SystemExit('常用成语数量应为 100，实际 ' + str(len(selected)))

    output = ROOT / 'data' / 'common-idioms.js'
    content = 'module.exports = ' + json.dumps(
        selected, ensure_ascii=False, separators=(',', ':')
    ) + ';\n'
    output.write_text(content, encoding='utf-8')
    print('common-idioms.js <- ' + str(len(selected)) + ' 条, ' + str(len(content.encode('utf-8'))) + ' bytes')


if __name__ == '__main__':
    main()
