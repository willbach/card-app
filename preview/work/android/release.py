#!/usr/bin/env python3
"""Build a signed Pixel update in isolation and optionally publish to Pages."""
import argparse
import fcntl
import hashlib
import io
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile

ANDROID = Path(__file__).resolve().parent
ROOT = ANDROID.parents[1]
OUT = ROOT / 'outputs'
WRANGLER = ROOT / 'card-app/api/node_modules/.bin/wrangler'
PROJECT = 'foldkeep-download'
BASE = 'https://' + PROJECT + '.pages.dev/'
SIGNER = '8014543758d8ae01783f9791b15e02696a1d2607c946a1feb59488a30c32f1d5'
PACKAGE = 'app.foldandkeep.pixelpreview'
MANIFEST = ANDROID / 'AndroidManifest.xml'
HTML = 'Fold-and-Keep.html'
APK = 'Fold-and-Keep.apk'
PUBLIC = {'_headers', '404.html', 'index.html', 'app.apk', 'app.zip'}
APK_FILES = {'AndroidManifest.xml', 'resources.arsc', 'classes.dex', 'assets/index.html',
             'res/drawable-nodpi-v4/icon.png', 'META-INF/PREVIEW.SF',
             'META-INF/PREVIEW.RSA', 'META-INF/MANIFEST.MF'}


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def command(*args, **kwargs):
    return subprocess.check_output(args, text=True, **kwargs).strip()


def checksum(data):
    return hashlib.sha256(data).hexdigest()


def validate(file, html):
    cert = command('apksigner', 'verify', '--print-certs', file)
    require(re.findall(r'certificate SHA-256 digest: (\w+)', cert) == [SIGNER],
            'Unexpected APK signer. Never replace the preview key.')
    permissions = command('aapt2', 'dump', 'permissions', file)
    require(permissions.splitlines() == ['package: ' + PACKAGE,
            "uses-permission: name='android.permission.INTERNET'"],
            'Package or permissions changed. Review before publishing.')
    info = command('aapt2', 'dump', 'badging', file)
    version = re.search(r"versionCode='(\d+)' versionName='(\d+\.\d+)'", info)
    require(version, 'Missing APK version')
    with zipfile.ZipFile(file) as z:
        require(set(z.namelist()) == APK_FILES and len(z.namelist()) == len(APK_FILES),
                'Unexpected APK contents. Review before publishing.')
        require(z.read('assets/index.html') == html, 'APK HTML differs from fresh assembly')
        for name in ['classes.dex', 'assets/index.html']:
            require(not re.search(rb'-----BEGIN [^-]*PRIVATE KEY|CLERK_SECRET_KEY|DEVICE_FINGERPRINT|'
                                  rb'CLOUDFLARE_API_TOKEN|Bearer [A-Za-z0-9._-]{16,}|sk_live_[A-Za-z0-9]+',
                                  z.read(name)), 'Potential credential in ' + name)
    return int(version[1]), version[2]


def build(tmp, fresh):
    stage = tmp / 'work/android'
    out = tmp / 'outputs'
    stage.mkdir(parents=True)
    out.mkdir()
    demo = ROOT / 'work/demo'
    require({p.name for p in demo.glob('*.txt')} ==
            {'Caveat-OFL.txt', 'Cormorant-OFL.txt', 'Sans-OFL.txt'}, 'Review newly embedded files')
    (tmp / 'work/demo').symlink_to(demo)
    subprocess.run([sys.executable, ROOT / 'work/embed.py'], cwd=tmp, check=True)
    html = (out / HTML).read_bytes()
    require(b'<script src=' not in html, 'Unbundled scripts in assembled page')
    require(html.count(b'id="fold-opencv"') == 1, 'Expected one offline OpenCV module')
    if fresh:
        subprocess.run(['node', ROOT / 'work/qa/offlineCV.cjs', out / HTML], check=True)
    manifest = MANIFEST.read_text()
    old = re.search(r'android:versionName="(\d+)\.(\d+)"', manifest)
    code = int(re.search(r'android:versionCode="(\d+)"', manifest)[1])
    version = old[1]+'.'+old[2]
    if fresh:
        version = old[1]+'.'+str(int(old[2])+1).zfill(len(old[2]))
        manifest = manifest.replace(old[0], 'android:versionName="'+version+'"')
        manifest = manifest.replace('android:versionCode="'+str(code)+'"',
                                    'android:versionCode="'+str(code+1)+'"')
        code += 1
        require(not (OUT / ('Fold-and-Keep-v'+version+'.apk')).exists(),
                'That version is archived already. Check the manifest or retry.')
        (stage / MANIFEST.name).write_text(manifest)
        for folder in ['assets', 'classes', 'dex']:
            (stage / folder).mkdir()
        for source in ['android-16', 'android-36', 'src', 'res', 'preview.p12', 'pass.txt',
                       Path(os.environ['JAVA_HOME']).parents[1].name]:
            require((ANDROID / source).exists(), 'Missing required build input: '+source)
            (stage / source).symlink_to(ANDROID / source)
        shutil.copyfile(ANDROID / 'build.sh', stage / 'build.sh')
        subprocess.run(['sh', stage / 'build.sh'], cwd=stage, check=True)
        file = out / APK
    else:
        file = OUT / ('Fold-and-Keep-v'+version+'.apk')
        require(file.read_bytes() == (OUT/APK).read_bytes() and html == (OUT/HTML).read_bytes(),
                'Current artifacts differ. Build a fresh release.')
    require(validate(file, html) == (code, version), 'APK version differs from manifest')
    return file, code, version


