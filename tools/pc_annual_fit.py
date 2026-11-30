"""Conservative multiline sizing candidate. Actual Excel print is a separate gate."""
import math, re
from copy import deepcopy
from xml.etree import ElementTree as ET
NS='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'

def fit_points(value, font_pt, height_pt, width_pt, minimum=8):
    lines=value.split('\n')
    if len(lines)==1: return None
    if not all(lines) or not all(math.isfinite(v) and v>0 for v in (font_pt,height_pt,width_pt,minimum)):
        raise ValueError('unconfirmed geometry')
    # Deliberately conservative estimate; never claims physical printing fit.
    units=max(sum(0.6 if ord(c)<128 else 1.0 for c in line) for line in lines)
    size=math.floor(2*min(font_pt,(height_pt-2)/(1.2*len(lines)),(width_pt-4)/units))/2
    if size<minimum: raise ValueError('multiline readability review required; preserve all IDs in evidence')
    return size

def col_index(label):
    i=0
    for c in label: i=i*26+ord(c)-64
    return i

def plan_fit(root, styles, cell, value):
    if '\n' not in value: return None
    a=cell.get('r'); m=re.fullmatch(r'([A-Z]+)(\d+)',a)
    col=col_index(m[1]); row=int(m[2])
    rows=[r for r in root.iter(NS+'row') if r.get('r')==str(row)]
    widths=[c for c in root.iter(NS+'col') if int(c.get('min'))<=col<=int(c.get('max'))]
    if len(rows)!=1 or len(widths)!=1 or 'ht' not in rows[0].attrib: raise ValueError('explicit geometry required')
    for merge in root.iter(NS+'mergeCell'):
        mm=re.fullmatch(r'([A-Z]+)(\d+):([A-Z]+)(\d+)',merge.get('ref',''))
        if not mm: raise ValueError('unknown merge geometry')
        if col_index(mm[1])<=col<=col_index(mm[3]) and int(mm[2])<=row<=int(mm[4]): raise ValueError('merged target requires review')
    xfs=styles.find(NS+'cellXfs'); fonts=styles.find(NS+'fonts'); xf=xfs[int(cell.get('s','0'))]; f=fonts[int(xf.get('fontId','0'))]
    a0=xf.find(NS+'alignment')
    if a0 is not None and any(a0.get(k,'0')!='0' for k in ('textRotation','indent','relativeIndent')): raise ValueError('unsupported alignment')
    # Excel character-unit width is not a point measurement. 5.25pt/unit is a provisional conservative estimate.
    return fit_points(value,float(f.find(NS+'sz').get('val')),float(rows[0].get('ht')),float(widths[0].get('width'))*5.25)

def append_fit_styles(styles, cell, size):
    xfs=styles.find(NS+'cellXfs'); fonts=styles.find(NS+'fonts')
    xf=deepcopy(xfs[int(cell.get('s','0'))]); f=deepcopy(fonts[int(xf.get('fontId','0'))]); f.find(NS+'sz').set('val',str(size))
    xf.set('fontId',str(len(fonts))); xf.set('applyFont','1'); xf.set('applyAlignment','1')
    a=xf.find(NS+'alignment')
    if a is None: a=ET.SubElement(xf,NS+'alignment')
    a.set('wrapText','1'); a.set('shrinkToFit','0'); a.set('vertical','center')
    fonts.append(f); fonts.set('count',str(len(fonts))); index=len(xfs); xfs.append(xf); xfs.set('count',str(len(xfs)))
    return index

def preserve_style_xml(original, styles, original_counts):
    # Append only cloned font and xf nodes; keep all original style XML intact.
    for tag,count in zip(('fonts','cellXfs'),original_counts):
        children=styles.find(NS+tag)
        if len(children)==count: continue
        pattern=r'(<'+tag+r'\b[^<>]*\bcount=")'+str(count)+r'("[^<>]*>)(.*?)(</'+tag+r'>)'
        matches=list(re.finditer(pattern,original,re.S))
        if len(matches)!=1: raise ValueError('unsupported style encoding')
        def fragment(e):
            s=ET.tostring(e,encoding='unicode'); s=re.sub(r' xmlns:ns0="[^"]+"','',s); return s.replace('ns0:','')
        m=matches[0]; new=m[1]+str(len(children))+m[2]+m[3]+''.join(fragment(e) for e in list(children)[count:])+m[4]
        original=original[:m.start()]+new+original[m.end():]
    check=ET.fromstring(original)
    for tag in ('fonts','cellXfs'):
        if ET.tostring(check.find(NS+tag))!=ET.tostring(styles.find(NS+tag)): raise ValueError('style readback mismatch')
    return original
