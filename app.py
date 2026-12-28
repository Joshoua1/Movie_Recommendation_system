import csv
import json
import re
import unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from functools import lru_cache
from pathlib import Path
from time import time
from urllib.parse import quote
from urllib.request import urlopen

from flask import Flask, render_template, request

app = Flask(__name__,static_folder='public/static',static_url_path='/static')
app.config['MAX_CONTENT_LENGTH'] = 8192
root = Path(__file__).resolve().parent
pool = ThreadPoolExecutor(6)


def key(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value.casefold()) if c.isalnum())


def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        yield from csv.DictReader(f)


ids = {r['movieId']: 'tt' + r['imdbId'].zfill(7) for r in rows(root / 'links.csv')}
local = {}
for r in rows(root / 'movies.csv'):
    name = r['title']
    year = re.search(r' \((\d{4})\)$', name)
    if year:
        name = name[:-7]
    name = re.sub(r'^(.*), (The|A|An)$', r'\2 \1', name)
    mid = ids[r['movieId']]
    genres = set(r['genres'].replace("Children", "Family").split('|')) - {'(no genres listed)'}
    local[mid] = dict(id=mid, name=name, year=year[1] if year else '', genres=genres, key=key(name))

# Keep only high ratings, matching the original collaborative filter.
fans, likes, classics = {}, {}, {}
ratings = root / 'data' / 'ratings.csv'
for row in rows(ratings):
    mid = ids.get(row['movieId'])
    if mid not in local:
        continue
    value = float(row['rating'])
    stats = classics.setdefault(mid,dict(total=0,votes=0))
    stats['total'] += value
    stats['votes'] += 1
    if value > 4:
        user = int(row['userId'])
        fans.setdefault(mid, []).append(user)
        likes.setdefault(user, []).append(mid)

classics={i:dict(votes=s['votes'],average=round(s['total']/s['votes'],2)) for i,s in classics.items() if s['votes']>=5}
classics=dict(sorted(classics.items(),key=lambda p:-p[1]['votes'])[:4000])

@lru_cache(maxsize=150)
def fetch(path, bucket):
    with urlopen('https://v3-cinemeta.strem.io/' + path + '.json', timeout=4) as response:
        data = json.loads(response.read(4000000))
    items = [data['meta']] if 'meta' in data else data['metas']
    result = []
    for m in items:
        if not re.fullmatch(r'tt\d+', str(m.get('id'))) or not m.get('name'):
            continue
        result.append(dict(facts=facts(m),kind='series' if '/series/' in path else 'movie', id=m['id'], name=m['name'], key=key(m['name']),
                           year=str(m.get('releaseInfo') or m.get('year') or '')[:4],
                           genres=set(m.get('genres') or []), released=str(m.get('released') or '')[:10],
                           description=m.get('description') or ''))
    return result


