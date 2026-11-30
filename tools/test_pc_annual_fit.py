"""Run with an anonymous plan-layout workbook (not an operational workbook)."""
import sys, tempfile, hashlib
from pathlib import Path
from copy import deepcopy
from xml.etree import ElementTree as ET
from pc_annual_fit import fit_points, NS
from pc_original_copy import create_copy, parts, text_cell

def run(source):
    original=parts(source); sha=hashlib.sha256(Path(source).read_bytes()).hexdigest()
    w=ET.fromstring(original['xl/workbook.xml']); sheet=w.find(NS+'sheets')[0].get('name')
    tests=[]
    def check(name,ok): tests.append((name,bool(ok)))
    def manifest(rolls, statuses=None, address='R14', stand='8'):
        statuses=statuses or ['実績']*len(rolls)
        es=[{'detailNo':f'明細{i+1:03}','roll':r,'status':s} for i,(r,s) in enumerate(zip(rolls,statuses))]
        v='\n'.join(e['roll']+('（予）' if e['status']=='予測' else '') for e in es)
        return {'anonymousOnly':True,'formalSubmissionReady':False,'operationAuthorized':False,'writeAllowed':False,'sheetName':sheet,'layoutId':'annual-plan-49','writes':[{'address':address,'value':v,'forecastOnly':True,'eventCount':len(es),'detailNos':[e['detailNo'] for e in es]}],'evidence':[{'address':address,'stand':stand,'kind':'改削搬入','month':'2027-11','entries':es,'eventCount':len(es),'value':v}]}
    def inspect(p,a):
        pp=parts(p); root=ET.fromstring(pp['xl/worksheets/sheet1.xml']); st=ET.fromstring(pp['xl/styles.xml']); c=next(c for c in root.iter(NS+'c') if c.get('r')==a); xf=st.find(NS+'cellXfs')[int(c.get('s','0'))]; f=st.find(NS+'fonts')[int(xf.get('fontId','0'))]
        return pp,root,c,xf,f
    with tempfile.TemporaryDirectory() as td:
        path=Path(td); one=path/'one.xlsx'; two=path/'two.xlsx'; mix=path/'mix.xlsx'; a='R14'
        r=create_copy(source,two,manifest(['X-10','X-12'])); p,root,c,xf,f=inspect(two,a)
        check('two IDs preserved',text_cell(c,p)=='X-10\nX-12')
        check('9pt wrapped',float(f.find(NS+'sz').get('val'))==9 and xf.find(NS+'alignment').get('wrapText')=='1')
        _,old,oldc,oldxf,oldf=inspect(source,a)
        check('dimensions and print untouched',all(ET.tostring(root.find(NS+k))==ET.tostring(old.find(NS+k)) for k in ('cols','pageSetup','mergeCells','sheetFormatPr')) and [r.attrib for r in root.iter(NS+'row')]==[r.attrib for r in old.iter(NS+'row')])
        check('all formulas preserved',[ET.tostring(n) for n in root.iter(NS+'f')]==[ET.tostring(n) for n in old.iter(NS+'f')])
        check('original styles preserved',all([ET.tostring(v) for v in ET.fromstring(p['xl/styles.xml']).find(NS+k)][:len(ET.fromstring(original['xl/styles.xml']).find(NS+k))]==[ET.tostring(v) for v in ET.fromstring(original['xl/styles.xml']).find(NS+k)] for k in ('fonts','cellXfs')))
        rr=create_copy(source,one,manifest(['X-10'])); pp,_,cc,_,_=inspect(one,a)
        check('one ID unchanged style',cc.get('s')==oldc.get('s') and pp['xl/styles.xml']==original['xl/styles.xml'] and not rr['fontSizeCandidates'])
        mm=create_copy(source,mix,manifest(['X-10','X-12'],['実績','予測'])); mp,_,mc,_,mf=inspect(mix,a)
        check('mixed status kept',text_cell(mc,mp)=='X-10\nX-12（予）' and float(mf.find(NS+'sz').get('val'))>=8)
        check('18pt 31.5pt two IDs estimate',fit_points('X-10\nX-12',18,31.5,9.875*5.25)==12)
        for label,rolls in [('three rows overflow',['X-10','X-12','X-14']),('long IDs overflow',['X-12345678901234567890','X-12'])]:
            dest=path/(label+'.xlsx')
            try: create_copy(source,dest,manifest(rolls)); rejected=False
            except ValueError as e: rejected='readability review' in str(e)
            check(label,rejected and not dest.exists())
        check('original hash preserved',hashlib.sha256(Path(source).read_bytes()).hexdigest()==sha)
        check('never claims print verified',r['printFitVerified'] is False and r['formalSubmissionReady'] is False)
    return tests
if __name__=='__main__':
    t=run(sys.argv[1]); print(t); print(sum(ok for _,ok in t),'/',len(t)); sys.exit(not all(ok for _,ok in t))
