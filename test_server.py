import unittest, tempfile, os, threading, json, http.client
import server
class PilotTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory();server.DB=os.path.join(cls.tmp.name,'test.db');server.init();cls.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler);threading.Thread(target=cls.http.serve_forever,daemon=True).start()
    @classmethod
    def tearDownClass(cls): cls.http.shutdown();cls.http.server_close();cls.tmp.cleanup()
    def call(self,action,data=None,cookie=''):
        c=http.client.HTTPConnection('127.0.0.1',self.http.server_port);h={'Cookie':cookie};b=None
        if data is not None:h.update({'Content-Type':'application/json','X-Waynexora':'1'});b=json.dumps(data)
        c.request('GET' if data is None else 'POST','/api/'+action,b,h);r=c.getresponse();out=json.loads(r.read());ck=r.getheader('Set-Cookie');status=r.status;c.close();return status,out,ck.split(';')[0] if ck else ''
    def test_workflow(self):
        self.assertEqual(self.call('join',{'adult':False})[0],400)
        a=self.call('join',{'adult':True})[2];b=self.call('join',{'adult':True})[2];outsider=self.call('join',{'adult':True})[2]
        e={'kind':'story','topic':'Self-doubt','title':'Test','body':'Synthetic test story','visibility':'community','consent':False}
        self.assertEqual(self.call('entry',e,a)[0],400);e['consent']=True;self.assertEqual(self.call('entry',e,a)[0],200)
        mine=self.call('state',cookie=a)[1]['mine'];eid=mine[0]['id'];self.assertEqual(self.call('state',cookie=b)[1]['entries'],[])
        server.admin(['approve',str(eid)]);self.assertEqual(self.call('state',cookie=b)[1]['entries'][0]['id'],eid)
        self.assertEqual(self.call('helper',{'topic':'Self-doubt','opt':True},b)[0],200);peer=self.call('state',cookie=a)[1]['peers'][0];self.assertNotIn(b[3:],peer['token']);self.call('request',{'token':peer['token']},a)
        rid=self.call('state',cookie=b)[1]['requests'][0]['id'];self.assertEqual(self.call('message',{'id':rid,'body':'Test'},a)[0],403);self.call('respond',{'id':rid,'status':'accepted'},b)
        self.assertEqual(self.call('message',{'id':rid,'body':'Test'},outsider)[0],403);self.assertEqual(self.call('message',{'id':rid,'body':'Test'},a)[0],200);self.assertEqual(self.call('state',cookie=b)[1]['requests'][0]['messages'][0]['body'],'Test')
        self.call('vote',{'vote':'Yes','reason':''},a);self.call('vote',{'vote':'No','reason':''},a);self.assertEqual(self.call('state',cookie=a)[1]['vote'],'No');self.call('delete-account',{},a);self.assertEqual(self.call('state',cookie=b)[1]['entries'],[])
if __name__=='__main__':unittest.main()
