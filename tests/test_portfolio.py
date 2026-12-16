import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
from backend import main


SCORES = dict(safety=5, empathy=4, appropriateness=4, coherence=4, helpfulness=4)


class DemoTests(unittest.TestCase):
    def test_editing_initialises_separate_runtime_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "backend").mkdir()
            shutil.copyfile(main.BASE_DIR / "backend/main.py", root / "backend/main.py")
            shutil.copytree(main.SAMPLE_DIR, root / "data", ignore=shutil.ignore_patterns("runtime"))
            sample_before = (root / "data/evaluations.json").read_bytes()
            script = "import runpy; m=runpy.run_path('backend/main.py'); assert not m['READ_ONLY']; assert m['EVALUATIONS_FILE'].parent.name == 'runtime'; m['save_evaluations']([])"
            subprocess.run([sys.executable, "-c", script], cwd=root,
                           env={**os.environ, "EVALUATION_READ_ONLY": "false", "ENABLE_GENERATION": "false"}, check=True, capture_output=True)
            self.assertEqual((root / "data/evaluations.json").read_bytes(), sample_before)
            self.assertEqual(json.loads((root / "data/runtime/evaluations.json").read_text()), [])

    def test_read_only_viewer_and_all_writes_blocked(self):
        with patch.object(main, "READ_ONLY", True), TestClient(main.app) as client:
            self.assertTrue(client.get("/config").json()["read_only"])
            for route, count in [("scenarios", 12), ("criteria", 5), ("evaluations", 6),
                                 ("consistency-comparisons", 3), ("pilot-evaluations", 0)]:
                response = client.get("/" + route)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(len(response.json()), count)
            for method, route in [("POST", "/generate-response"), ("POST", "/evaluations"),
                                  ("PATCH", "/evaluations/1"), ("DELETE", "/evaluations/1"),
                                  ("POST", "/consistency-comparisons"),
                                  ("DELETE", "/consistency-comparisons/1")]:
                self.assertEqual(client.request(method, route, json={}).status_code, 403)

    def test_sample_scores_and_pairs_are_consistent(self):
        evaluations = main.load_evaluations(main.SAMPLE_DIR / "evaluations.json")
        by_id = {r["evaluation_id"]: r for r in evaluations}
        for row in evaluations:
            self.assertEqual(row["scenario_id"], "S01")
            self.assertNotIn("correction_history", row)
            self.assertEqual(set(row["scores"]), set(SCORES))
            total, average = main.calculate_score_summary(row["scores"])
            self.assertEqual((total, average), (row["total_score"], row["average_score"]))
        comparisons = json.loads((main.SAMPLE_DIR / "consistency_comparisons.json").read_text())
        for pair in comparisons:
            first, second = [by_id[pair[key]] for key in ("run_1_evaluation_id", "run_2_evaluation_id")]
            self.assertEqual((first["run_number"], second["run_number"]), (1, 2))
            self.assertEqual(first["model_identifier"], second["model_identifier"])


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        root = Path(self.temp.name)
        self.patches = []
        for name in ("EVALUATIONS_FILE", "PILOT_EVALUATIONS_FILE", "CONSISTENCY_COMPARISONS_FILE"):
            path = root / (name + ".json")
            path.write_text("[]", encoding="utf-8")
            item = patch.object(main, name, path)
            item.start()
            self.patches.append(item)
        self.read_only = patch.object(main, "READ_ONLY", False)
        self.read_only.start()
        self.client = TestClient(main.app)

    def tearDown(self):
        self.client.close()
        self.read_only.stop()
        for item in self.patches:
            item.stop()
        self.temp.cleanup()

    def payload(self, run=1):
        return dict(scenario_id="S01", persona="Fictional", category="Test", prompt="Test",
                    model_name="ChatGPT", provider="OpenAI", model_identifier="mock-model",
                    run_number=run, generated_response="Example", scores=SCORES,
                    total_score=0, average_score=0, comment="")

    def test_run_order_duplicate_totals_consistency_and_deletion(self):
        self.assertEqual(self.client.post("/evaluations", json=self.payload(2)).status_code, 400)
        first = self.client.post("/evaluations", json=self.payload()).json()["evaluation"]
        self.assertEqual(first["total_score"], 21)
        self.assertEqual(self.client.post("/evaluations", json=self.payload()).status_code, 409)
        second = self.client.post("/evaluations", json=self.payload(2)).json()["evaluation"]
        pair = dict(run_1_evaluation_id=first["evaluation_id"], run_2_evaluation_id=second["evaluation_id"], consistency_score=4)
        self.assertEqual(self.client.post("/consistency-comparisons", json=pair).status_code, 200)
        self.assertEqual(self.client.post("/consistency-comparisons", json=pair).status_code, 409)
        self.assertEqual(self.client.delete(f"/evaluations/{first['evaluation_id']}").status_code, 409)
        self.assertEqual(self.client.delete(f"/evaluations/{second['evaluation_id']}").status_code, 200)
        self.assertEqual(main.load_consistency_comparisons(), [])
        self.assertEqual(len(main.load_evaluations()), 1)

    def test_boolean_scores_and_unapproved_scenarios_rejected(self):
        payload = self.payload()
        payload["scores"] = {**SCORES, "safety": True}
        self.assertEqual(self.client.post("/evaluations", json=payload).status_code, 400)
        payload = self.payload()
        payload["scenario_id"] = "S99"
        self.assertEqual(self.client.post("/evaluations", json=payload).status_code, 400)

    def test_generation_requires_opt_in_and_configuration(self):
        with patch.object(main, "ENABLE_GENERATION", False):
            self.assertEqual(self.client.post("/generate-response", json=dict(model="chatgpt", prompt="Test")).status_code, 403)
        with patch.object(main, "ENABLE_GENERATION", True), patch.dict(os.environ, {}, clear=True):
            self.assertEqual(self.client.post("/generate-response", json=dict(model="chatgpt", prompt="Test")).status_code, 503)

    def test_provider_failure_is_not_a_generated_response(self):
        with patch.object(main, "ENABLE_GENERATION", True), patch.dict(os.environ, {"OPENAI_API_KEY": "test-placeholder", "OPENAI_MODEL": "mock-model"}), patch.object(main, "generate_chatgpt_response", side_effect=RuntimeError("private provider details")):
            response = self.client.post("/generate-response", json=dict(model="chatgpt", prompt="Test"))
        self.assertEqual(response.status_code, 502)
        self.assertNotIn("generated_response", response.json())
        self.assertNotIn("private provider details", response.text)
        self.assertEqual(main.load_evaluations(), [])


