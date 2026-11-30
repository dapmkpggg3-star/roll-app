"""Anonymous annual-template copy prototype; never edit a source workbook.
Cell values are written by artifact_tool, then only approved cell payloads
are transferred into the original OOXML package to preserve print metadata.
"""
import hashlib, json, re, sys, tempfile, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape
from artifact_tool import Blob, SpreadsheetFile
from pc_annual_fit import plan_fit, append_fit_styles, preserve_style_xml

NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
PKG = '{http://schemas.openxmlformats.org/package/2006/relationships}'
COLS = 'D F H J L N P R T V X Z'.split()

def require(ok, message):
    if not ok:
        raise ValueError(message)

def parts(path):
    with zipfile.ZipFile(path) as z:
        require(len(z.namelist()) == len(set(z.namelist())) and z.testzip() is None, 'ZIP integrity')
        return {i.filename: z.read(i) for i in z.infolist()}

def sheet_part(p, name):
    w = ET.fromstring(p['xl/workbook.xml'])
    matches = [s for s in w.find(NS+'sheets') if s.get('name') == name]
    require(len(matches) == 1, 'sheet identity')
    rr = ET.fromstring(p['xl/_rels/workbook.xml.rels'])
    target = next((r.get('Target') for r in rr if r.get('Id') == matches[0].get(REL+'id') and r.get('Type','').endswith('/worksheet') and r.get('TargetMode') != 'External'), None)
    require(target and re.fullmatch(r'/?(?:xl/)?worksheets/sheet\d+\.xml', target), 'sheet target')
    return ('xl/'+target if target.startswith('worksheets/') else target.lstrip('/')), w

def text_cell(c, p):
    if c is None: return None
    if c.get('t') == 'inlineStr': return ''.join(t.text or '' for t in c.iter(NS+'t'))
    v = c.findtext(NS+'v')
    if c.get('t') == 's' and v is not None:
        return ''.join(t.text or '' for t in ET.fromstring(p['xl/sharedStrings.xml'])[int(v)].iter(NS+'t'))
    return v

