import unittest
from unittest.mock import patch
import app


class CinemaTests(unittest.TestCase):
    def setUp(self):
        self.client = app.app.test_client()

    def test_mood(self):
        q = 'A funny movie, no horror, under two hours on Netflix'
        data = self.client.post('/mood', data={'q':q}).get_json()
        self.assertEqual(data['minutes'], 119)
        self.assertEqual(data['kind'], 'movie')
        self.assertEqual(data['service'], 'netflix')
        self.assertIn('Comedy', data['tags'])
        self.assertIn('Horror', data['omit'])

    def test_spoilers(self):
        for q, field in [('How long is it?', 'minutes'), ('Who dies at the ending?', ''), ('Who stars in it?', 'cast')]:
            self.assertEqual(self.client.post('/intent', data={'q':q}).get_json()['field'], field)

    def test_specials(self):
        videos = [dict(season=s,number=n,firstAired=d) for s,n,d in
                  [(0,1,'2000-01-01'),(1,1,'2000-01-01'),(1,1,'2000-01-01'),(2,1,'2999-01-01')]]
        self.assertEqual(app.facts(dict(videos=videos))['episodes'],1)

    @patch('app.live',return_value=None)
    def test_offline(self,live):
        self.assertEqual(self.client.get('/').status_code,200)
        self.assertEqual(self.client.get('/library?kind=series').get_json()['titles'],[])
        self.assertIn(b'Toy Story',self.client.post('/recommend',data={'title':'Toy Story'}).data)

    @patch.dict('os.environ',{'TMDB_TOKEN':'test'})
    @patch('app.providers', return_value={'IN':{'flatrate':[{'provider_name':'Example'}]}})
    def test_region(self,lookup):
        self.assertEqual(self.client.get('/watch/movie/tt1234567/IN').get_json()['flatrate'],['Example'])
        self.assertEqual(self.client.get('/watch/movie/tt1234567/US').get_json()['flatrate'],[])

    def test_bundle(self):
        info=self.client.get('/api/health').get_json()
        self.assertGreater(info['movies'],60000)
        self.assertGreater(info['rated'],3000)
        for name in ('style.css','night.css','reel.js','three.min.js','cinema.js','night.js','profile.js'):
            with self.client.get('/static/'+name) as r:
                self.assertEqual(r.status_code,200,name)

    @patch.dict('os.environ', {'TMDB_TOKEN':'private','SUPABASE_URL':'https://example.supabase.co','SUPABASE_PUBLISHABLE_KEY':'sb_secret_test'})
    def test_secret_not_returned(self):
        self.assertEqual(self.client.get('/api/config').get_json(),{})

    @patch('app.live',return_value=None)
    def test_library(self,live):
        response=self.client.get('/library')
        self.assertLess(len(response.data),4_000_000)
        self.assertGreater(len(response.get_json()['titles']),3000)

