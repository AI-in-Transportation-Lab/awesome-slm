#!/usr/bin/env python3
"""Writes ../js/data.js from the paper's LaTeX, so every number on the site is the number in the paper.
Usage: python3 build_data.py /path/to/CSUR_SLM_Survey_R1"""
import json, re, sys, pathlib
P = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).resolve().parent.parent / 'js' / 'data.js'
rd = lambda f: re.sub(r'(?<!\\)%.*', '', (P / f).read_text())
AC = {}
for m in re.finditer(r'\\DeclareAcronym\{([^}]+)\}\{(.*?)\n\}', rd('acronyms.tex'), re.S):
    s = re.search(r'short\s*=\s*([^,\n]+)', m[2]); AC[m[1]] = s[1].strip().strip('{}') if s else m[1]

def clean(t):
    t = re.sub(r'~?\s*\\cite\w*\{[^}]*\}', '', t)
    t = re.sub(r'\\ac(s|f|)(p?)\{([^}]+)\}', lambda m: AC[m[3]] + ('s' if m[2] else ''), t)
    t = t.replace('\\nr{}', 'not reported').replace('\\nr', 'not reported')
    t = t.replace(r'\quad', '')
    t = re.sub(r'\^\{?\\d?dagger\}?', '', t).replace('^{*}', '')
    for a, b in ((r'\,', '\u00a0'), (r'\%', '%'), ('{,}', ','), ('~', ' '), ('---', ', '), ('--', '–'), (r'\&', '&'), (r'\$', '\1'),
                 (r'\ ', ' '), (r'\approx', '≈'), (r'\times', '×'), (r'\-', '')): t = t.replace(a, b)
    t = re.sub(r'\\(?:tabhd|textbf|emph|textit|mbox|texttt|mathrm|text)\{([^{}]*)\}', r'\1', t)
    t = t.replace('$', '').replace('\1', '$').replace('{', '').replace('}', '')
    t = re.sub(r'(?<![\w)])-(?=\d)', '−', t)
    assert '\\' not in t, t
    return re.sub(r'[ \n]+', ' ', t).strip()

def rows(f, label, n):
    t = rd(f); t = t[t.index(r'\label{%s}' % label):]
    t = t[:min(i for i in (t.find(r'\end{tabularx}'), t.find(r'\end{tabular}'), t.find(r'\end{longtable}')) if i > 0)]
    out = []
    for r in re.split(r'\\\\(?:\[[^\]]*\])?', t):
        r = re.sub(r'\\(?:midrule|toprule|bottomrule|endhead|endfirsthead|endfoot|endlastfoot|addlinespace(?:\[[^\]]*\])?)', '', r).strip()
        c = [x.strip() for x in re.split(r'(?<!\\)&', r)]
        if len(c) == n and r'\tabhd' not in r and r'\multicolumn' not in r: out.append(c)
    return out
def num(s):
    s = clean(s).replace('\u00a0', '').replace(',', ''); m = re.fullmatch(r'([\d.]+)([BM]?)', s); assert m, s
    return round(float(m[1]) * (0.001 if m[2] == 'M' else 1), 6)

D = {}
# --- catalog, Supplementary Table S2
cat = []
for c in rows('supplement/supp_landscape.tex', 'tab:supp_catalog', 9):
    x = [clean(v) for v in c]
    size = re.sub(r'\$?\^\{\\ddagger\}\$?', '', c[3]).split('/')  # stored, or stored/activated where the two differ
    unit = re.search(r'\\,[BM]', size[-1])[0]; size = [num(s if unit in s else s.strip() + unit) for s in size]
    cat.append(dict(name=x[0], dev=x[1], date=x[2], stored=size[0], active=size[-1],
                    arch=x[4], ctx=x[5], lang=x[6], tokens=x[7], license=x[8]))
