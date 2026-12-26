#!/usr/bin/env python3
"""Import a pinned, attributed community snapshot. No Game8 scraping required."""
import json
import urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
REPO = 'MetalKid/DQM3_Database'

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'PersonalMonsterAtlas/0.1'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

def main():
    commit = json.loads(fetch(f'https://api.github.com/repos/{REPO}/commits/main'))['sha']
    base = f'https://raw.githubusercontent.com/{REPO}/{commit}/'
    cache = ROOT / 'data' / 'raw'
    cache.mkdir(parents=True, exist_ok=True)
    def load(path):
        data = fetch(base + 'data/json/' + path + '.json')
        (cache / (path.replace('/', '-') + '.json')).write_bytes(data)
        return json.loads(data)
    raw = load('raw/Monster')
    by_id = {m['MonsterId']: m for m in raw}
    families = {x['FamilyId']: x['Name'] for x in load('raw/Family')}
    ranks = {x['RankId']: x['Name'] for x in load('raw/Rank')}
    talents = {x['TalentId']: x['Name'] for x in load('raw/Talent')}
    mt = load('raw/MonsterTalent')
    eggs = {x['EggTypeId']: x['Name'] for x in load('raw/EggType')}
    me = load('raw/MonsterEggType')
    events = load('reference/EventMonsters')
    locations = load('computed/MonsterLocations')
    # Keep season/weather tuples; aggregated season and weather arrays lose correlations.
    raw_locations = load('raw/MonsterLocation')
    seasons = {x['SeasonId']: x['Name'] for x in load('raw/Season')}
    weather = {x['WeatherId']: x['Name'] for x in load('raw/Weather')}
    places = {x['LocationId']: x for x in load('raw/Location')}
    synth = load('raw/MonsterSynthesis')
    tree = json.loads(fetch(f'https://api.github.com/repos/{REPO}/git/trees/{commit}?recursive=1'))
    paths = {x['path'] for x in tree['tree']}
    assets = set()
    def asset(path):
        if path not in paths:
            return None
        assets.add(path)
        return '/assets/' + path
    def parent(pid):
        m = by_id[pid]
        if m['Number'] is not None:
            return {'kind': 'monster', 'value': m['Identifier']}
        return {'kind': 'family', 'value': families[m['FamilyId']], 'rank': None if ranks[m['RankId']] == 'Any' else ranks[m['RankId']]}
    monsters = []
    for m in sorted((x for x in raw if x['Number'] is not None), key=lambda x: x['Number']):
        mid = m['MonsterId']
        recipes = []
        for r in synth:
            if r['MonsterResultId'] != mid:
                continue
            gp = [r[k] for k in ('MonsterGrandParent1AId', 'MonsterGrandParent1BId', 'MonsterGrandParent2AId', 'MonsterGrandParent2BId')]
            if any(x is not None for x in gp):
                assert all(x is not None for x in gp)
                recipes.append({'id': r['MonsterSynthesisId'], 'type': 'grandparent', 'grandparents': [by_id[x]['Identifier'] for x in gp]})
            else:
                ps = [parent(r['MonsterParent1Id']), parent(r['MonsterParent2Id'])]
                recipes.append({'id': r['MonsterSynthesisId'], 'type': 'family' if any(p['kind'] == 'family' for p in ps) else 'specific', 'parents': ps, 'bothRanks': bool(r.get('AreBothRankSpecific'))})
        locs = []
        for locid in sorted({l['LocationId'] for l in raw_locations if l['MonsterId'] == mid}):
            p = places[locid]
            rows = [l for l in raw_locations if l['MonsterId'] == mid and l['LocationId'] == locid]
            locs.append({'id': p['Identifier'], 'name': p['Name'], 'map': asset('Locations/' + p['Identifier'] + '.jpg'), 'conditions': [{'season': seasons.get(l['SeasonId'], 'Any'), 'weather': weather.get(l['WeatherId'], 'Any'), 'boss': l['IsMiniBoss']} for l in rows]})
        egg_names = sorted({eggs[e['EggTypeId']] for e in me if e['MonsterId'] == mid})
        if not egg_names and m.get('EggTypeId'):
            egg_names = [eggs[m['EggTypeId']]]
        monsters.append({'id': m['Identifier'], 'number': m['Number'], 'name': m['Name'], 'family': families[m['FamilyId']], 'rank': ranks[m['RankId']], 'image': asset('Sprites/' + m['Identifier'] + '-thumb.png'), 'recipes': recipes, 'locations': locs, 'eggs': egg_names, 'event': m['Name'] in events['monsters'], 'notes': m.get('Notes'), 'talents': [talents[t['TalentId']] for t in sorted(mt, key=lambda x: not x['IsPrimary']) if t['MonsterId'] == mid], 'stats': {k: m[v] for k, v in [('HP','MaxHP'),('MP','MaxMP'),('Attack','MaxAtt'),('Defence','MaxDef'),('Agility','MaxAgi'),('Wisdom','MaxWis')]}})
    ids = {m['id'] for m in monsters}
    assert len(ids) == len(monsters) == 526
    for m in monsters:
        for r in m['recipes']:
            refs = r.get('grandparents', []) + [p['value'] for p in r.get('parents', []) if p['kind'] == 'monster']
            assert all(x in ids for x in refs)
    def download(path):
        dest = ROOT / 'public' / 'assets' / path
        if not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(fetch(base + path))
    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(download, sorted(assets)))
    notices = ROOT / 'public' / 'licenses'
    notices.mkdir(parents=True, exist_ok=True)
    (notices / 'MetalKid-MIT.txt').write_bytes(fetch(base + 'LICENSE'))
    db = {'metadata': {'source': f'https://github.com/{REPO}', 'commit': commit, 'imported': datetime.now(timezone.utc).isoformat(), 'recipeCount': sum(len(m['recipes']) for m in monsters), 'mapCount': len([x for x in assets if x.startswith('Locations/')]), 'coverage': 'Community recipe rules and regional scouting records; DLC rewards and exact spawn coordinates are not exhaustively catalogued.'}, 'monsters': monsters}
    (ROOT / 'public' / 'database.json').write_text(json.dumps(db, ensure_ascii=False, separators=(',', ':')))
    print(f"Imported {len(monsters)} monsters, {db['metadata']['recipeCount']} recipes, {len(assets)} local assets. Commit: {commit}")

if __name__ == '__main__':
    main()
