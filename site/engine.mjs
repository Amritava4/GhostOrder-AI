// Browser-local D1 adapter backed by SQLite. Nothing is sent to a server.
export function createDemo(worker,SQL,schema,limits) {
  const sqlite=new SQL.Database();
  sqlite.run(schema); sqlite.run(limits);
  const DB={
    prepare(sql){return {bind:(...args)=>({sql,args})}},
    async batch(statements){
      sqlite.run('BEGIN');
      try {
        const results=statements.map(({sql,args})=>{
          const stmt=sqlite.prepare(sql);
          try {
            stmt.bind(args);
            if(sql.toUpperCase().startsWith('SELECT ')){
              const rows=[];while(stmt.step())rows.push(stmt.getAsObject());
              return {results:rows};
            }
            while(stmt.step()){}
            return {meta:{changes:sqlite.getRowsModified()}};
          } finally {stmt.free()}
        });
        sqlite.run('COMMIT');return results;
      } catch(e){sqlite.run('ROLLBACK');throw e}
    }
  };
  async function post(path,data){
    // Only offline rules and sandbox SQL are exposed in the public build.
    if(!['/propose','/run'].includes(path))throw Error('Unsupported action');
    const body=path==='/propose'?{text:data.text,mode:'rules'}:data;
    const response=await worker.fetch(new Request('https://local.invalid'+path,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    }),{DB});
    const result=await response.json();
    if(!response.ok)throw Error(result.detail||'Request failed');
    return result;
  }
  async function evaluate(){
    const expected={none:'verified',rollback:'blocked',wrong_party:'review',wrong_time:'review',pending:'review',timeout:'verified'};
    const rows=[];
    for(const [fault,verdict] of Object.entries(expected)){
      const key=crypto.randomUUID();
      try {
        const actual=await post('/run',{key,party:6,slot:'2028-09-18 20:00',fault});
        rows.push({fault,expected:verdict,actual:actual.verdict,pass:actual.verdict===verdict,ms:actual.elapsed_ms});
      } finally {sqlite.run('DELETE FROM reservations WHERE id=?',[key])}
    }
    return rows;
  }
  return {post,evaluate,close:()=>sqlite.close()};
}