assert len(cat) == 48, len(cat); D['catalog'] = cat
# --- envelope inputs, Supplementary Table S4
D['fit'] = []
for c in rows('supplement/supp_framework.tex', 'tab:supp_inputs', 9):
    L, k, d = (int(v) for v in c[3].split('/'))
    F, K, FK, T = (float(v) for v in c[4:8]); K_att = 2 * L * k * d * 4096 * 2 / 1e9
    D['fit'].append(dict(name=c[0], stored=float(c[1]), active=float(c[2]), L=L, nkv=k, dh=d, F=F, K=K, T=T, state=round(max(0, K - K_att), 3) if L < 10 else 0))
main = rows('sections/03_framework.tex', 'tab:application', 12)
D['fitTable'] = [dict(name=clean(c[0]), bounds=[None if clean(v) in ('–', '') else float(clean(v)) for v in c[7:]]) for c in main]
for x in D['fit']:  # bytes read per token, recovered from the published RTX 4090 bound (1008 GB/s), which has more digits than T
    b = next(y['bounds'][4] for y in D['fitTable'] if y['name'] == x['name']); assert abs(1008 / b - x['T']) < 0.01; x['T'] = round(1008 / b, 5)
assert [x['name'] for x in D['fit']] and len(D['fit']) == len(D['fitTable']) == 8
# --- tokens per sentence, Supplementary Table S20
D['langs'] = [dict(name=clean(c[0]), t=[float(v) for v in c[1:]]) for c in rows('supplement/supp_trust.tex', 'tab:supp_tokens', 7) if 'Vocab' not in c[0]]
D['tokenizers'] = [dict(name=n, vocab=v) for n, v in zip(['TinyLlama 1.1B', 'SmolLM2 1.7B', 'Llama 3.2 1B', 'Qwen3 0.6B', 'Phi-4 mini', 'Gemma 4 E2B'],
    [int(v.strip().replace(',', '')) for c in rows('supplement/supp_trust.tex', 'tab:supp_tokens', 7) if 'Vocab' in c[0] for v in c[1:]])]
# --- frontier, Figure 16 / Supplementary Table S16
D['sizes'] = [0.5, 1.5, 3, 7, 14, 32, 72]; D['frontier'] = []
for c in rows('supplement/supp_eval.tex', 'supp:tab_threshold', 10):
    v = [None if 'not' in clean(x) or clean(x) in ('–', 'n.r.') else float(clean(x)) for x in c[1:8]]
    D['frontier'].append(dict(task=clean(c[0]), v=v, at90=clean(c[8])))
# --- network table, Table 10 (used to test the site's port of the model)
D['netTable'] = [dict(name=clean(c[0]), v=[float(clean(x).replace(',', '')) for x in c[1:]]) for c in rows('sections/06a_communication.tex', 'tab:network', 14)]
# --- paradigms, Table 11
# Formulas the page cannot typeset are worded here, keyed by the LaTeX, so a changed formula stops the script.
WORDS = {r'$\max_{c}\sum_{i\in c}T_i$': 'The longest chain of dependent subtasks', r'$T_1+n\,T_{\mathrm{round}}$': 'The first token, then the time of each round',
         r'$T_{\mathrm{loc}}+T_L$': 'Local rewriting and merging, plus the large model', r'$T_S$ or $T_L$; training is offline': 'That of the model that answers; training is offline'}
def latency(x): return WORDS[x] if '\\' in x or ' or ' in x else x
D['paradigms'] = [dict(zip(('name', 'exchange', 'signal', 'latencyTex', 'quality', 'risk'), [clean(x) if i != 3 else latency(x) for i, x in enumerate(c)])) for c in rows('sections/07_collaboration.tex', 'tab:collab_paradigms', 6)]
# --- open problems, Table 18
D['problems'] = [dict(n=int(c[0]), q=clean(c[1]), why=clean(c[2])) for c in rows('sections/11_synthesis.tex', 'tab:openproblems', 4)]
assert len(D['problems']) == 12 and len(D['paradigms']) == 6
D['works'] = int(re.search(r'corpusTotal\}\{(\d+)', rd('corpus_counts.tex'))[1])
OUT.write_text('/* Generated by tools/build_data.py from the LaTeX source. Do not edit by hand. */\nwindow.SLM = ' + json.dumps(D, ensure_ascii=False, indent=1) + ';\n')
print({k: len(v) if hasattr(v, '__len__') else v for k, v in D.items()})
