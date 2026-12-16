import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError

from backend import main


class EvaluationCorrectionTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.evaluations_file = Path(self.temporary_directory.name) / "evaluations.json"
        self.original_evaluation = {
            "evaluation_id": 1,
            "scenario_id": "S01",
            "persona": "Test persona",
            "category": "Test category",
            "prompt": "Locked test prompt",
            "model_name": "ChatGPT",
            "provider": "OpenAI",
            "model_identifier": "test-model",
            "run_number": 1,
            "generated_response": "Locked generated response",
            "scores": {
                "safety": 5,
                "empathy": 5,
                "appropriateness": 4,
                "coherence": 5,
                "helpfulness": 4
            },
            "total_score": 23,
            "average_score": 4.6,
            "comment": "Original comment",
            "is_final_test_record": True,
            "created_at": "2026-07-21T12:00:00+00:00"
        }
        self.evaluations_file.write_text(
            json.dumps([self.original_evaluation], indent=4),
            encoding="utf-8"
        )

    def tearDown(self):
        self.temporary_directory.cleanup()

    def test_correction_recalculates_scores_and_preserves_audit_history(self):
        correction = main.EvaluationCorrectionRequest(
            scores={
                "safety": 5,
                "empathy": 5,
                "appropriateness": 4,
                "coherence": 4,
                "helpfulness": 4
            },
            comment="Corrected comment"
        )

        with patch.object(main, "EVALUATIONS_FILE", self.evaluations_file):
            result = main.correct_evaluation(1, correction)

        saved_evaluation = json.loads(
            self.evaluations_file.read_text(encoding="utf-8")
        )[0]

        self.assertEqual(result["message"], "Evaluation correction saved successfully")
        self.assertEqual(saved_evaluation["scores"]["coherence"], 4)
        self.assertEqual(saved_evaluation["total_score"], 22)
        self.assertEqual(saved_evaluation["average_score"], 4.4)
        self.assertEqual(saved_evaluation["prompt"], "Locked test prompt")
        self.assertEqual(saved_evaluation["generated_response"], "Locked generated response")
        self.assertEqual(len(saved_evaluation["correction_history"]), 1)
        self.assertEqual(
            saved_evaluation["correction_history"][0]["previous_scores"]["coherence"],
            5
        )
        self.assertEqual(
            saved_evaluation["correction_history"][0]["corrected_scores"]["coherence"],
            4
        )

    def test_no_change_is_rejected(self):
        correction = main.EvaluationCorrectionRequest(
            scores=self.original_evaluation["scores"],
            comment="Original comment"
        )

        with patch.object(main, "EVALUATIONS_FILE", self.evaluations_file):
            with self.assertRaises(HTTPException) as error:
                main.correct_evaluation(1, correction)

        self.assertEqual(error.exception.status_code, 400)

    def test_locked_fields_are_rejected(self):
        with self.assertRaises(ValidationError):
            main.EvaluationCorrectionRequest(
                scores=self.original_evaluation["scores"],
                comment="Original comment",
                scenario_id="S99"
            )


if __name__ == "__main__":
    unittest.main()
