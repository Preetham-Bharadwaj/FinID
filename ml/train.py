"""Trains FinID's demo repayment model and saves it as JSON for the backend.

There is no real repayment data yet, so this script MAKES UP the borrowers and
their outcomes. The model only learns the assumptions written in
make_demo_borrowers(). Its test results say nothing about real people.

Run from the repository root:
    python ml/train.py
"""

import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

VERSION = "demo-synthetic-1"
SEED = 7
BORROWERS = 6000
OUTPUT = Path(__file__).resolve().parent.parent / "backend" / "config" / "repayment-model.json"

# name, unit, lowest and highest value the model is trained on
FEATURES = [
    ("incomeVariation", "standard deviation / average of monthly income", 0.0, 0.8),
    ("onTimeShare", "share of settled bills paid on time, 0 to 1", 0.0, 1.0),
    ("workDaysPerMonth", "average days worked in active months", 1.0, 30.0),
    ("rating", "latest customer rating, 1 to 5", 1.0, 5.0),
    ("tenureMonths", "months since work started", 0.0, 120.0),
]


def make_demo_borrowers(rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    """Made-up borrowers. Label 1 means every instalment of a 12 month loan was repaid on time."""
    features = np.column_stack(
        [
            np.clip(rng.gamma(2.2, 0.09, BORROWERS), 0.0, 0.8),
            rng.beta(6, 1.4, BORROWERS),
            np.clip(rng.normal(19, 5, BORROWERS), 1, 30),
            np.clip(rng.normal(4.3, 0.4, BORROWERS), 1, 5),
            np.clip(rng.gamma(2.0, 14, BORROWERS), 0, 120),
        ]
    )
    variation, on_time, days, rating, tenure = features.T
    # Our assumption, not a finding: steadier income, paid bills, more work days,
    # better ratings and longer history make repayment more likely.
    log_odds = (
        0.9
        - 3.5 * (variation - 0.2)
        + 3.0 * (on_time - 0.8)
        + 0.05 * (days - 19)
        + 0.6 * (rating - 4.3)
        + 0.012 * (tenure - 28)
    )
    repaid = rng.random(BORROWERS) < 1 / (1 + np.exp(-log_odds))
    return features, repaid.astype(int)


def main() -> None:
    rng = np.random.default_rng(SEED)
    features, repaid = make_demo_borrowers(rng)
    x_train, x_test, y_train, y_test = train_test_split(
        features, repaid, test_size=0.25, random_state=SEED, stratify=repaid
    )
    model = make_pipeline(StandardScaler(), LogisticRegression())
    model.fit(x_train, y_train)
    predicted = model.predict_proba(x_test)[:, 1]

    scaler = model.named_steps["standardscaler"]
    regression = model.named_steps["logisticregression"]
    samples = x_test[:5]
    artifact = {
        "version": VERSION,
        "type": "logistic_regression",
        "trainingData": "synthetic",
        "target": "All instalments of a 12 month loan repaid on time (made-up outcomes)",
        "intercept": float(regression.intercept_[0]),
        "features": [
            {
                "name": name,
                "unit": unit,
                "min": low,
                "max": high,
                "mean": float(scaler.mean_[i]),
                "scale": float(scaler.scale_[i]),
                "coefficient": float(regression.coef_[0][i]),
            }
            for i, (name, unit, low, high) in enumerate(FEATURES)
        ],
        "testResultsOnMadeUpData": {
            "borrowers": len(y_test),
            "repaidShare": round(float(y_test.mean()), 3),
            "rocAuc": round(float(roc_auc_score(y_test, predicted)), 3),
            "brierScore": round(float(brier_score_loss(y_test, predicted)), 3),
        },
        # The backend's tests check that it gets the same answers as scikit-learn.
        "examples": [
            {
                "input": {name: float(row[i]) for i, (name, *_) in enumerate(FEATURES)},
                "probability": float(probability),
            }
            for row, probability in zip(samples, model.predict_proba(samples)[:, 1], strict=True)
        ],
    }
    OUTPUT.write_text(json.dumps(artifact, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {OUTPUT.name}:", artifact["testResultsOnMadeUpData"])


if __name__ == "__main__":
    main()