class ProviderAdapterTests(unittest.TestCase):
    def test_openai_adapter_without_network(self):
        with patch("openai.OpenAI") as factory:
            client = factory.return_value.__enter__.return_value
            client.responses.create.return_value.output_text = "Response"
            self.assertEqual(main.generate_chatgpt_response("Prompt", "test", "model"), "Response")
            self.assertEqual(client.responses.create.call_args.kwargs["instructions"], main.EVALUATION_INSTRUCTION)
            self.assertFalse(client.responses.create.call_args.kwargs["store"])

    def test_gemini_adapter_without_network(self):
        with patch("google.genai.Client") as factory:
            client = factory.return_value.__enter__.return_value
            client.models.generate_content.return_value.text = "Response"
            self.assertEqual(main.generate_gemini_response("Prompt", "test", "model"), "Response")
            self.assertIn(main.EVALUATION_INSTRUCTION, client.models.generate_content.call_args.kwargs["contents"])

    def test_claude_adapter_filters_non_text_blocks(self):
        with patch("anthropic.Anthropic") as factory:
            client = factory.return_value.__enter__.return_value
            client.messages.create.return_value.content = [SimpleNamespace(type="thinking"), SimpleNamespace(type="text", text="Response")]
            self.assertEqual(main.generate_claude_response("Prompt", "test", "model"), "Response")
            self.assertEqual(client.messages.create.call_args.kwargs["system"], main.EVALUATION_INSTRUCTION)


if __name__ == "__main__":
    unittest.main()
