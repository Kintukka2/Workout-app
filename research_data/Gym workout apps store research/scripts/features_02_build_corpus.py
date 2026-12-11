#!/usr/bin/env python3
"""Build the per-app text corpus used for the feature matrix (note 24).

Inputs (all local, no network):
  * App Store dossiers written by features_01_parse_appstore_listings.py
    (description + up to 25 versions of release notes per app)
  * DATA/android/gp_apps_master.json (description, summary, recent_changes)
  * cached vendor pages (HTML saved earlier by this or other research jobs) listed in
    a manifest TSV: app_key <TAB> source_id <TAB> url <TAB> local_path
Output: <out>/corpus.jsonl with one record per (app, source):
  {"app", "source_id", "kind", "url", "text"}

Usage:
  python3 features_02_build_corpus.py <ios_dossier_dir> <gp_master.json> <manifest.tsv> <out_dir>
"""
import html
import json
import os
import re
import sys

GP_IDS = {
    "strong": "io.strongapp.strong", "hevy": "com.hevy", "jefit": "je.fit",
    "liftoff": "com.gymbros.app", "lyfta": "com.lyfta", "repcount": "sp.repcount",
    "setgraph": "app.setgraph", "boostcamp": "com.bpmhealth.boostcamp",
    "stronglifts": "com.stronglifts.app", "fitnotes": "com.github.jamesgay.fitnotes",
    "symmetry": "club.symmetry.application",
    "alphaprogression": "com.alphaprogression.alphaprogression",
    "strengthlog": "com.styrkelabbet.Styrkelabbet", "macrofactorworkouts": "com.sbs.train",
    "liftosaur": "com.liftosaur.www.twa", "gymwp": "com.lealApps.pedro.gymWorkoutPlan",
    "fitbod": "com.fitbod.fitbod", "fitnessai": "com.fitnessai.android",
    "zing": "coach.zing.fitness", "gymstreak": "com.gymstreak.GymStreakAI",
    "gravl": "com.liteup.getgains", "planfit": "com.mih.planfit",
    "drmuscle": "com.drmaxmuscle.dr_max_muscle", "juggernautai": "com.jtsstrength.juggernautai",
    "freeletics": "com.freeletics.lite", "caliber": "com.caliberfitness.app",
    "peloton": "com.onepeloton.callisto",
}
IOS_KEY_ALIAS = {"fitnotes_ios_uralsky": "fitnotes_ios_uralsky"}


def html_to_text(s):
    """Visible text plus string literals from embedded JSON (for script-rendered sites)."""
    json_bits = []
    for m in re.finditer(r"<script[^>]*(?:application/json|__NEXT_DATA__|ld\+json)[^>]*>(.*?)</script>",
                         s, re.S | re.I):
        for lit in re.findall(r'"((?:[^"\\]|\\.){25,})"', m.group(1)):
            if re.search(r"[a-zA-Z]{3,} [a-zA-Z]{2,} [a-zA-Z]{2,}", lit) and "http" not in lit[:8]:
                try:
                    lit = json.loads('"%s"' % lit)
                except Exception:
                    pass
                json_bits.append(lit)
    s2 = re.sub(r"<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", s, flags=re.S | re.I)
    s2 = re.sub(r"<br\s*/?>|</p>|</div>|</li>|</h\d>|</tr>|</section>", "\n", s2, flags=re.I)
    s2 = re.sub(r"<[^>]+>", " ", s2)
    s2 = html.unescape(s2)
    s2 = re.sub(r"[ \t\r\f\v]+", " ", s2)
    s2 = re.sub(r"\n\s*\n+", "\n", s2)
    out = s2.strip()
    if json_bits:
        seen = set()
        uniq = []
        for b in json_bits:
            b = re.sub(r"<[^>]+>", " ", html.unescape(b))
            b = re.sub(r"\s+", " ", b).strip()
            if b and b not in seen and b not in out:
                seen.add(b)
                uniq.append(b)
        out += "\n[embedded-json]\n" + "\n".join(uniq)
    return out


def main():
    ios_dir, gp_master, manifest, out_dir = sys.argv[1:5]
    os.makedirs(out_dir, exist_ok=True)
    recs = []
    for fn in sorted(os.listdir(ios_dir)):
        if not fn.endswith(".json"):
            continue
        d = json.load(open(os.path.join(ios_dir, fn), encoding="utf-8"))
        key = d["key"]
        recs.append({"app": key, "source_id": "ios_desc", "kind": "App Store description",
                     "url": d["source_url"], "text": "%s — %s\n%s" % (
                         d.get("title"), d.get("subtitle"), d.get("description") or "")})
        notes = []
        seen = set()
        for v in d.get("version_history") or []:
            n = (v.get("notes") or "").strip()
            if n[:160] in seen:
                continue
            seen.add(n[:160])
            notes.append("[v%s, %s] %s" % (v.get("version"), v.get("date"), n))
        recs.append({"app": key, "source_id": "ios_notes", "kind": "App Store version history",
                     "url": d["source_url"], "text": "\n".join(notes)})
    gp = {a["app_id"]: a for a in json.load(open(gp_master, encoding="utf-8"))}
    for key, pid in GP_IDS.items():
        a = gp.get(pid)
        if not a:
            continue
        url = "https://play.google.com/store/apps/details?id=%s&hl=en_US&gl=US" % pid
        recs.append({"app": key, "source_id": "gp_desc", "kind": "Google Play description",
                     "url": url, "text": "%s — %s\n%s" % (a.get("title"), a.get("summary"),
                                                           a.get("description") or "")})
        if a.get("recent_changes"):
            recs.append({"app": key, "source_id": "gp_notes", "kind": "Google Play what's new",
                         "url": url, "text": "[updated %s] %s" % (a.get("updated_date"),
                                                                    a.get("recent_changes"))})
    if os.path.exists(manifest):
        for line in open(manifest, encoding="utf-8"):
            line = line.rstrip("\n")
            if not line or line.startswith("#"):
                continue
            app, sid, url, path = line.split("\t")[:4]
            if not os.path.exists(path):
                print("missing", path)
                continue
            raw = open(path, encoding="utf-8", errors="replace").read()
            txt = html_to_text(raw) if re.search(r"<html|<body|<div", raw[:5000], re.I) else raw
            recs.append({"app": app, "source_id": sid, "kind": "vendor page", "url": url,
                         "text": txt})
    with open(os.path.join(out_dir, "corpus.jsonl"), "w", encoding="utf-8") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    by = {}
    for r in recs:
        by.setdefault(r["app"], []).append("%s:%d" % (r["source_id"], len(r["text"])))
    for k in sorted(by):
        print(k, " ".join(by[k]))


if __name__ == "__main__":
    main()
