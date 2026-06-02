"""
Item Response Theory (IRT) — 3-Parameter Logistic Model
Python implementation (mirrors the Node.js version for cross-validation)
"""

import math
from typing import List, Dict, Optional, Set

THETA_MIN = -3.0
THETA_MAX = 3.0


def probability(theta: float, a: float, b: float, c: float) -> float:
    """3PL probability of correct response."""
    return c + (1 - c) / (1 + math.exp(-a * (theta - b)))


def item_information(theta: float, a: float, b: float, c: float) -> float:
    """Fisher information function for a single item."""
    p = probability(theta, a, b, c)
    q = 1 - p
    if p <= 1e-9 or q <= 1e-9:
        return 0.0
    p_star = (p - c) / (1 - c)
    return (a ** 2 * q * p_star ** 2) / p


def standard_error(theta: float, items: List[Dict]) -> float:
    """Standard error of theta estimate."""
    total_info = sum(item_information(theta, i['a'], i['b'], i['c']) for i in items)
    return 1 / math.sqrt(total_info) if total_info > 0 else 999.0


def estimate_theta(responses: List[Dict], initial_theta: float = 0.0) -> float:
    """
    Maximum Likelihood Estimation using Newton-Raphson iteration.
    responses: [{"a": float, "b": float, "c": float, "correct": bool}]
    """
    if not responses:
        return initial_theta

    all_correct = all(r['correct'] for r in responses)
    all_wrong = all(not r['correct'] for r in responses)

    if all_correct:
        return min(initial_theta + 1.0, THETA_MAX)
    if all_wrong:
        return max(initial_theta - 1.0, THETA_MIN)

    theta = initial_theta
    max_iter = 50
    tol = 0.001

    for _ in range(max_iter):
        gradient = 0.0
        hessian = 0.0

        for r in responses:
            a, b, c = r['a'], r['b'], r['c']
            p = probability(theta, a, b, c)
            q = 1 - p

            if abs(p) < 1e-9 or abs(q) < 1e-9:
                continue

            p_star = (p - c) / (1 - c)
            dp = a * p_star * q

            observed = 1 if r['correct'] else 0
            gradient += dp * (observed - p) / (p * q)
            hessian -= (dp ** 2) / (p * q)

        if abs(hessian) < 1e-9:
            break

        delta = -gradient / hessian
        theta += delta
        theta = max(THETA_MIN, min(THETA_MAX, theta))

        if abs(delta) < tol:
            break

    return theta


def select_next_item(theta: float, items: List[Dict], used_ids: Set[str]) -> Optional[Dict]:
    """Select next item by maximum information at current theta."""
    best_item = None
    best_info = -float('inf')

    concept_counts = {}
    for item in items:
        if item['id'] in used_ids:
            cid = item.get('conceptId', '')
            concept_counts[cid] = concept_counts.get(cid, 0) + 1

    for item in items:
        if item['id'] in used_ids:
            continue

        cid = item.get('conceptId', '')
        if concept_counts.get(cid, 0) >= 2:
            continue

        info = item_information(theta, item['a'], item['b'], item['c'])
        if info > best_info:
            best_info = info
            best_item = item

    return best_item


def should_stop(theta: float, items: List[Dict], max_questions: int, target_se: float = 0.3) -> Dict:
    """Check termination criteria."""
    if len(items) >= max_questions:
        return {"stop": True, "reason": "max_questions", "se": standard_error(theta, items)}

    se = standard_error(theta, items)
    if se < target_se:
        return {"stop": True, "reason": "converged", "se": se}

    return {"stop": False, "se": se}


def theta_to_mastery(theta: float) -> float:
    """Convert theta to mastery score [0, 1]."""
    return 1 / (1 + math.exp(-theta))


def theta_to_level(theta: float) -> str:
    """Convert theta to mastery level label."""
    if theta >= 1.5:
        return "mastered"
    if theta >= 0.5:
        return "proficient"
    if theta >= -0.5:
        return "learning"
    if theta >= -1.5:
        return "introduced"
    return "not_started"
