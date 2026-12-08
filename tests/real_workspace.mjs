import fs from 'node:fs';
import {Client} from '../app/client.mjs';
import {exerciseWorkspace} from './workspace_cases.mjs';
const defs=JSON.parse(fs.readFileSync(new URL('../spec/schemas.json',import.meta.url))).$defs;
const catalog=JSON.parse(fs.readFileSync(new URL('../spec/operations.json',import.meta.url)));
const c=new Client(new URL('api.php',process.argv[2]),defs,catalog);
console.log(JSON.stringify(await exerciseWorkspace(c,{complete:true,readState:'available',provenance:'real'})));
