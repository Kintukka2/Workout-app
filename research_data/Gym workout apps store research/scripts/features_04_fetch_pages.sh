#!/bin/bash
# Polite cached fetch of public vendor pages for the feature matrix (note 24).
# Used only for sites where WebFetch was refused (README section 2): plain curl,
# default user agent, no disguises, one attempt per URL, 2.5 s pause between requests,
# stop on 403/429. Raw responses are cached outside the repo and never refetched.
#
# Usage: features_04_fetch_pages.sh <urls.tsv> <cache_dir> <manifest_out.tsv>
#   urls.tsv: app_key <TAB> source_id <TAB> url
set -u
urls="$1"; cache="$2"; manifest="$3"
while IFS=$'\t' read -r app sid url; do
  [ -z "${app:-}" ] && continue
  case "$app" in \#*) continue;; esac
  mkdir -p "$cache/$app"
  dest="$cache/$app/$sid.html"
  if [ -s "$dest" ]; then
    echo "cached	$app	$sid"
  else
    code=$(curl -sS -L -m 40 -o "$dest" -w "%{http_code}" "$url" 2>"$dest.err")
    size=$(stat -c %s "$dest" 2>/dev/null || echo 0)
    echo "$code	$app	$sid	$size"
    if [ "$code" = "403" ] || [ "$code" = "429" ]; then
      echo "blocked ($code) - stopping for this host" >&2
      rm -f "$dest"
      break
    fi
    if [ "$code" != "200" ]; then rm -f "$dest"; fi
    sleep 2.5
  fi
  if [ -s "$dest" ] && ! grep -q "	$sid	$url	" "$manifest" 2>/dev/null; then
    printf "%s\t%s\t%s\t%s\n" "$app" "$sid" "$url" "$dest" >> "$manifest"
  fi
done < "$urls"
