# -*- coding: utf-8 -*-
"""法规课件引用块逐字核验（对 ima-laws 语料归一化比对）。

用法：
    python scripts/verify_law_quotes.py <课件.ts> [<课件.ts> ...]

规则：
- 扫描文件中所有 `> ` 引用行；
- 跳过出处行（`> ——《…》`）与非条文说明行（`> 本讲义…` / `> 法规条文…` / `> （…）`）；
- 归一化 = 去除所有空白字符与 `*`、`` ` `` 标记后，做子串包含判定；
- 期望：未命中 = 0。任何未命中都要改到逐字，不许改写凑数。

语料：C:/Users/Jiuze/WorkBuddy/小程序--新字节航空/questions/_pending/ima-laws/*.md
"""
import glob
import io
import os
import re
import sys
import unicodedata

CORPUS_DIR = r"C:/Users/Jiuze/WorkBuddy/小程序--新字节航空/questions/_pending/ima-laws"

SKIP_PREFIXES = ("——", "本讲义", "法规条文", "本篇", "配套动手", "题面与判分", "原文摘录", "全篇为教研组自撰")


def norm(text):
    # NFKC：全角数字/标点（1990 规则用 １０/９６ 这类全角形式）折算为半角再比对
    text = unicodedata.normalize("NFKC", text)
    return re.sub(r"[\s*`]+", "", text)


def main():
    corpus_parts = []
    for path in sorted(glob.glob(os.path.join(CORPUS_DIR, "*.md"))):
        with io.open(path, encoding="utf-8") as fh:
            corpus_parts.append(fh.read())
    corpus = norm("\n".join(corpus_parts))

    total = 0
    missed = 0
    for arg in sys.argv[1:]:
        with io.open(arg, encoding="utf-8") as fh:
            md = fh.read()
        quotes = re.findall(r"^> (.+)$", md, re.M)
        law_quotes = [q for q in quotes if not q.startswith(SKIP_PREFIXES)]
        bad = [q for q in law_quotes if norm(q) not in corpus]
        total += len(law_quotes)
        missed += len(bad)
        print("%s: 引用 %d，命中 %d，未命中 %d"
              % (os.path.basename(arg), len(law_quotes), len(law_quotes) - len(bad), len(bad)))
        for q in bad[:8]:
            print("  ❌", q[:80])

    print("合计引用 %d，未命中 %d" % (total, missed))
    sys.exit(1 if missed else 0)


if __name__ == "__main__":
    main()
