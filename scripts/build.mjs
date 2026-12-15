// Pack the authored plates. Model-only text is never interpreted as HTML or JS.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {project} from './project.mjs';
const local=p=>new URL('../'+p,import.meta.url),read=p=>readFile(local(p),'utf8');
export const safeModel=x=>JSON.stringify(x).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
export async function build(){
 const models=[];for(const name of ['showcase','batch','handoff']){const m=JSON.parse(await read('examples/models/'+name+'.json'));m.projection=project(m);models.push(m);}
 const slots={'/*@STYLE@*/':[await read('assets/graph.css'),await read('assets/navigator.css')].join('\n'),'@MODELS@':safeModel(models),'/*@CAMERA@*/':[await read('assets/camera.js'),await read('assets/navigator.js')].join('\n'),'/*@RENDERER@*/':[await read('examples/showcase-layout.js'),await read('examples/batch.js')].join('\n')};
 const html=await read('assets/plate.html');for(const key of Object.keys(slots))if(html.split(key).length!==2)throw Error('Expected one template slot '+key);
 return html.replace(/\/\*@(?:STYLE|CAMERA|RENDERER)@\*\/|@MODELS@/g,k=>slots[k]);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const output=process.argv[2]||fileURLToPath(local('examples/batch.html'));await writeFile(output,await build());console.log('Built '+output);}
