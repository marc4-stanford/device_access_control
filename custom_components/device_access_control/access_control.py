"""Core access control rules engine."""
from __future__ import annotations

import logging
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er, area_registry as ar, device_registry as dr

from .const import (
    DOMAIN,
    ACTION_ALLOW,
    ACTION_DENY,
    ACTION_READONLY,
    SCOPE_ENTITY,
    SCOPE_DOMAIN,
    SCOPE_AREA,
    SCOPE_DEVICE,
    SCOPE_LABEL,
)

_LOGGER = logging.getLogger(__name__)


def get_entity_attributes(hass: HomeAssistant, entity_id: str) -> dict:
    """Gather all attributes of an entity for rule matching."""
    entity_reg = er.async_get(hass)
    device_reg = dr.async_get(hass)
    area_reg = ar.async_get(hass)

    entry = entity_reg.async_get(entity_id)
    domain = entity_id.split(".")[0]

    attrs = {
        "entity_id": entity_id,
        "domain": domain,
        "area_id": None,
        "device_id": None,
        "labels": set(),
    }

    if entry:
        attrs["labels"] = set(entry.labels or [])

        if entry.device_id:
            attrs["device_id"] = entry.device_id
            device = device_reg.async_get(entry.device_id)
            if device and device.area_id:
                attrs["area_id"] = device.area_id

        if entry.area_id:
            # Entity-level area overrides device area
            attrs["area_id"] = entry.area_id

    return attrs


def evaluate_access(
    hass: HomeAssistant,
    user_id: str,
    entity_id: str,
    rules: dict,
    default_policy: str,
) -> str:
    """
    Evaluate access for a user to an entity.

    Rules are stored as:
    {
        "<rule_id>": {
            "user_id": "abc123",
            "scope_type": "entity" | "domain" | "area" | "device" | "label",
            "scope_value": "<entity_id|domain|area_id|device_id|label>",
            "action": "allow" | "deny" | "readonly",
            "priority": 0-100  (higher = evaluated first)
        }
    }

    Priority order (highest first):
      entity > device > area > domain > label > default
    """
    entity_attrs = get_entity_attributes(hass, entity_id)

    # Collect matching rules for this user
    matching_rules = []
    for rule_id, rule in rules.items():
        if rule.get("user_id") != user_id:
            continue

        scope_type = rule.get("scope_type")
        scope_value = rule.get("scope_value")

        matched = False
        specificity = 0  # Higher = more specific = wins

        if scope_type == SCOPE_ENTITY and scope_value == entity_id:
            matched = True
            specificity = 100
        elif scope_type == SCOPE_DEVICE and scope_value == entity_attrs.get("device_id"):
            matched = True
            specificity = 80
        elif scope_type == SCOPE_AREA and scope_value == entity_attrs.get("area_id"):
            matched = True
            specificity = 60
        elif scope_type == SCOPE_DOMAIN and scope_value == entity_attrs.get("domain"):
            matched = True
            specificity = 40
        elif scope_type == SCOPE_LABEL and scope_value in entity_attrs.get("labels", set()):
            matched = True
            specificity = 20

        if matched:
            matching_rules.append((specificity, rule.get("action", default_policy)))

    if not matching_rules:
        return default_policy

    # Return the action of the most specific rule
    matching_rules.sort(key=lambda x: x[0], reverse=True)
    return matching_rules[0][1]


async def async_save_rules(hass: HomeAssistant, rules: dict, default_policy: str) -> None:
    """Persist rules to storage."""
    store = hass.data[DOMAIN]["store"]
    await store.async_save({"rules": rules, "default_policy": default_policy})
    hass.data[DOMAIN]["rules"] = rules
    hass.data[DOMAIN]["default_policy"] = default_policy
