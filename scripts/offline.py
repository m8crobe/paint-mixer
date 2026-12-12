"""Package a built Paint Mixer as an HTML file with embedded fonts and scripts."""

import argparse
import base64
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile


def standalone_html(dist: Path) -> str:
    html = (dist / 'index.html').read_text(encoding='utf-8')

    def script(match: re.Match) -> str:
        code = (dist / match[1]).read_text(encoding='utf-8')
        if '</script' in code.lower():
            raise ValueError('The bundle contains an inline script terminator')
        return '<script type="module">\n' + code + '\n</script>'

    def font(match: re.Match) -> str:
        path = dist / match[1]
        data = base64.b64encode(path.read_bytes()).decode('ascii')
        return f'url(data:font/{path.suffix[1:]};base64,{data})'

    def style(match: re.Match) -> str:
        css = (dist / match[1]).read_text(encoding='utf-8')
        return '<style>\n' + re.sub(r'url\(/(assets/[^)]+)\)', font, css) + '\n</style>'

    html, scripts = re.subn(r'<script type="module" crossorigin src="/(assets/[^"]+)"></script>', script, html)
    html, styles = re.subn(r'<link rel="stylesheet" crossorigin href="/(assets/[^"]+)">', style, html)
    if scripts != 1 or styles != 1 or '/assets/' in html:
        raise ValueError('Check the Vite bundle layout and external asset references')
    catalog = (dist / 'color-names-3fbb7b5.txt').read_text(encoding='utf-8')
    if '<' in catalog:
        raise ValueError('Unexpected markup in color data')
    return html.replace('</head>', f'<script id="color-names" type="text/plain">{catalog}</script></head>')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    dist = Path(__file__).resolve().parents[1] / 'dist'
    html = standalone_html(dist)
    notices = (dist / 'third-party-notices.txt').read_bytes()
    with ZipFile(args.output, 'x', compression=ZIP_DEFLATED, compresslevel=9) as archive:
        archive.writestr('Paint Mixer.html', html)
        archive.writestr('third-party-notices.txt', notices)
