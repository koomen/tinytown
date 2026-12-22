"""Committed records: no machine-specific paths and no render provenance.

Run with: .venv/bin/python -B -m unittest tests.unit.test_records -v
"""
import re
import subprocess
import unittest

from tinytown.paths import ROOT
from tinytown.state import without_root


class RecordsTest(unittest.TestCase):
    def test_without_root_makes_nested_paths_relative(self):
        record = {'paths': ['/home/someone/town/data/a.json', '/elsewhere/b.json'],
                  'note': 'see /home/someone/town/runs/x and y', 'count': 2, 'none': None}
        self.assertEqual(without_root(record, '/home/someone/town'),
                         {'paths': ['data/a.json', '/elsewhere/b.json'], 'note': 'see runs/x and y',
                          'count': 2, 'none': None})
        self.assertEqual(record['paths'][0], '/home/someone/town/data/a.json', 'input is left alone')

    def test_committed_data_names_no_home_directory_or_render_record(self):
        listed = subprocess.run(['git', 'ls-files', '-z', '--', 'data', 'sites'], cwd=ROOT, capture_output=True)
        if listed.returncode:
            self.skipTest('not a git checkout')
        names = [n for n in listed.stdout.decode().split('\0') if n]
        self.assertFalse([n for n in names if '/renders/' in n])
        home = re.compile(r'/(?:Users|home)/[^/\s"]+/')
        self.assertFalse([n for n in names if n.endswith(('.json', '.md')) and (ROOT / n).is_file()
                          and home.search((ROOT / n).read_text())])


if __name__ == '__main__':
    unittest.main()
