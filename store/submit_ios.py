"""App Store release from this folder.
  python3 store/submit_ios.py listing <version>          create the version, set text and pictures
  python3 store/submit_ios.py submit <version> <build>   attach the uploaded build and send it to review"""
import hashlib
import json
import pathlib
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from asc import api, token

APP, HERE = '6817191231', pathlib.Path(__file__).resolve().parent
EDITABLE = ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED')
SETS = {'APP_IPHONE_67': 'iphone', 'APP_IPAD_PRO_3GEN_129': 'ipad'}
cmd, ver = sys.argv[1:3]


def ref(kind, id):
    return {'data': {'type': kind, 'id': id}}


def part(h):
    return re.search(r'\n## ' + re.escape(h) + r'[^\n]*\n\n(.*?)(?=\n## |\Z)', (HERE / 'LISTING.md').read_text(), re.S)[1].strip()


def version():
    return next((v for v in api('GET', f'/v1/apps/{APP}/appStoreVersions?limit=10')['data'] if v['attributes']['versionString'] == ver), None)


def upload(sid, f):
    data = f.read_bytes()
    d = api('POST', '/v1/appScreenshots', {'data': {'type': 'appScreenshots', 'attributes': {'fileName': f.name, 'fileSize': len(data)},
            'relationships': {'appScreenshotSet': ref('appScreenshotSets', sid)}}})['data']
    for o in d['attributes']['uploadOperations']:
        urllib.request.urlopen(urllib.request.Request(o['url'], method=o['method'], data=data[o['offset']:o['offset'] + o['length']],
                               headers={h['name']: h['value'] for h in o['requestHeaders']}), timeout=120)
    api('PATCH', f"/v1/appScreenshots/{d['id']}", {'data': {'type': 'appScreenshots', 'id': d['id'],
        'attributes': {'uploaded': True, 'sourceFileChecksum': hashlib.md5(data).hexdigest()}}})
    return d['id']


v = version()
if cmd == 'listing':
    v = v or api('POST', '/v1/appStoreVersions', {'data': {'type': 'appStoreVersions',
        'attributes': {'platform': 'IOS', 'versionString': ver, 'releaseType': 'AFTER_APPROVAL'}, 'relationships': {'app': ref('apps', APP)}}})['data']
    if v['attributes']['appStoreState'] not in EDITABLE:
        raise SystemExit(f"{ver} is {v['attributes']['appStoreState']}, nothing changed")
    news = json.loads((HERE / f'whats-new/{ver}.json').read_text())['en']
    token()
    for l in api('GET', f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations")['data']:
        api('PATCH', f"/v1/appStoreVersionLocalizations/{l['id']}", {'data': {'type': 'appStoreVersionLocalizations', 'id': l['id'], 'attributes': {
            'description': part('Full description'), 'promotionalText': part('Promotional text'), 'whatsNew': news}}})
        have = {s['attributes']['screenshotDisplayType']: s['id'] for s in api('GET', f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets")['data']}
        # The old 6.5-inch pictures would still show on some phones; drop them so every phone uses the new set.
        if 'APP_IPHONE_65' in have:
            api('DELETE', f"/v1/appScreenshotSets/{have['APP_IPHONE_65']}")
        for kind, folder in SETS.items():
            sid = have.get(kind) or api('POST', '/v1/appScreenshotSets', {'data': {'type': 'appScreenshotSets', 'attributes': {'screenshotDisplayType': kind},
                'relationships': {'appStoreVersionLocalization': ref('appStoreVersionLocalizations', l['id'])}}})['data']['id']
            for x in api('GET', f'/v1/appScreenshotSets/{sid}/appScreenshots')['data']:
                api('DELETE', f"/v1/appScreenshots/{x['id']}")
            with ThreadPoolExecutor(4) as ex:
                ids = list(ex.map(lambda f: upload(sid, f), sorted((HERE / folder).glob('*.png'))))
            api('PATCH', f'/v1/appScreenshotSets/{sid}/relationships/appScreenshots', {'data': [{'type': 'appScreenshots', 'id': i} for i in ids]})
            for _ in range(30):
                now = api('GET', f'/v1/appScreenshotSets/{sid}/appScreenshots')['data']
                st = [(x['attributes'].get('assetDeliveryState') or {}).get('state') for x in now]
                if all(s in ('COMPLETE', 'FAILED') for s in st):
                    break
                time.sleep(3)
            print(l['attributes']['locale'], kind, len(now), set(st))
else:
    b = api('GET', f'/v1/builds?filter[app]={APP}&filter[version]={sys.argv[3]}&filter[preReleaseVersion.version]={ver}')['data'][0]
    assert b['attributes']['processingState'] == 'VALID', b['attributes']['processingState']
    api('PATCH', f"/v1/appStoreVersions/{v['id']}/relationships/build", ref('builds', b['id']))
    s = api('POST', '/v1/reviewSubmissions', {'data': {'type': 'reviewSubmissions', 'attributes': {'platform': 'IOS'}, 'relationships': {'app': ref('apps', APP)}}})['data']
    api('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems', 'relationships': {
        'reviewSubmission': ref('reviewSubmissions', s['id']), 'appStoreVersion': ref('appStoreVersions', v['id'])}}})
    api('PATCH', f"/v1/reviewSubmissions/{s['id']}", {'data': {'type': 'reviewSubmissions', 'id': s['id'], 'attributes': {'submitted': True}}})
    print('submission', s['id'])
print(ver, version()['attributes']['appStoreState'])
