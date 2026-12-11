#!/usr/bin/env python3
"""Spot-check helper for the pattern dictionaries of the strength-tracker review job (notes 14).

  python3 reviews_trackers_validate.py themes [k] [seed]  k random hits per theme, match marked >>like this<<
  python3 reviews_trackers_validate.py signals [k]      k random hits per signal
  python3 reviews_trackers_validate.py competitors [k]  k random directional hits per direction
  python3 reviews_trackers_validate.py features [k]     k random request sentences per feature

Output is for a human (or the analyst) to judge precision; nothing is written to disk.
"""
import random
import re
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_trackers_lib import (THEME_NAMES, SIGNAL_RX, FEATURE_RX, load_corpus, tag_themes, theme_match_span,  # noqa: E402
                                  find_competitors, request_sentences)


def ctx(text, a, b, w=70):
    s = text[max(0, a - w):a] + ">>" + text[a:b] + "<<" + text[b:b + w]
    return re.sub(r"\s+", " ", s)


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "themes"
    k = int(sys.argv[2]) if len(sys.argv) > 2 else 8
    random.seed(int(sys.argv[3]) if len(sys.argv) > 3 else 20261211)   # optional third argument: random seed
    rows = [r for r in load_corpus() if r["country"] == "us" and r["_core"] and r["_full"]]
    random.shuffle(rows)
    if mode == "themes":
        for t in THEME_NAMES:
            print(f"== {t}")
            n = 0
            for r in rows:
                if t in tag_themes(r["_full"]):
                    sp = theme_match_span(r["_full"], t)
                    if sp:
                        print(f"  {r['rating']}★ {ctx(r['_full'], *sp, w=55)}")
                        n += 1
                        if n >= k:
                            break
    elif mode == "signals":
        for s, rx in SIGNAL_RX.items():
            print(f"== {s}")
            n = 0
            for r in rows:
                m = rx.search(r["_full"])
                if m:
                    print(f"  {r['rating']}★ {ctx(r['_full'], m.start(), m.end(), w=45)}")
                    n += 1
                    if n >= k:
                        break
    elif mode == "competitors":
        seen = {"switched_from": 0, "prefers_reviewed": 0, "switched_to": 0, "prefers_competitor": 0, "mixed": 0, "unclear": 0}
        for r in rows:
            for comp, d, c in find_competitors(r["_full"], r["app"], r["rating"]):
                if d in seen and seen[d] < k:
                    seen[d] += 1
                    print(f"  [{d:18s}] reviewed={r['app']} | named={comp} | {r['rating']}★ | {c}")
            if all(v >= k for v in seen.values()):
                break
    elif mode == "features":
        for f, rx in FEATURE_RX.items():
            print(f"== {f}")
            n = 0
            for r in rows:
                for sent in request_sentences(r["_full"]):
                    m = rx.search(sent)
                    if m:
                        print(f"  {r['rating']}★ {ctx(sent, m.start(), m.end(), w=60)}")
                        n += 1
                        break
                if n >= k:
                    break


if __name__ == "__main__":
    main()
