// Shared lazy source for the catalogue and its geographic view.
let pending;
export function loadCatalog(){
  if(pending)return pending;
  pending=(async()=>{
    if('DecompressionStream' in globalThis){
      const r=await fetch('data/catalog.json.gz');
      if(r.ok){
        const blob=await r.blob();
        const sig=new Uint8Array(await blob.slice(0,2).arrayBuffer());
        if(sig[0]===31&&sig[1]===139)return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).json();
        return JSON.parse(await blob.text());
      }
    }
    const r=await fetch('data/catalog.json');if(!r.ok)throw new Error(`Catalogue unavailable (${r.status}).`);return r.json();
  })().catch(e=>{pending=undefined;throw e});return pending;
}