def live(path, ttl=60):
    try:
        return fetch(path, int(time() // ttl))
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None


def recommend(seed, recent):
    users = fans.get(seed['id'], [])
    counts = Counter(mid for u in users for mid in likes[u])
    def score(m):
        overlap = seed['genres'] & m['genres']
        similarity = len(overlap) / max(1, len(seed['genres'] | m['genres']))
        return similarity + 0.2 * ('Animation' in overlap) + 0.2 * ('Sci-Fi' in overlap)

    today = date.today().isoformat()
    fresh = [m for m in recent if m.get('released') and m['released'] <= today and score(m)]
    fresh.sort(key=score, reverse=True)
    if seed.get('kind') == 'series':
        return [m for m in fresh if m['id'] != seed['id']][:10]
    related = [local[i] for i, n in counts.items() if n >= 2]
    related.sort(key=lambda m: counts[m['id']] / len(fans[m['id']]) ** .5 + score(m), reverse=True)
    if len(related) < 8 and seed['genres']:
        popular = sorted(fans, key=lambda i: len(fans[i]), reverse=True)[:2000]
        related.extend(sorted((local[i] for i in popular if score(local[i])), key=score, reverse=True))
    seen = {seed['id']}
    picks = []
    for m in fresh[:6] + related + fresh[6:]:
        if m['id'] not in seen:
            seen.add(m['id'])
            picks.append(m)
            if len(picks) == 10:
                break
    return picks


def sources(kind, suffix, ttl):
    kinds = ['movie', 'series'] if kind == 'all' else [kind]
    jobs = [pool.submit(live, 'catalog/' + k + '/' + suffix, ttl) for k in kinds]
    data = [j.result() for j in jobs]
    from itertools import zip_longest
    return [m for pair in zip_longest(*(x or [] for x in data)) for m in pair if m], any(x is None for x in data)


def scope():
    k = request.values.get('kind')
    return k if k in ('movie', 'series') else 'all'


def page(**ctx):
    seed = ctx.get('seed')
    if seed:
        features, cards = [seed], ctx['picks']
    else:
        popular, partial = sources(scope(), 'popular', 300)
        if partial:
            ctx['offline'] = True
        if not popular and scope() != 'series':
            ctx['offline'] = True
            popular = [local[i] for i in sorted(fans, key=lambda i: -len(fans[i]))[:30]] or list(local.values())[:30]
        features = sorted(popular[:20], key=lambda m: m['id'] != 'tt15239678')[:5]
        cards = popular[:30]
    movies = {m['id']: public(m)
              for m in cards + features + ctx.get('results', [])}
    return render_template('index.html', scope=scope(), has_providers=bool(os.getenv('TMDB_TOKEN')), features=features, genres=sorted({g for m in cards for g in m['genres']}),
                           payload=dict(movies=movies, cards=[m['id'] for m in cards]), **ctx)


@app.get('/suggest')
def suggest():
    q = key(request.args.get('q', '')[:120])
    if len(q) < 2:
        return []
    candidates, _ = sources(scope(), 'popular', 300)
    if scope() != 'series':
        candidates += [local[i] for i in fans]
    return [dict(title=m['name'] + (' (' + m['year'] + ')' if m['year'] else ''),
                 kind=m.get('kind','movie'), id=m['id']) for m in candidates if q in m['key']][:6]


@app.route('/')
@app.route('/recommend', methods=['POST'])
def home():
    title = request.form.get('title', '').strip()
    if request.method == 'GET':
        return page()
    if not key(title) or len(title) > 120:
        return page(error='Enter a title of up to 120 characters.')
    year = re.search(r'\s+\(?(\d{4})\)?$', title)
    query = title[:year.start()] if year else title
    q = key(query)
    if not q:
        return page(error='Enter a title.')
    kind = scope()
    search, partial = sources(kind, 'top/search=' + quote(query, safe=''), 60)
    recent, unavailable = sources(kind, 'popular', 300)
    matches = {}
    for m in (search or []) + recent + ([] if kind == 'series' else list(local.values())):
        if q in m['key'] and (not year or m['year'] == year[1]):
            matches.setdefault(m['id'], m)
    chosen = request.form.get('movie')
    results = sorted(matches.values(), key=lambda m: (m['id'] != chosen, m['key'] != q,
                                                     not m['key'].startswith(q), len(m['key'])))[:6]
    context = dict(title=title, results=results, offline=partial or unavailable or not recent)
    if not results:
        return page(error='No match found. Try another title or remove the year.', **context)
    seed = results[0]
    kind = seed.get('kind','movie')
    recent = [m for m in recent if m['kind'] == kind]
    if not seed['genres']:
        detail = live('meta/' + kind + '/' + seed['id'], 900)
        seed = (detail or [local.get(seed['id'], seed)])[0]
    return page(seed=seed, picks=recommend(seed, recent), **context)



import os
from urllib.request import Request
from math import log, sqrt


class TextIndex:
    """Small sparse TF-IDF index for intent matching, using words and bigrams."""
    def __init__(self, mapping):
        texts = [self.tokens(s) for s in mapping.values()]
        freq = Counter(t for doc in texts for t in set(doc))
        self.idf = {t: 1 + log((1 + len(texts))/(1+n)) for t,n in freq.items()}
        self.docs = [self.encode(doc) for doc in texts]

    @staticmethod
    def tokens(s):
        stop = set('a an and are be for from how i in is it me my of on or the to was what when where which who with you'.split())
        words = [w for w in re.findall(r'\b\w\w+\b', s.lower()) if w not in stop]
        return words + [a+' '+b for a,b in zip(words, words[1:])]

    def encode(self, tokens):
        v = {t:n*self.idf[t] for t,n in Counter(tokens).items() if t in self.idf}
        norm = sqrt(sum(x*x for x in v.values())) or 1
        return {t:x/norm for t,x in v.items()}

    def scores(self,text):
        query = self.encode(self.tokens(text))
        return [sum(value*doc.get(t,0) for t,value in query.items()) for doc in self.docs]

def names(x):
    return [str(i) for i in x[:8]] if isinstance(x,list) else ([x] if isinstance(x,str) and x else [])


def facts(m):
    eps = {(e.get('season'),e.get('number')) for e in m.get('videos') or []
           if e.get('season') and e.get('number') and '1900' < str(e.get('firstAired') or e.get('released') or '')[:10] <= date.today().isoformat()}
    runtime = re.search(r'(\d+)\s*min',str(m.get('runtime')))
    return dict(minutes=int(runtime[1]) if runtime else None, rating=m.get('imdbRating') or '',
                directors=names(m.get('director')),cast=names(m.get('cast')),
                writers=names(m.get('writer')), episodes=len(eps), seasons=len({s for s,n in eps}),
                country=m.get('country') or '', status=m.get('status') or '')


def public(m):
    return {**{k:m[k] for k in ('id','name','year')}, 'kind':m.get('kind','movie'),
            'genres':sorted(m['genres']), **m.get('facts',{})}


@app.get('/library')
def library():
    popular, partial = sources(scope(), 'popular', 300)
    selected = {m['id']:public(m) for m in popular if not m.get('released') or m['released']<=date.today().isoformat()}
    if scope()!='series':
        for i in classics:
            if i not in selected:
                selected[i]=public(local[i])
            selected[i].update(classics[i])
    return dict(titles=list(selected.values()),partial=partial,providers=bool(os.getenv('TMDB_TOKEN')))


@app.get('/facts/<kind>/<mid>')
def title_info(kind,mid):
    if kind not in ('movie','series') or not re.fullmatch(r'tt\d+',mid):
        return {},400
    result=live('meta/'+kind+'/'+mid,900)
    return public(result[0]) if result else ({},503)


@lru_cache(maxsize=400)
def providers(kind,mid,period):
    def get(path):
        req=Request('https://api.themoviedb.org/3/'+path, headers={'Authorization':'Bearer '+os.environ['TMDB_TOKEN']})
        with urlopen(req,timeout=4) as r:
            return json.load(r)
    k='tv' if kind=='series' else 'movie'
    matches=get('find/'+mid+'?external_source=imdb_id')[k+'_results']
    return get(f"{k}/{int(matches[0]['id'])}/watch/providers")['results'] if matches else {}


@app.get('/watch/<kind>/<mid>/<region>')
def watch(kind,mid,region):
    if not os.getenv('TMDB_TOKEN') or kind not in ('movie','series') or not re.fullmatch(r'tt\d+',mid):
        return {},503
    try:
        data=providers(kind,mid,int(time()//14400)).get(region.upper(),{})
        return {k:[x['provider_name'] for x in data.get(k,[])] for k in ('flatrate','free','ads','rent','buy')}
    except (OSError,ValueError,TypeError,KeyError,IndexError):
        return {},503


intents={
 'minutes':'runtime length minutes how long duration how much time short hours',
 'directors':'who directed director filmmaker made it',
 'cast':'actors lead stars starring cast who plays acting in it',
 'writers':'writer written wrote created creator screenplay',
 'year':'release date when released which year come out premiere',
 'rating':'score imdb rating rated how good',
 'genres':'genre genres what type of movie is it scary funny comedy horror romantic vibe tone mood',
 'episodes':'how many episodes episode count total',
 'seasons':'number of seasons how many seasons',
 'country':'country origin where produced from',
 'status':'renewed cancelled finished ended ongoing status'
}
matrix=TextIndex(intents)


@app.post('/intent')
def intent():
    q=request.form.get('q','')[:250].lower()
    if re.search(r'ending|spoiler|dies|death|twist|killer|plot|finale|happens',q):
        return dict(field='')
    scores=matrix.scores(q)
    return dict(field=list(intents)[scores.index(max(scores))] if max(scores)>.09 else '')


moods={
 'Comedy':'funny laugh laughing jokes cheerful comedy hilarious lighthearted fun silly rough day uplifting happy sitcom feel good relaxing comforting cozy',
 'Family':'family kids children family friendly comforting cozy wholesome gentle feel good',
 'Romance':'romance romantic date love relationship romcom heartwarming couples',
 'Sci-Fi':'science fiction sci fi space futuristic robots aliens dystopian mind bending',
 'Horror':'horror scary spooky terrifying creepy ghosts haunted fright nightmare',
 'Thriller':'thriller tension suspense tense gripping intense edge of my seat',
 'Action':'action adrenaline fast paced fights stunts exciting energetic explosive',
 'Mystery':'mystery detective puzzle whodunit mind bending twists clever investigate',
 'Drama':'drama sad cry emotional moving serious deep thoughtful inspiring',
 'Fantasy':'fantasy magical magic escape escapism wizards dragons',
 'Animation':'animation animated anime cartoons pixar',
 'Adventure':'adventure journey adventurous epic explore quest',
 'Crime':'crime gangster mafia police heist',
 'Documentary':'documentary real life true stories educational history learn nature',
 'Music':'music musical dance songs'
}
mood_matrix=TextIndex(moods)


@app.post('/mood')
def mood():
    text=request.form.get('q','')[:500].lower().replace('-',' ')
    negative=r"\b(?:no|not|without|avoid|nothing|don't want)\s+(\w+)"
    def tags(s):
        values=mood_matrix.scores(s)
        return [list(moods)[i] for i in sorted(range(len(values)),key=values.__getitem__,reverse=True) if values[i]>.06][:5]
    omit=tags(' '.join(re.findall(negative,text)))
    clean=re.sub(negative,'',text)
    for word,num in [('one','1'),('two','2'),('three','3'),('four','4'),('half an','0.5')]:
        clean=re.sub(r'\b'+word+r'\b',num,clean)
    limit=re.search(r'(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b',clean)
    mins=int(min(float(limit[1]),10000)*(60 if limit[2].startswith('h') else 1)) if limit else 0
    if limit and limit[2].startswith('h'):
        extra=re.search(r'(\d{1,2})\s*(?:min|m\b)',clean[limit.end():])
        if extra:
            mins+=int(extra[1])
    if mins and re.search(r'under|less than|shorter than',clean):
        mins-=1
    service=next((s for s in ('netflix','prime video','disney+','hulu','apple tv','max') if re.search(r'\b'+re.escape(s)+r'(?!\w)',clean)), '')
    clean=clean.replace('apple tv','')
    return dict(tags=tags(clean),omit=omit,minutes=mins,service=service,
                kind='series' if re.search(r'\b(series|shows?|tv|sitcom)\b',clean) else 'movie' if re.search(r'\b(movies?|films?)\b',clean) else '')

@app.get('/api/health')
def health():
    return dict(status='ok',movies=len(local),rated=len(classics))


@app.get('/api/config')
def config():
    url=os.environ.get('SUPABASE_URL','').rstrip('/')
    public=os.environ.get('SUPABASE_PUBLISHABLE_KEY','')
    if re.fullmatch(r'https://[a-z0-9-]+\.supabase\.co',url) and public.startswith('sb_publishable_'):
        return dict(url=url,key=public)
    return {}


if __name__ == '__main__':
    app.run()

