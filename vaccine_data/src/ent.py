import json, urllib.request, sys
ids=sys.argv[1].split(",")
q='''{entries(entry_ids:%s){rcsb_id citation{title journal_abbrev year pdbx_database_id_DOI rcsb_is_primary} polymer_entities{rcsb_polymer_entity{pdbx_description} rcsb_entity_source_organism{scientific_name} rcsb_polymer_entity_container_identifiers{auth_asym_ids} entity_poly{rcsb_sample_sequence_length}}}}'''%json.dumps(ids)
r=urllib.request.urlopen(urllib.request.Request("https://data.rcsb.org/graphql",data=json.dumps({"query":q}).encode(),headers={"Content-Type":"application/json"}))
for e in json.load(r)["data"]["entries"]:
    c=[x for x in e["citation"] if x["rcsb_is_primary"]=="Y"]
    print("==",e["rcsb_id"], c[0]["title"] if c else "", c[0]["journal_abbrev"] if c else "", c[0]["year"] if c else "", c[0]["pdbx_database_id_DOI"] if c else "")
    if len(sys.argv)>2:
        for p in e["polymer_entities"]:
            o=",".join((x["scientific_name"] or "?") for x in (p["rcsb_entity_source_organism"] or []))
            print("   ",p["rcsb_polymer_entity"]["pdbx_description"][:50],"|",o,"|",",".join(p["rcsb_polymer_entity_container_identifiers"]["auth_asym_ids"])[:40],"|",p["entity_poly"]["rcsb_sample_sequence_length"])
