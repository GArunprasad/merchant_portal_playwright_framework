"""Builds Framework_Project_Document.html -> PDF (headless Chrome) and DOCX (LibreOffice)
from the Markdown files in docs/. Run: python3 docs/build_docs.py"""
import glob, os, re, subprocess, html, datetime
import markdown

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, 'docs')
OUT_HTML = os.path.join(DOCS, 'build', 'Framework_Project_Document.html')
OUT_PDF = os.path.join(ROOT, 'Framework_Project_Document.pdf')
OUT_DOCX = os.path.join(ROOT, 'Framework_Project_Document.docx')

files = sorted(glob.glob(os.path.join(DOCS, '[0-9][0-9]-*.md')))
md = markdown.Markdown(extensions=['tables', 'fenced_code', 'codehilite', 'toc', 'sane_lists'],
                       extension_configs={'codehilite': {'noclasses': True, 'pygments_style': 'friendly', 'guess_lang': False}})

sections, toc = [], []
for i, f in enumerate(files, 1):
    text = open(f, encoding='utf-8').read()
    title = re.search(r'^# (.+)$', text, re.M).group(1)
    anchor = f'sec{i}'
    toc.append(f'<li><a href="#{anchor}">{i}. {html.escape(title)}</a></li>')
    text = re.sub(r'^# (.+)$', lambda m: f'# {i}. {m.group(1)}', text, count=1, flags=re.M)
    body = md.reset().convert(text)
    sections.append(f'<section class="chapter" id="{anchor}">{body}</section>')

css = """
@page { size: A4; margin: 18mm 15mm 18mm 15mm; }
body { font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; font-size: 10.5pt; color: #1f2933; line-height: 1.45; }
h1 { color: #0b3d91; font-size: 20pt; border-bottom: 3px solid #0b3d91; padding-bottom: 4px; margin-top: 0; }
h2 { color: #0b3d91; font-size: 14pt; margin-top: 18px; border-bottom: 1px solid #d0d7e2; padding-bottom: 2px; }
h2, h3 { page-break-after: avoid; break-after: avoid; }
h3 { color: #243b53; font-size: 12pt; margin-top: 14px; }
section.chapter { page-break-before: always; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 9.3pt; page-break-inside: auto; }
th { background: #0b3d91; color: #fff; text-align: left; padding: 5px 6px; }
td { border: 1px solid #d0d7e2; padding: 4px 6px; vertical-align: top; }
tr:nth-child(even) td { background: #f5f8fc; }
code { font-family: 'DejaVu Sans Mono', Consolas, monospace; font-size: 8.8pt; background: #eef2f7; padding: 1px 3px; border-radius: 3px; }
pre { background: #f6f8fa; border: 1px solid #d0d7e2; border-left: 4px solid #0b3d91; padding: 8px 10px; font-size: 8.4pt; line-height: 1.35; white-space: pre-wrap; word-break: break-word; page-break-inside: avoid; }
.codehilite { background: #f6f8fa !important; }
.codehilite pre { margin: 0; }
pre code { background: none; padding: 0; }
blockquote { border-left: 4px solid #f0b429; background: #fffbea; margin: 8px 0; padding: 6px 10px; color: #513c06; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; }
.cover h1 { font-size: 28pt; border: none; }
.cover .sub { font-size: 14pt; color: #486581; margin-top: 4px; }
.cover .meta { margin-top: 40px; font-size: 11pt; color: #334e68; }
.cover .note { margin-top: 30px; font-size: 9.5pt; color: #627d98; max-width: 150mm; }
.toc { page-break-before: always; }
.toc li { margin: 6px 0; font-size: 12pt; }
.toc a { color: #0b3d91; text-decoration: none; }
"""

cover = f"""
<div class="cover">
  <h1>Merchant &amp; Staff Portal<br/>Playwright Automation Framework</h1>
  <div class="sub">Project documentation: architecture, test strategy, scenarios, API design, CI/CD and interview notes</div>
  <div class="meta">Prepared by: Arunprasad G, Senior SDET<br/>Stack: Playwright · TypeScript · POM · Fixtures · DynamoDB · GitHub Actions · Docker · BrowserStack<br/>Version 1.0 · {datetime.date.today().strftime('%d %b %Y')}</div>
  <div class="note">Reference rebuild of the project framework for study and interview preparation. Company names, URLs, table names and credentials are placeholders.</div>
</div>
<div class="toc"><h1>Contents</h1><ol style="list-style:none;padding-left:0">{''.join(toc)}</ol></div>
"""

doc = f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>Framework Project Document</title><style>{css}</style></head><body>{cover}{''.join(sections)}</body></html>"
os.makedirs(os.path.dirname(OUT_HTML), exist_ok=True)
open(OUT_HTML, 'w', encoding='utf-8').write(doc)

subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer',
                f'--print-to-pdf={OUT_PDF}', 'file://' + OUT_HTML], check=True, capture_output=True)

# DOCX: LibreOffice HTML import -> Word. Highlighted code spans are flattened for Word friendliness.
docx_html = OUT_HTML.replace('.html', '.docx-src.html')
simple = re.sub(r'<div class="codehilite"[^>]*>', '<div>', doc)
simple = re.sub(r'<span style="[^"]*">', '<span>', simple)
simple = simple.replace('section.chapter { page-break-before: always; }', 'section.chapter { page-break-before: always; } pre { font-family: Consolas, monospace; font-size: 8.5pt; }')
open(docx_html, 'w', encoding='utf-8').write(simple)
outdir = os.path.join(DOCS, 'build')
subprocess.run(['soffice', '--headless', '--convert-to', 'docx:MS Word 2007 XML', '--outdir', outdir, docx_html], check=True, capture_output=True)
os.replace(os.path.join(outdir, os.path.basename(docx_html).replace('.html', '.docx')), OUT_DOCX)
print('PDF :', OUT_PDF)
print('DOCX:', OUT_DOCX)
