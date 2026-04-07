"""HTTP Proxy forwarding logic with Mock interception."""
import json
import re
import time
import fnmatch
from datetime import datetime
from typing import Optional, Tuple
from sqlmodel import Session, select
from models import RequestLog, MockRule, MockVersion
from database import get_session


def match_url_pattern(pattern: str, url: str, match_type: str) -> bool:
    """Match a URL against a pattern using the specified match type."""
    # Strip query params for matching
    url_path = url.split("?")[0]
    pattern_path = pattern.split("?")[0]

    if match_type == "exact":
        return url_path == pattern_path or url == pattern
    elif match_type == "wildcard":
        return fnmatch.fnmatch(url_path, pattern_path) or fnmatch.fnmatch(url, pattern)
    elif match_type == "regex":
        try:
            return bool(re.search(pattern, url))
        except re.error:
            return False
    return False


def check_condition_match(rule: MockRule, request_headers: dict, request_body: Optional[str]) -> bool:
    """Check if conditional mock criteria are met."""
    if not rule.condition_field_type or not rule.condition_field_key or not rule.condition_field_value:
        return True  # No condition = always match

    if rule.condition_field_type == "header":
        value = request_headers.get(rule.condition_field_key, "")
        return value == rule.condition_field_value
    elif rule.condition_field_type == "body":
        if not request_body:
            return False
        try:
            body_data = json.loads(request_body)
            value = body_data.get(rule.condition_field_key, "")
            return str(value) == rule.condition_field_value
        except (json.JSONDecodeError, AttributeError):
            return False
    return True


def find_matching_mock(
    session: Session, user_id: int, method: str, url: str,
    request_headers: dict, request_body: Optional[str]
) -> Optional[Tuple[MockRule, MockVersion]]:
    """Find the first active mock rule that matches this request."""
    rules = session.exec(
        select(MockRule).where(MockRule.user_id == user_id, MockRule.is_active == True)
    ).all()

    for rule in rules:
        # Check method match
        if rule.method and rule.method.upper() != method.upper():
            continue

        # Check URL pattern match
        if not match_url_pattern(rule.url_pattern, url, rule.match_type):
            continue

        # Check condition
        if not check_condition_match(rule, request_headers, request_body):
            continue

        # Find the selected mock version
        version = session.exec(
            select(MockVersion).where(
                MockVersion.rule_id == rule.id,
                MockVersion.is_selected == True
            )
        ).first()

        if not version:
            # Fallback to the latest version
            version = session.exec(
                select(MockVersion).where(MockVersion.rule_id == rule.id)
                .order_by(MockVersion.created_at.desc())
            ).first()

        if version:
            return rule, version

    return None
