"""Graft experimentally-modelled N-glycan stubs onto the BNT162b2-encoded spike (7L7K, no glycans
modelled) by local superposition of the Asn +-6 residue window from other spike entries.
Per glycosylated Asn, the source with the most sugar residues (that superposes with CA rmsd<1.5 A) wins.
Output: cif/7L7K_glycans_grafted.cif (PDB-derived, CC0 inputs)."""
import gemmi, numpy as np, json
SUG = set("NAG MAN BMA FUC GAL SIA NDG".split())
def load(p):
    st = gemmi.read_structure(p); st.setup_entities(); st.remove_hydrogens(); return st
tgt = load('cif/7L7K.cif.gz'); tm = tgt[0]
sources = {k: load(f'cif/{k}.cif.gz') for k in ('6XR8', '7KRQ', '6VSB', '6VXX')}
def ca_map(chain):
    return {r.seqid.num: r for r in chain if r.find_atom('CA', '*')}
def glycan_trees(model):
    """{(chain, asn_num): [residues...]} via NeighborSearch connectivity from Asn ND2."""
    ns = gemmi.NeighborSearch(model, model.cell if False else gemmi.UnitCell(), 5).populate()
    out = {}
    sug = [(ch, r) for ch in model for r in ch if r.name in SUG]
    # build graph among sugars + link to ASN ND2 (C1-ND2 ~1.45 A, C1-O ~1.45)
    allres = [(ch.name, r) for ch, r in sug]
    def close(r1, r2, cut=2.0):
        for a in r1:
            for b in r2:
                if a.pos.dist(b.pos) < cut: return True
        return False
    for ch in model:
        sres = [r for r in ch if r.name in SUG]
        # also sugars may be on separate chains (6XR8 puts glycans on own chains)
        pass
    # generic: assign each sugar to nearest ASN ND2 via tree growth
    asns = [(ch.name, r) for ch in model for r in ch if r.name == 'ASN' and r.find_atom('ND2', '*')]
    roots = {}
    for cn, r in allres:
        c1 = r.find_atom('C1', '*')
        if not c1: continue
        for an, a in asns:
            if a['ND2'][0].pos.dist(c1.pos) < 2.2:
                roots[(an, a.seqid.num)] = [r]
    assigned = {id(x[0]) for x in roots.values()}
    changed = True
    while changed:
        changed = False
        for cn, r in allres:
            if id(r) in assigned: continue
            for k, lst in roots.items():
                if any(close(r, q) for q in lst):
                    lst.append(r); assigned.add(id(r)); changed = True; break
    return roots
report = {}
src_trees = {k: glycan_trees(s[0]) for k, s in sources.items()}
for k, t in src_trees.items():
    print(k, 'glycosylated Asn', len(t), 'sugars', sum(len(v) for v in t.values()))
# find protein chain for each source chain name
newchains = []
for tch in tm:
    tca = ca_map(tch)
    sites = sorted({n for trees in src_trees.values() for (c, n) in trees})
    gch = gemmi.Chain(tch.name + 'g')
    for n in sites:
        if n not in tca: continue
        best = None
        for k, trees in src_trees.items():
            sm = sources[k][0]
            for (c, num), resl in trees.items():
                if num != n: continue
                sca = ca_map(sm[c])
                win = [i for i in range(n - 6, n + 7) if i in tca and i in sca]
                if len(win) < 8: continue
                P = [tca[i]['CA'][0].pos for i in win]; Q = [sca[i]['CA'][0].pos for i in win]
                sup = gemmi.superpose_positions(P, Q)
                if sup.rmsd > 1.5: continue
                # clash check vs target protein after transform
                cand = (len(resl), -sup.rmsd, k, c, resl, sup)
                if best is None or cand[:2] > best[:2]: best = cand
        if best is None: continue
        nsug, _, k, c, resl, sup = best
        for r in resl:
            rr = r.clone()
            for a in rr: a.pos = gemmi.Position(sup.transform.apply(a.pos))
            rr.het_flag = 'H'
            gch.add_residue(rr)
        report[f'{tch.name}:N{n}'] = dict(source=k, source_chain=c, sugars=nsug, rmsd=round(sup.rmsd, 2))
    newchains.append(gch)
for g in newchains: tm.add_chain(g)
tgt.setup_entities()
doc = tgt.make_mmcif_document(); doc.write_file('cif/7L7K_glycans_grafted.cif')
json.dump(report, open('cif/7L7K_glycans_grafted.json', 'w'), indent=1)
print('sites grafted', len(report), 'sugar residues', sum(v['sugars'] for v in report.values()))
print(sorted({int(k.split(':N')[1]) for k in report}))
