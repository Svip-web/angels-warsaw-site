"""One-time private runtime setup, using the existing GitHub environment secrets.
Never print credentials or private keys. Unknown remote files are preserved.
"""
import base64
import ftplib
import io
import json
import os
import ssl
import subprocess
from pathlib import Path

with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=40) as ftp:
    ftp.connect(os.environ['FTP_HOST'], int(os.environ.get('FTP_PORT', '21')))
    ftp.login(os.environ['FTP_USERNAME'], os.environ['FTP_PASSWORD'])
    ftp.prot_p()
    ftp.cwd(os.environ['FTP_DIRECTORY'])
    names = ftp.nlst()
    if not {'index.html', 'menu.html', 'assets'}.issubset(set(names)):
        raise RuntimeError('Expected website files missing; refusing to provision another directory')
    if '.booking-private' not in names:
        ftp.mkd('.booking-private')
    ftp.storbinary('STOR .booking-private/.htaccess', io.BytesIO(b'Require all denied\n'))
    private = ftp.nlst('.booking-private')
    if not any(p.rsplit('/', 1)[-1] == 'key.php' for p in private):
        pem = subprocess.run(['openssl', 'genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:2048'], check=True, capture_output=True).stdout
        wrapped = b'<?php\nreturn base64_decode("' + base64.b64encode(pem) + b'");\n'
        ftp.storbinary('STOR .booking-private/key.php', io.BytesIO(wrapped))
        print('Created signing key in the private server directory.')
    else:
        print('Kept existing signing key unchanged.')
    token = os.environ.get('TELEGRAM_BOT_TOKEN', '')
    meta = os.environ.get('META_CAPI_ACCESS_TOKEN', '')
    if token and meta:
        config = json.dumps({'telegram_token': token, 'telegram_chat_id': '-1004470087258', 'meta_token': meta}, separators=(',', ':')).encode()
        wrapped = b'<?php\nreturn json_decode(base64_decode("' + base64.b64encode(config) + b'"), true);\n'
        ftp.storbinary('STOR .booking-private/config.php', io.BytesIO(wrapped))
        print('Stored supplied integration credentials in the protected server configuration.')
    if os.environ.get('BACKEND_ONLY') == 'true':
        if 'api' not in names:
            ftp.mkd('api')
        for path in sorted(Path('dist/api').glob('*.php')):
            with path.open('rb') as source:
                ftp.storbinary('STOR api/' + path.name, source)
        print('Uploaded only the PHP booking endpoints; frontend unchanged.')
