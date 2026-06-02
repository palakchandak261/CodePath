"""
SM-2 Spaced Repetition Algorithm
Python implementation
"""

from datetime import datetime, timedelta
from typing import Dict

MIN_EF = 1.3
INITIAL_EF = 2.5


def calculate_quality(correct: bool, time_spent: float, expected_time: float = 60.0,
                       used_hint: bool = False) -> int:
    """Calculate quality score (0-5) from review performance."""
    if not correct:
        return 0 if time_spent < 5 else 1

    quality = 5
    if used_hint:
        quality -= 1

    ratio = time_spent / max(expected_time, 1)
    if ratio > 3.0:
        quality -= 2
    elif ratio > 2.0:
        quality -= 1

    return max(0, min(5, quality))


def update_sm2(current: Dict, quality: int) -> Dict:
    """
    Update SM-2 state after a review.
    current: {easeFactor, interval, repetitions}
    quality: 0-5
    """
    ef = current.get('easeFactor', INITIAL_EF)
    interval = current.get('interval', 1)
    reps = current.get('repetitions', 0)

    if quality >= 3:
        if reps == 0:
            interval = 1
        elif reps == 1:
            interval = 6
        else:
            interval = round(interval * ef)
        reps += 1
    else:
        reps = 0
        interval = 1

    # Update EF
    ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    ef = max(MIN_EF, ef)

    next_review = datetime.now() + timedelta(days=interval)

    return {
        "easeFactor": round(ef, 3),
        "interval": interval,
        "repetitions": reps,
        "nextReviewDate": next_review.isoformat(),
        "lastReviewDate": datetime.now().isoformat(),
        "lastQuality": quality,
    }
