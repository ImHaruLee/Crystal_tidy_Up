# 플레이 링크용 묶음: js를 파일 하나로 합치고, 내용이 바뀌면 이름도 바뀌게 해서 dist/에 둔다.
import hashlib, os, re, shutil
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('dist', exist_ok=True)
for f in os.listdir('dist'):
    if re.match(r'(app|style)-\w+\.(js|css)$', f): os.remove('dist/' + f)
html = open('index.html').read()
tags = re.findall(r'<script src="(js/[^"]+)"></script>\n?', html)
js = '\n;\n'.join(open(t).read() for t in tags)
css = open('style.css').read()
name = lambda k, s, e: f'{k}-{hashlib.sha1(s.encode()).hexdigest()[:8]}.{e}'
a, c = name('app', js, 'js'), name('style', css, 'css')
open('dist/' + a, 'w').write(js); open('dist/' + c, 'w').write(css)
html = re.sub(r'<script src="js/[^"]+"></script>\n?', '', html).replace('href="style.css"', f'href="{c}"')
html = html.replace('<script src="vendor/three.min.js"></script>', f'<script src="vendor/three.min.js"></script>\n<script src="{a}"></script>')
open('dist/index.html', 'w').write(html)
os.makedirs('dist/vendor', exist_ok=True); shutil.copy('vendor/three.min.js', 'dist/vendor/')
print(a, c)
