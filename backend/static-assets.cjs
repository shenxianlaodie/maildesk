 'use strict';
const fs=require('node:fs'),{createHash}=require('node:crypto'),{gzipSync}=require('node:zlib');const cache=new Map();
function acceptsGzip(header=''){return String(header).split(',').some(part=>{const [name,...params]=part.trim().split(';');return name.toLowerCase()==='gzip'&&!params.some(p=>/^q\s*=\s*0(?:\.0*)?$/i.test(p.trim()));});}
function serve(req,res,filename){
 if(!/\.(js|css)$/.test(filename)){res.end(fs.readFileSync(filename));return;}
 let entry=cache.get(filename);if(!entry){const raw=fs.readFileSync(filename);entry={raw,gzip:gzipSync(raw),hash:createHash('sha256').update(raw).digest('hex')};cache.set(filename,entry);}
 const gzip=acceptsGzip(req.headers['accept-encoding']),etag='"'+entry.hash+(gzip?'-gzip':'')+'"';res.setHeader('Cache-Control','private, no-cache');res.setHeader('Vary','Accept-Encoding');res.setHeader('ETag',etag);if(gzip)res.setHeader('Content-Encoding','gzip');if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return;}const body=gzip?entry.gzip:entry.raw;res.setHeader('Content-Length',body.length);res.end(body);
}
module.exports={serve,acceptsGzip};