def make_site(site, file, version):
    site.mkdir()
    raw = file.read_bytes()
    digest = checksum(raw)
    (site / 'app.apk').write_bytes(raw)
    with zipfile.ZipFile(site / 'app.zip', 'w', compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr('Fold-and-Keep-v'+version+'.apk', raw)
    for name in ['index.html', '404.html', '_headers']:
        text = (ANDROID / 'pages' / name).read_text()
        text = text.replace('{{VERSION}}', version).replace('{{SHA}}', digest)
        text = text.replace('{{SIZE}}', format(len(raw)/1_000_000, '.1f'))
        require('{{' not in text, 'Unresolved placeholder in '+name)
        (site / name).write_text(text)
    require({p.name for p in site.iterdir() if p.is_file() and not p.is_symlink()} == PUBLIC
            and len(list(site.iterdir())) == len(PUBLIC), 'Unsafe public directory')
    verify_files(version, raw, (site/'index.html').read_text(), (site/'app.zip').read_bytes())
    print('v'+version, 'APK SHA-256', digest, flush=True)


def verify_files(version, raw, page, archive):
    require(checksum(raw) in page and 'v'+version+' ' in page, 'Landing page version or hash differs')
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        name = 'Fold-and-Keep-v'+version+'.apk'
        require(z.namelist() == [name] and z.read(name) == raw, 'ZIP contents differ')


def fetch(tmp, path, version=None):
    target = tmp / 'download'
    headers = tmp / 'headers'
    status = command('curl', '--silent', '--show-error', '--max-time', '45', '--proto', '=https',
                     '-H', 'Cache-Control: no-cache', '-D', headers, '-o', target,
                     '--write-out', '%{http_code}', BASE+path)
    require(status == '200', f'HTTP {status} for {BASE+path}')
    if version:
        suffix = path.split('?')[0].split('.')[-1]
        mime = 'application/zip' if suffix == 'zip' else 'application/vnd.android.package-archive'
        expected = f'attachment; filename="fold-and-keep-v{version}.{suffix}"'
        fields = headers.read_text().lower()
        require('content-type: '+mime in fields and 'content-disposition: '+expected in fields,
                'Wrong MIME type or download name for '+path)
        require('no-store' in fields or 'must-revalidate' in fields, 'Cache policy missing')
    return target.read_bytes()


def verify_online(tmp, version, raw):
    page = fetch(tmp, '').decode()
    for query in ['', '?v='+version]:
        require(fetch(tmp, 'app.apk'+query, version) == raw, 'Published APK differs')
        verify_files(version, raw, page, fetch(tmp, 'app.zip'+query, version))
    print('Verified', BASE, BASE+'app.apk', BASE+'app.zip')


def atomic_copy(src, dest):
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as t:
        t.write(src.read_bytes())
    os.replace(t.name, dest)


def release(mode, tmp):
    fresh = mode in ('dry-run', 'publish')
    file, code, version = build(tmp, fresh)
    raw = file.read_bytes()
    site = tmp / 'site'
    make_site(site, file, version)
    if mode == 'dry-run':
        print('Local dry run passed. No files published or installed.')
        return
    if mode == 'verify':
        verify_online(tmp, version, raw)
        return
    require(WRANGLER.is_file(), 'Install the existing card-app/api dependencies first.')
    # Refuse to overwrite a newer public release or silently reuse its version code.
    published = fetch(tmp, 'app.apk')
    cert = command('apksigner', 'verify', '--print-certs', tmp/'download')
    require(re.findall(r'certificate SHA-256 digest: (\w+)', cert) == [SIGNER],
            'The public APK has a different signer')
    remote = command('aapt2', 'dump', 'badging', tmp/'download')
    remote_code = int(re.search(r"versionCode='(\d+)'", remote)[1])
    require(remote_code < code or (not fresh and published == raw), 'Public version is newer or conflicting')
    if fresh:
        # Keep the exact signed bytes so a failed network operation can resume.
        atomic_copy(file, OUT / ('Fold-and-Keep-v'+version+'.apk'))
        atomic_copy(file, OUT / APK)
        atomic_copy(file.parent / HTML, OUT / HTML)
        atomic_copy(tmp / 'work/android' / MANIFEST.name, MANIFEST)
    subprocess.run([WRANGLER, 'pages', 'deploy', site, '--project-name='+PROJECT, '--branch=main',
                    '--skip-caching'], cwd=tmp, check=True, env={**os.environ,'WRANGLER_SEND_METRICS':'false'})
    for attempt in range(7):
        try:
            verify_online(tmp, version, raw)
            return
        except (RuntimeError, subprocess.CalledProcessError, zipfile.BadZipFile) as error:
            if attempt == 6:
                raise
            print('Waiting for Pages propagation:', error, flush=True)
            time.sleep(5)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    choices = parser.add_mutually_exclusive_group(required=True)
    for opt in ('dry-run', 'verify', 'publish', 'retry'):
        choices.add_argument('--'+opt, action='store_const', dest='mode', const=opt)
    mode = parser.parse_args().mode
    try:
        jdk, = ANDROID.glob('jdk-*/Contents/Home')
        os.environ['JAVA_HOME'] = str(jdk)
        os.environ['PATH'] = os.pathsep.join([str(jdk/'bin'), str(ANDROID/'android-16'), os.environ['PATH']])
        with Path(__file__).open() as lock, tempfile.TemporaryDirectory(prefix='pixel-preview-') as tmp:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            release(mode, Path(tmp))
    except (RuntimeError, OSError, subprocess.CalledProcessError, zipfile.BadZipFile) as error:
        sys.exit('Release incomplete: '+str(error))
