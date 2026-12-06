# -*- coding: utf-8 -*-
"""
将 chinese-xinhua 的全量成语数据编译为小程序可用模块。

源数据: D:/upload/chinese-xinhua-master/chinese-xinhua-master/data/idiom.json

输出:
  data/idioms-preview.js              主包首屏 100 条，同步加载，秒开
  pkgDictA/data/chunk-01.js ...       分包分片，每片 1000 条，异步逐批加载
  pkgDictB/data/chunk-02.js ...
  pkgDictC/data/chunk-03.js ...
  utils/full-dict-chunks.js           31 个静态 require.async 加载函数表

设计要点:
- 每条紧凑数组 [word, pinyin, explanation, example]，比对象省约 30% 体积。
- 拼音去声调小写；例句 ～ 替换为成语本身；释义<=32 字、例句<=24 字。
- 主包首屏 100 条立即显示；其余 30800 条拆成 31 片，每片约 120KB，
  通过 require.async 逐批加载，加载一批显示一批，避免长时间白屏。
- 三个分包各约 1.2MB，低于单包 2MB 上限。
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = Path(r"D:/upload/chinese-xinhua-master/chinese-xinhua-master/data/idiom.json")
PACKAGE_ROOTS = ["pkgDictA", "pkgDictB", "pkgDictC"]

MAX_EXPLANATION = 32
MAX_EXAMPLE = 24
PREVIEW_COUNT = 100
CHUNK_SIZE = 1000


def strip_tone(text):
    result = []
    for ch in text:
        decomposed = unicodedata.normalize("NFD", ch)
        base = "".join(c for c in decomposed if unicodedata.category(c) != "Mn")
        result.append(base)
    return "".join(result).lower()


def clean_text(text, limit):
    value = str(text or "")
    value = value.replace("～", "").replace("~", "")
    value = value.replace("\n", "").replace("\r", "").replace("\t", "")
    value = re.sub(r"[★☆《》「」『』“”‘’\"'\[\]（）()·]", "", value)
    value = re.sub(r"\s+", "", value)
    value = value.strip("，。、；：,.;:")
    return value[:limit]


def build_rows():
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    rows = []
    seen = set()
    for item in source:
        word = str(item.get("word") or "").strip()
        if not word or word in seen:
            continue
        pinyin = re.sub(r"[^a-z]", "", strip_tone(str(item.get("pinyin") or "")))
        explanation = clean_text(item.get("explanation"), MAX_EXPLANATION)
        example_raw = str(item.get("example") or "")
        example = clean_text(example_raw.replace("～", word).replace("~", word), MAX_EXAMPLE)
        if not pinyin or not explanation:
            continue
        if example == "无":
            example = ""
        seen.add(word)
        rows.append([word, pinyin, explanation, example])
    return rows


def write_module(target, rows):
    target.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    target.write_text("module.exports=" + body + ";\n", encoding="utf-8")
    return target.stat().st_size


def write_chunk_loader(chunk_count):
    """生成静态分片加载表：微信 require 路径必须是编译期静态字面量。"""
    lines = [
        "/**",
        " * 全量词库分片静态加载表（自动生成，请勿手动修改）。",
        " * 微信小程序 require 路径必须是静态字符串字面量，编译期才能建立模块依赖；",
        " * 动态拼接路径 require.async(variable) 在真机上会加载失败。",
        " */",
        "module.exports = ["
    ]
    for index in range(chunk_count):
        number = str(index + 1).zfill(2)
        root = PACKAGE_ROOTS[index % len(PACKAGE_ROOTS)]
        lines.append(
            "  function () { return require.async('../" + root +
            "/data/chunk-" + number + ".js'); },"
        )
    lines.append("];")
    target = ROOT / "utils/full-dict-chunks.js"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return target.stat().st_size


def main():
    rows = build_rows()
    if not rows:
        raise SystemExit("没有可用的成语数据")

    # 首屏数据：按源数据顺序取前 100 条，同步加载
    preview = rows[:PREVIEW_COUNT]
    rest = rows[PREVIEW_COUNT:]
    preview_size = write_module(ROOT / "data/idioms-preview.js", preview)
    print("data/idioms-preview.js", "rows", len(preview), round(preview_size / 1024, 1), "KB")

    # 其余数据拆片，轮流分配到 3 个分包，保证各包体积均衡
    chunks = [rest[i:i + CHUNK_SIZE] for i in range(0, len(rest), CHUNK_SIZE)]
    package_sizes = [0, 0, 0]
    for index, chunk in enumerate(chunks):
        package_index = index % len(PACKAGE_ROOTS)
        rel = PACKAGE_ROOTS[package_index] + "/data/chunk-" + str(index + 1).zfill(2) + ".js"
        size = write_module(ROOT / rel, chunk)
        package_sizes[package_index] += size

    for root, size in zip(PACKAGE_ROOTS, package_sizes):
        print(root, "chunks", len([c for i, c in enumerate(chunks) if i % 3 == PACKAGE_ROOTS.index(root)]),
              round(size / 1024 / 1024, 2), "MB")

    loader_size = write_chunk_loader(len(chunks))
    print("utils/full-dict-chunks.js", "loaders", len(chunks), round(loader_size / 1024, 1), "KB")

    print("total rows", len(rows), "chunks", len(chunks))
    if max(package_sizes) > 1900 * 1024:
        raise SystemExit("分包体积超过 1.9MB 安全线")
    if preview_size > 200 * 1024:
        raise SystemExit("首屏数据超过 200KB，请减少 PREVIEW_COUNT")


if __name__ == "__main__":
    main()
