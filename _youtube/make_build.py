#!/usr/bin/env python3
"""Make a YouTube Playables build of a game folder.

    python3 _youtube/make_build.py <source dir> <output dir> [--entry index.html] [--exclude name ...]

Copies the game, adds the YouTube Playables SDK and playables-boot.js as the first scripts in
<head>, removes other portals' SDK tags and Google Fonts links, and marks the game's own
<script> tags type="text/yt-defer" so they run only after the save has been loaded.
"""
import argparse, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SKIP = {'.git', '.claude', '.impeccable', 'node_modules', 'youtube-playables', 'marketing', 'store-assets',
        'store', 'videos', 'tools', 'server', '__MACOSX'}
SKIP_EXT = ('.zip', '.md', '.txt', '.psd', '.blend', '.mp4', '.mov')
GP_TAGS = ('<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>\n'
           '<script src="gp-boot.js"></script>\n')
PG_TAGS = ('<script src="playgama-bridge.js"></script>\n'
           '<script src="pg-boot.js"></script>\n')
HEAD_TAGS = ('<script src="https://www.youtube.com/game_api/v1"></script>\n'
             '<script src="playables-boot.js"></script>\n')


def copy_tree(src, dst, excludes):
    for root, dirs, files in os.walk(src):
        rel = os.path.relpath(root, src)
        dirs[:] = [d for d in dirs if d not in SKIP and d not in excludes
                   and os.path.normpath(os.path.join(rel, d)) not in excludes]
        for f in files:
            relf = os.path.normpath(os.path.join(rel, f))
            if f.endswith(SKIP_EXT) or f in excludes or relf in excludes:
                continue
            os.makedirs(os.path.join(dst, rel), exist_ok=True)
            shutil.copy2(os.path.join(root, f), os.path.join(dst, relf))


def external(url):
    return bool(re.match(r'(?i)(https?:)?//', url)) and 'youtube.com' not in url and 'gamepix.com' not in url


def transform(html, hide='', head_tags=None):
    # drop other portals' SDKs and any other remote script
    def drop_remote(m):
        src = re.search(r'''src\s*=\s*["']([^"']+)''', m.group(1))
        if src and external(src.group(1)):
            return ''
        if src and re.search(r'(?i)playgama-bridge|crazygames-sdk|poki-sdk|gamedistribution|gamemonetize', src.group(1)):
            return ''
        return m.group(0)
    html = re.sub(r'(?is)<script\b([^>]*)>\s*</script>\s*', drop_remote, html)
    # drop Google Fonts / other remote stylesheets and preconnects
    html = re.sub(r'''(?is)<link\b[^>]*href\s*=\s*["'](?:https?:)?//[^"']+["'][^>]*>\s*''', '', html)

    # defer the game's own scripts until the save is loaded
    def defer(m):
        attrs = m.group(1)
        t = re.search(r'''\btype\s*=\s*["']([^"']*)["']''', attrs)
        typ = (t.group(1).strip().lower() if t else '')
        if typ not in ('', 'text/javascript', 'application/javascript', 'module'):
            return m.group(0)          # importmap, json, shaders ... stay as they are
        attrs = re.sub(r'''\s*\btype\s*=\s*["'][^"']*["']''', '', attrs)
        data = ' data-type="module"' if typ == 'module' else ''
        return '<script type="text/yt-defer"%s%s>' % (data, attrs)
    # walk script elements one by one so "<script" text inside inline code is never touched
    out, pos = [], 0
    while True:
        m = re.compile(r'(?i)<script\b([^>]*)>').search(html, pos)
        if not m:
            out.append(html[pos:]); break
        end = html.lower().find('</script>', m.end())
        end = len(html) if end < 0 else end + len('</script>')
        out.append(html[pos:m.start()]); out.append(defer(m)); out.append(html[m.end():end])
        pos = end
    html = ''.join(out)

    # SDK + boot first in <head>
    m = re.search(r'(?i)<head[^>]*>', html)
    if not m:
        sys.exit('no <head> in entry html')
    i = m.end()
    m2 = re.search(r'(?i)<meta\s+charset[^>]*>', html[i:])
    if m2 and m2.start() < 200:
        i += m2.end()
    extra = ''
    if hide:   # online-play buttons: Playables allows no outside connections
        extra = '<style>%s{display:none!important}</style>\n' % hide
    return html[:i] + '\n' + (head_tags or HEAD_TAGS) + extra + html[i:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('out')
    ap.add_argument('--entry', default='index.html')
    ap.add_argument('--exclude', nargs='*', default=[])
    ap.add_argument('--gamepix', action='store_true', help='GamePix build instead of YouTube')
    ap.add_argument('--playgama', action='store_true', help='Playgama Bridge build instead of YouTube')
    ap.add_argument('--hide', default='', help='CSS selector of online-only buttons to hide')
    a = ap.parse_args()
    if os.path.exists(a.out):
        shutil.rmtree(a.out)
    copy_tree(a.src, a.out, set(os.path.normpath(e) for e in a.exclude))
    entry = os.path.join(a.out, a.entry)
    with open(entry, encoding='utf-8') as fh:
        html = fh.read()
    html = transform(html, a.hide, PG_TAGS if a.playgama else GP_TAGS if a.gamepix else None)
    with open(os.path.join(a.out, 'index.html'), 'w', encoding='utf-8') as fh:
        fh.write(html)
    if a.entry != 'index.html':
        os.remove(entry)
    if a.gamepix:
        shutil.copy2(os.path.join(HERE, '..', '_gamepix', 'gp-boot.js'), os.path.join(a.out, 'gp-boot.js'))
    elif a.playgama:
        pg = os.path.join(HERE, '..', '_playgama')
        for f in ('pg-boot.js', 'playgama-bridge.js', 'playgama-bridge.LICENSE.txt', 'playgama-bridge-config.json'):
            shutil.copy2(os.path.join(pg, f), os.path.join(a.out, f))
    else:
        shutil.copy2(os.path.join(HERE, 'playables-boot.js'), os.path.join(a.out, 'playables-boot.js'))
    size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(a.out) for f in fs)
    print('%-55s %6.1f MB' % (a.out, size / 1048576))


if __name__ == '__main__':
    main()
