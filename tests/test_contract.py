import json, pathlib, unittest
from jsonschema import Draft202012Validator, ValidationError
ROOT=pathlib.Path(__file__).resolve().parents[1]
SCHEMA=json.loads((ROOT/'spec/schemas.json').read_text())
CATALOG=json.loads((ROOT/'spec/operations.json').read_text())
def validator(name): return Draft202012Validator({'$schema':SCHEMA['$schema'],'$defs':SCHEMA['$defs'],'$ref':'#/$defs/'+name})
class ContractTests(unittest.TestCase):
    def test_valid_schema(self): Draft202012Validator.check_schema(SCHEMA)
    def test_unique_operations_and_resolvable_payloads(self):
        ops=CATALOG['operations']; self.assertEqual(len({(o['id'],o['version']) for o in ops}),len(ops))
        for o in ops:
            validator('operation').validate(o)
            for field in ('input','output'): self.assertIn(o[field],SCHEMA['$defs'])
    def test_reference_slice(self): self.assertEqual(CATALOG['status'],'implemented-reference-slice')
    def test_unknown_observation(self): validator('observation').validate(dict(item='capacity',kind='unknown',source='not measured',context='c1',observedAt='2026-12-09',reason='not measured'))
    def test_manifest_completeness_required(self):
        with self.assertRaises(ValidationError):validator('manifest').validate(dict(source='a',context='c',entries=[],continuation=None))
    def test_unknown_provenance_rejected(self):
        with self.assertRaises(ValidationError):validator('instance').validate(dict(instance='a',context='c',build='b',contract='r11-preview',provenance='assumed'))
    def test_evidence_identity_required(self):
        with self.assertRaises(ValidationError):validator('evidenceKey').validate(dict(instance='a',context='c',build='b',operation='r',operationVersion='1',source='s',scope='a',provenance='real'))
    def test_no_absolute_path_semantics_promised(self):
        # Opaque relativeId shape only; semantic confinement is an adapter acceptance criterion.
        validator('resource').validate(dict(source='workspace',relativeId='a.txt'))
    def test_development_tests_do_not_load_history(self):
        for p in (ROOT/'core').glob('*.mjs'): self.assertNotIn('history/',p.read_text())
if __name__=='__main__':unittest.main()
