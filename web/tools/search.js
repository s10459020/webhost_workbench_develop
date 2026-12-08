// Frontend-only tool: reuse the verified text read, no additional backend operation.
export const searchTool={id:'text-search',requires:['fs.read_text']};
export function searchText(text,query,limit=100){
  if(typeof text!=='string'||typeof query!=='string'||!query.trim())return {matches:[],truncated:false};
  const needle=query.toLowerCase(),matches=[];let truncated=false;
  for(const [index,line] of text.split(/\r\n|\n|\r/).entries()){
    if(!line.toLowerCase().includes(needle))continue;
    if(matches.length>=limit){truncated=true;break;}
    matches.push({line:index+1,text:line});
  }
  return {matches,truncated};
}
