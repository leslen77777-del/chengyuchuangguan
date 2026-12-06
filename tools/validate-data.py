"""题库数据校验脚本：校验成语与歇后语 JSON 的结构和内容。"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IDIOM_FILE = ROOT / "data" / "idioms.json"
XHY_FILE = ROOT / "data" / "xiehouyu.json"
PICTURE_FILE = ROOT / "data" / "picture-quiz.json"
HANZI = re.compile(r"^[\u4e00-\u9fa5]{4}$")


def load(path):
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def validate_idioms():
    errors = []
    items = load(IDIOM_FILE)
    words = [item.get("word", "") for item in items]
    if len(words) != len(set(words)):
        errors.append("成语 word 存在重复")
    for index, item in enumerate(items):
        word = item.get("word", "")
        if not HANZI.match(word):
            errors.append("第 %d 条不是四字汉字: %s" % (index + 1, word))
        if item.get("firstChar") != word[:1] or item.get("lastChar") != word[-1:]:
            errors.append("第 %d 条首尾字不匹配: %s" % (index + 1, word))
        if not item.get("pinyin"):
            errors.append("第 %d 条缺少拼音: %s" % (index + 1, word))
        if not item.get("explanation") or not item.get("example"):
            errors.append("第 %d 条缺少释义或例句: %s" % (index + 1, word))
        if item.get("difficulty") not in (1, 2, 3):
            errors.append("第 %d 条难度非法: %s" % (index + 1, word))
    return len(items), errors


def validate_xiehouyu():
    errors = []
    items = load(XHY_FILE)
    fronts = [item.get("front", "") for item in items]
    if len(fronts) != len(set(fronts)):
        errors.append("歇后语 front 存在重复")
    for index, item in enumerate(items):
        options = item.get("options") or []
        if len(options) != 4 or len(set(options)) != 4:
            errors.append("第 %d 条 options 不是四个不同选项: %s" % (index + 1, item.get("front", "")))
        if item.get("answer") not in options:
            errors.append("第 %d 条答案不在选项中: %s" % (index + 1, item.get("front", "")))
        if not item.get("explanation"):
            errors.append("第 %d 条缺少解释: %s" % (index + 1, item.get("front", "")))
        if item.get("difficulty") not in (1, 2, 3):
            errors.append("第 %d 条难度非法: %s" % (index + 1, item.get("front", "")))
    return len(items), errors


def validate_picture_quiz():
    errors = []
    items = load(PICTURE_FILE)
    words = [item.get("word", "") for item in items]
    ids = [item.get("id", "") for item in items]
    if len(words) != len(set(words)):
        errors.append("看图猜成语 word 存在重复")
    if len(ids) != len(set(ids)):
        errors.append("看图猜成语 id 存在重复")
    for index, item in enumerate(items):
        word = item.get("word", "")
        if not HANZI.match(word):
            errors.append("第 %d 条不是四字汉字: %s" % (index + 1, word))
        if not item.get("emoji"):
            errors.append("第 %d 条缺少图片表情: %s" % (index + 1, word))
        if not item.get("hint"):
            errors.append("第 %d 条缺少提示: %s" % (index + 1, word))
        if not item.get("pinyin"):
            errors.append("第 %d 条缺少拼音: %s" % (index + 1, word))
        options = item.get("options") or []
        if len(options) != 4 or len(set(options)) != 4:
            errors.append("第 %d 条 options 不是四个不同选项: %s" % (index + 1, word))
        if word not in options:
            errors.append("第 %d 条答案不在选项中: %s" % (index + 1, word))
        if not item.get("explanation"):
            errors.append("第 %d 条缺少解释: %s" % (index + 1, word))
        if item.get("difficulty") not in (1, 2, 3):
            errors.append("第 %d 条难度非法: %s" % (index + 1, word))
    return len(items), errors


def main():
    total_errors = []
    idiom_count, idiom_errors = validate_idioms()
    xhy_count, xhy_errors = validate_xiehouyu()
    picture_count, picture_errors = validate_picture_quiz()
    print("成语条目:", idiom_count)
    print("歇后语条目:", xhy_count)
    print("看图猜成语条目:", picture_count)
    print("成语错误:", len(idiom_errors))
    for error in idiom_errors[:20]:
        print("  -", error)
    print("歇后语错误:", len(xhy_errors))
    for error in xhy_errors[:20]:
        print("  -", error)
    print("看图猜成语错误:", len(picture_errors))
    for error in picture_errors[:20]:
        print("  -", error)
    total_errors = idiom_errors + xhy_errors + picture_errors
    if total_errors:
        raise SystemExit(1)
    print("校验通过")


if __name__ == "__main__":
    main()
