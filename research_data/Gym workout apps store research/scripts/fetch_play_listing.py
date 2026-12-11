#!/usr/bin/env python3
"""Fetch public Google Play listing pages (play.google.com/store/apps/details?id=<pkg>)
and extract: title, "Contains ads" badge, in-app purchase price range, install band.
Usage: python3 fetch_play_listing.py <pkgs.tsv> <out.jsonl> <html_dir> [gl=US]
  pkgs.tsv lines: "<key>\t<package>"
"""
import json, os, re, subprocess, sys, time, html

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/126.0 Safari/537.36")

def main():
    pk, out_file, html_dir = sys.argv[1], sys.argv[2], sys.argv[3]
    gl = sys.argv[4] if len(sys.argv) > 4 else "US"
    os.makedirs(html_dir, exist_ok=True)
    with open(out_file, "a", encoding="utf-8") as out:
        for line in open(pk, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            key, pkg = line.split("\t")[:2]
            url = "https://play.google.com/store/apps/details?id=%s&hl=en_US&gl=%s" % (pkg, gl)
            dest = os.path.join(html_dir, "%s_%s.html" % (pkg, gl))
            r = subprocess.run(["curl", "-sS", "-L", "-m", "40", "-A", UA, "-o", dest,
                                "-w", "%{http_code}", url], capture_output=True, text=True)
            code = (r.stdout or "").strip()
            rec = {"key": key, "package": pkg, "gl": gl, "http": code, "url": url,
                   "fetched": time.strftime("%Y-%m-%d", time.gmtime())}
            if code == "200":
                s = open(dest, encoding="utf-8", errors="replace").read()
                t = re.search(r"<title[^>]*>([^<]*)</title>", s)
                rec["title"] = html.unescape(t.group(1)).replace(" - Apps on Google Play", "") if t else None
                # header badges (before the "About this app" section)
                head = s[: s.find("About this app")] if "About this app" in s else s[:400000]
                rec["contains_ads"] = bool(re.search(r">Contains ads<", head))
                rec["has_iap"] = bool(re.search(r">In-app purchases<", head))
                # first "per item" range in the page belongs to the app itself
                m = re.search(r'\["([^"\]]{1,40}? per item)"', s)
                rec["iap_range"] = m.group(1) if m else None
                m = re.search(r'\["([\d,]+\+)",(\d+),(\d+),"([^"]+)"\]', s)
                rec["installs"] = m.group(1) if m else None
                m = re.search(r'"(?:Offered by|offered by)"', s)
            out.write(json.dumps(rec, ensure_ascii=False) + "\n"); out.flush()
            print(key, pkg, code, rec.get("title"), "| ads:", rec.get("contains_ads"),
                  "| iap:", rec.get("iap_range"), "| installs:", rec.get("installs"), flush=True)
            time.sleep(1.5)

if __name__ == "__main__":
    main()
