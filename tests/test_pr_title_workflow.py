import os
import subprocess
import unittest
from pathlib import Path

WORKFLOW = Path(__file__).resolve().parents[1] / ".github/workflows/pr-title.yml"


class PullRequestTitleTest(unittest.TestCase):
    def test_title_validation(self):
        workflow = WORKFLOW.read_text()
        script = workflow.split("        run: |\n", 1)[1]
        script = "\n".join(line[10:] for line in script.splitlines())
        cases = {
            "feat: add a chart": True,
            "fix(dashboard): correct totals": True,
            "feat!: remove legacy API": True,
            "fix(api)!: change output": True,
            "Fix: uppercase type": False,
            "feat(): empty scope": False,
            "feat(scope name): spaces": False,
            "feat: ": False,
            "feat:   ": False,
            "feat:no space": False,
            "feat: valid\nsecond line": False,
            "feat: $(exit 17)": True,
            "$(exit 17): injected": False,
        }
        for title, expected in cases.items():
            with self.subTest(title=title):
                result = subprocess.run(
                    ["bash", "-e", "-c", script],
                    check=False,
                    env={**os.environ, "PR_TITLE": title},
                    capture_output=True,
                    text=True,
                )
                self.assertEqual(result.returncode == 0, expected, result.stderr)
                self.assertNotEqual(result.returncode, 17)


if __name__ == "__main__":
    unittest.main()