def create_copy(source, output, manifest):
    source, output = Path(source), Path(output)
    require(source.resolve() != output.resolve() and not output.exists(), 'new output only')
    require(manifest.get('anonymousOnly') is True and manifest.get('formalSubmissionReady') is False and manifest.get('writeAllowed') is False and manifest.get('operationAuthorized') is False, 'anonymous preview only')
    p = parts(source); source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
    target,w = sheet_part(p,manifest['sheetName']); original = p[target].decode('utf-8'); root=ET.fromstring(original)
    cells = {c.get('r'):c for c in root.iter(NS+'c')}
    def val(a): return text_cell(cells.get(a),p)
    layouts={'annual-plan-49':(4,6,8,30,42,48,'A1:AC49'),'annual-revision-47':(5,7,9,33,41,46,'B1:AI47')}
    require(manifest.get('layoutId') in layouts,'layout ID')
    mr,nr,fr,pr,ir,last,area=layouts[manifest['layoutId']]
    require(all(''.join((val(c+str(mr)) or '').split())==str(m)+'月' and val(c+str(nr))=='No.' for c,m in zip(COLS,[4,5,6,7,8,9,10,11,12,1,2,3])) and all(val('C'+str(fr+i))=='#'+str(i+2) for i in range(16)) and val('B'+str(pr))=='購入' and val('B'+str(ir))=='払出','layout headers')
    si = next(i for i,s in enumerate(w.find(NS+'sheets')) if s.get('name')==manifest['sheetName'])
    areas=[a.text for a in w.iter(NS+'definedName') if a.get('name')=='_xlnm.Print_Area' and a.get('localSheetId')==str(si)]
    setup=root.find(NS+'pageSetup')
    require(len(areas)==1 and areas[0].replace('$','').rsplit('!',1)[-1]==area and setup is not None and setup.get('paperSize')=='8' and setup.get('orientation')=='landscape','print contract')
    require('xl/calcChain.xml' not in p,'calcChain requires separate review')
    evidence = {e['address']:e for e in manifest['evidence']}; writes = manifest['writes']; seen=set()
    require(isinstance(writes,list) and len(writes)>0,'no approved writes')
    for q in writes:
        a=q['address']; match=re.fullmatch(r'([A-Z]+)(\d+)',a); require(match is not None,'address'); col,row=match[1],int(match[2]); e=evidence.get(a,{})
        entries=e.get('entries',[]); v=q['value']; kind=e.get('kind'); stand=str(e.get('stand'))
        require(a not in seen and col in COLS and isinstance(v,str) and v and not re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f]',v) and len(v)<=32767 and q.get('forecastOnly') is True and q.get('eventCount')==len(entries)==e.get('eventCount') and len(entries)>0 and e.get('value')==v and q.get('detailNos')==[d.get('detailNo') for d in entries],'write evidence')
        require(all(d.get('status') in ('実績','予測') and isinstance(d.get('roll'),str) and d['roll'] and not re.search(r'^[=+\-@]|[\r\n]',d['roll']) for d in entries) and v=='\n'.join(d['roll']+('（予）' if d['status']=='予測' else '') for d in entries),'safe literal')
        require((kind=='改削搬入' and fr<=row<fr+16 or kind=='新品払出' and ir<=row<=last) and val('C'+str(row))=='#'+stand,'stand row')
        require(re.fullmatch(r'\d{4}-\d{2}',e.get('month','')) and int(e['month'][-2:])==[4,5,6,7,8,9,10,11,12,1,2,3][COLS.index(col)],'month column')
        require(a in cells and len(cells[a])==0 and cells[a].get('t') in (None,'n'),'existing blank cell only')
        seen.add(a)
    styles_xml=p['xl/styles.xml'].decode('utf-8'); styles=ET.fromstring(styles_xml)
    original_counts=tuple(len(styles.find(NS+k)) for k in ('fonts','cellXfs'))
    fitted={q['address']:plan_fit(root,styles,cells[q['address']],q['value']) for q in writes}
    fitted={a:size for a,size in fitted.items() if size is not None}
    with tempfile.TemporaryDirectory() as tmp:
        staged=Path(tmp)/'stage.xlsx'; wb=SpreadsheetFile.import_xlsx(Blob.load(str(source))); sheet=wb.worksheets.get_item(manifest['sheetName'])
        for q in writes:
            rng=sheet.get_range(q['address']); rng.values=[[q['value']]]
            if q['address'] in fitted:
                rng.format.font.size=fitted[q['address']]; rng.format.wrap_text=True
        SpreadsheetFile.export_xlsx(wb).save(str(staged)); sp=parts(staged); st,_=sheet_part(sp,manifest['sheetName']); sc={c.get('r'):c for c in ET.fromstring(sp[st]).iter(NS+'c')}
        for q in writes:
            a=q['address']; v=text_cell(sc.get(a),sp); require(v==q['value'],'staged value mismatch')
            # Only transplant a confirmed literal into the already existing blank cell.
            pattern=r'<c\b(?=[^>]*\br="'+re.escape(a)+r'")[^<>]*/>'
            matches=list(re.finditer(pattern,original)); require(len(matches)==1,'unsupported empty cell encoding')
            old=matches[0].group(); opening=re.sub(r'\s+t="n"','',old[:-2]); new=opening+' t="inlineStr"><is><t xml:space="preserve">'+escape(v)+'</t></is></c>'
            if a in fitted:
                index=append_fit_styles(styles,cells[a],fitted[a]); new=re.sub(r'\s+s="\d+"','',new,count=1); new=new.replace(' t="inlineStr"',' s="'+str(index)+'" t="inlineStr"',1)
            original=original[:matches[0].start()]+new+original[matches[0].end():]
    updated=ET.fromstring(original); after={c.get('r'):c for c in updated.iter(NS+'c')}
    require(set(after)==set(cells) and all(ET.tostring(c)==ET.tostring(after[a]) for a,c in cells.items() if a not in seen),'non-target cell changed')
    require(all(text_cell(after[q['address']],p)==q['value'] for q in writes),'readback value')
    p[target]=original.encode('utf-8')
    if fitted: p['xl/styles.xml']=preserve_style_xml(styles_xml,styles,original_counts).encode('utf-8')
    # Existing formulas remain intact; force full Excel recalculation on open.
    book=p['xl/workbook.xml'].decode('utf-8'); calc=w.find(NS+'calcPr')
    require(calc is None or calc.get('calcMode') in (None,'auto'),'manual calculation workbook')
    if calc is None:
        require(book.count('</workbook>')==1 and not any(w.find(NS+k) is not None for k in ('oleSize','customWorkbookViews','pivotCaches','smartTagPr','smartTagTypes','webPublishing','fileRecoveryPr','webPublishObjects','extLst')),'unsupported workbook calc insertion')
        book=book.replace('</workbook>','<calcPr calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>')
    else:
        require(calc.get('fullCalcOnLoad')=='1' and calc.get('forceFullCalc')=='1','existing calc settings require review')
    ET.fromstring(book); p['xl/workbook.xml']=book.encode('utf-8')
    require(hashlib.sha256(source.read_bytes()).hexdigest()==source_hash,'source changed')
    with zipfile.ZipFile(output,'x',compression=zipfile.ZIP_DEFLATED) as z:
        for name,body in p.items(): z.writestr(name,body)
    require(parts(output)==p,'package readback')
    return {'fontSizeCandidates':fitted,'printFitVerified':False,'changedCells':sorted(seen),'sourceUnchanged':True,'formalSubmissionReady':False,'formulaCachesRequireExcelRecalc':True,'evidence':manifest['evidence'],'countReviews':manifest.get('countReviews',[])}

if __name__=='__main__':
    if len(sys.argv)!=4: raise SystemExit('source.xlsx manifest.json new-copy.xlsx')
    print(json.dumps(create_copy(sys.argv[1],sys.argv[3],json.loads(Path(sys.argv[2]).read_text(encoding='utf-8'))),ensure_ascii=False))
