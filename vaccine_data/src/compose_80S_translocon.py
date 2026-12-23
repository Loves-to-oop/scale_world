"""Composite: human 60S-Sec61-TRAP-OST-A-nascent GRP94 (9N9J, 60S only) + human 40S subunit and
mRNA from 6Y0G (classical PRE elongating 80S), superposed on 28S rRNA phosphates. 6Y0G tRNAs dropped
(9N9J carries its own P/E tRNAs). Chains from 6Y0G are renamed with suffix 'x'."""
import gemmi, numpy as np
a = gemmi.read_structure('cif/9N9J.cif.gz'); a.remove_hydrogens(); b = gemmi.read_structure('cif/6Y0G.cif.gz'); b.remove_hydrogens()
def P(ch): return {r.seqid.num: r['P'][0].pos for r in ch if r.find_atom('P', '*')}
pa, pb = P(a[0]['L5']), P(b[0]['L5'])
common = sorted(set(pa) & set(pb))
sup = gemmi.superpose_positions([pa[i] for i in common], [pb[i] for i in common])
print('28S P atoms', len(common), 'rmsd', round(sup.rmsd, 2))
# iterative outlier rejection (the 60S/40S may differ in rotation state; we only need 60S frame)
d = np.array([sup.transform.apply(pb[i]).dist(pa[i]) for i in common])
keep = [c for c, x in zip(common, d) if x < 3.0]
sup = gemmi.superpose_positions([pa[i] for i in keep], [pb[i] for i in keep])
print('core P atoms', len(keep), 'rmsd', round(sup.rmsd, 2))
m = a[0]
for ch in b[0]:
    if ch.name.startswith('S') or ch.name == 'A4':
        c = ch.clone(); c.name = ch.name + 'x'
        for r in c:
            for at in r: at.pos = gemmi.Position(sup.transform.apply(at.pos))
        m.add_chain(c)
a.setup_entities()
a.make_mmcif_document().write_file('cif/composite_80S_Sec61_TRAP_OSTA_9N9J_6Y0G.cif')
print('chains', len(m), 'atoms', m.count_atom_sites())
