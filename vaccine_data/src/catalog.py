import json, urllib.request, glob, os, gemmi
ids=sorted({os.path.basename(f).split('.')[0] for f in glob.glob('cif/*.cif.gz') if 'assembly' not in f})
q='''{entries(entry_ids:%s){rcsb_id struct{title} exptl{method} rcsb_entry_info{resolution_combined deposited_atom_count deposited_polymer_entity_instance_count} rcsb_accession_info{initial_release_date} citation{title journal_abbrev year journal_volume page_first pdbx_database_id_DOI rcsb_authors rcsb_is_primary} polymer_entities{rcsb_entity_source_organism{scientific_name}}}}'''%json.dumps(ids)
r=urllib.request.urlopen(urllib.request.Request("https://data.rcsb.org/graphql",data=json.dumps({"query":q}).encode(),headers={"Content-Type":"application/json"}))
out=[]
for e in json.load(r)["data"]["entries"]:
    i=e["rcsb_id"]; st=gemmi.read_structure(f'cif/{i}.cif.gz'); m=st[0]
    nat=sum(1 for ch in m for res in ch for a in res); nh=sum(1 for ch in m for res in ch for a in res if a.element.name=='H')
    glyc=sum(1 for ch in m for res in ch if res.name in ('NAG','MAN','BMA','FUC','GAL','SIA','NDG','A2G','BGC','GLC'))
    c=[x for x in e["citation"] if x["rcsb_is_primary"]=="Y"]; c=c[0] if c else e["citation"][0]
    au=c["rcsb_authors"] or []
    orgs=sorted({(o["scientific_name"] or "?") for p in e["polymer_entities"] for o in (p["rcsb_entity_source_organism"] or [])})
    out.append(dict(id=i,title=e["struct"]["title"],method=e["exptl"][0]["method"],resolution=(e["rcsb_entry_info"]["resolution_combined"] or [None])[0],
      chains=len(m), chain_ids=[ch.name for ch in m][:200], atoms_file=nat, hydrogens=nh, glycan_residues=glyc,
      organisms=orgs, released=e["rcsb_accession_info"]["initial_release_date"][:10],
      citation=f'{au[0] if au else "?"}{" et al." if len(au)>1 else ""} ({c["year"]}) {c["title"]} {c["journal_abbrev"]} {c["journal_volume"] or ""}:{c["page_first"] or ""}', doi=c["pdbx_database_id_DOI"],
      file=f'/tmp/research/mrna/structures/cif/{i}.cif.gz', size_MB=round(os.path.getsize(f'cif/{i}.cif.gz')/1e6,2)))
json.dump(out,open('catalog.json','w'),indent=1)
for o in out: print(o['id'],o['method'][:5],o['resolution'],o['chains'],o['atoms_file'],o['glycan_residues'],o['size_MB'],'|',o['citation'][:120],o['doi'])
