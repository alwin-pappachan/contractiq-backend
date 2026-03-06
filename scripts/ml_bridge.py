import json
import os
import sys

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ML_DIR = os.path.join(ROOT_DIR, "ml")

sys.path.append(ML_DIR)

from ml_modules import ProjectCostPredictor, ExpenseAnomalyDetector  # noqa: E402


def main():
    if len(sys.argv) < 2:
        raise ValueError("Missing mode argument: predict-cost or detect-anomaly")

    mode = sys.argv[1]
    payload = json.loads(sys.stdin.read() or "{}")

    if mode == "predict-cost":
        predictor = ProjectCostPredictor(os.path.join(ML_DIR, "cost_prediction_model.pkl"))
        predicted_cost = predictor.predict(payload)
        print(json.dumps({"predicted_cost": predicted_cost}))
        return

    if mode == "detect-anomaly":
        detector = ExpenseAnomalyDetector(os.path.join(ML_DIR, "anomaly_detection_model.pkl"))
        status = detector.detect(payload)
        score = detector.get_anomaly_score(payload)
        print(json.dumps({"status": status, "anomaly_score": score}))
        return

    raise ValueError("Unsupported mode")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        sys.exit(1)
