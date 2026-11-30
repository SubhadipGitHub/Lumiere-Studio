#!/usr/bin/env bash
# Assembles the GitHub Pages site. Usage: bash scripts/build-site.sh [outDir=_site]
#
#   /                     the current main branch
#   /releases/            index of every tagged release (newest first)
#   /releases/vX.Y.Z/     a frozen, working copy of that release, so every stage stays usable
#
# Needs full tag history (CI checks out with fetch-depth: 0) and a built dist/ (npm run build).
# Releases from v0.4.0 on are Vite builds: each such tag is built in a temporary git worktree.
# Older tags were a single self-contained index.html and are copied as-is.
set -euo pipefail

OUT="${1:-_site}"
REPO_URL="https://github.com/SubhadipGitHub/Lumiere-Studio"
# Files of pre-build releases (v0.1–v0.3). Since v0.4.0 the site is exactly dist/.
LEGACY_FILES=(index.html favicon.svg og-image.png)

html_escape() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' -e 's/"/\&quot;/g'; }

if [ ! -f dist/index.html ]; then
  echo "dist/index.html not found: run npm run build first" >&2
  exit 1
fi
rm -rf "$OUT"
mkdir -p "$OUT/releases"
cp -R dist/. "$OUT/"
touch "$OUT/.nojekyll"

build_tag() { # $1 = tag, $2 = destination dir
  local wt
  wt=$(mktemp -d)
  git worktree add --quiet --detach "$wt" "$1"
  (cd "$wt" && npm ci --no-audit --no-fund --loglevel=error && npm run build --silent)
  cp -R "$wt/dist/." "$2/"
  git worktree remove --force "$wt"
}

items=""
latest=""
for tag in $(git tag --list 'v*' --sort=-v:refname); do
  [ -z "$latest" ] && latest="$tag"
  dir="$OUT/releases/$tag"
  mkdir -p "$dir"
  if git cat-file -e "$tag:package.json" 2>/dev/null; then
    build_tag "$tag" "$dir"
  else
    for f in "${LEGACY_FILES[@]}"; do
      git show "$tag:$f" > "$dir/$f" 2>/dev/null || rm -f "$dir/$f" # file absent in older releases
    done
  fi

  # Banner so an archived copy is never mistaken for the latest version.
  # (sed replacement: '|' delimiter; the banner must not contain '|' or '&'.)
  banner="<a id=\"lumiere-archive-banner\" href=\"../../\" style=\"position:fixed;left:12px;bottom:12px;z-index:70;padding:8px 14px;border-radius:999px;background:#1C1917;color:#F6D365;font:600 12px/1.2 system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.25);border:1px solid rgba(212,175,55,.5)\">Archived $tag · Open the latest version →</a>"
  sed -i "s|</body>|$banner</body>|" "$dir/index.html"

  date=$(git log -1 --format=%cs "$tag")
  title=$(git tag -l --format='%(contents:subject)' "$tag" | html_escape)
  items+="<li><a class=\"v\" href=\"$tag/\">$tag</a><span class=\"t\">$title</span><span class=\"d\">$date</span><a class=\"n\" href=\"$REPO_URL/releases/tag/$tag\">Notes</a></li>"
done

cat > "$OUT/releases/index.html" <<EOF
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>All versions · Lumière Studio</title>
  <meta name="description" content="Every released version of Lumière Studio, each still usable." />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <style>
    :root { --bg:#FAF7F2; --card:#fff; --ink:#1C1917; --muted:#6E655F; --gold:#B48A5A; --line:#E7DFD2; }
    @media (prefers-color-scheme: dark) { :root { --bg:#1C1917; --card:#24201D; --ink:#FAF7F2; --muted:#B8AEA4; --gold:#D4AF37; --line:#3A332E; } }
    * { box-sizing: border-box; }
    body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif; }
    main { max-width:720px; margin:0 auto; padding:48px 16px 64px; }
    h1 { font:700 34px/1.1 Georgia,"Times New Roman",serif; margin:0; }
    .sub { color:var(--muted); margin:8px 0 28px; }
    ul { list-style:none; padding:0; margin:0; background:var(--card); border:1px solid var(--line); border-radius:18px; overflow:hidden; }
    li { display:grid; grid-template-columns:150px 1fr auto auto; gap:12px; align-items:center; padding:14px 18px; border-top:1px solid var(--line); }
    li:first-child { border-top:0; }
    .v { font:600 14px ui-monospace,Consolas,monospace; color:var(--gold); text-decoration:none; }
    .t { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .d { color:var(--muted); font-size:13px; }
    .n { color:var(--muted); font-size:13px; }
    li:first-child .v::after { content:"latest"; margin-left:8px; font:600 10px system-ui; letter-spacing:.08em; text-transform:uppercase; color:var(--bg); background:var(--gold); padding:2px 6px; border-radius:999px; vertical-align:middle; }
    .back { display:inline-block; margin-bottom:20px; color:var(--gold); text-decoration:none; font-weight:600; }
    @media (max-width:560px) { li { grid-template-columns:1fr auto; } .t { grid-column:1 / -1; grid-row:2; white-space:normal; } .n { display:none; } }
  </style>
</head>
<body>
  <main>
    <a class="back" href="../">← Open the latest studio</a>
    <h1>All versions</h1>
    <p class="sub">Every release of Lumière Studio stays usable here. Preferences are shared between versions on this site.</p>
    <ul>$items</ul>
  </main>
</body>
</html>
EOF

echo "Built $OUT (latest tag: ${latest:-none})"
