"""Services for Device Access Control."""
from __future__ import annotations

import logging
import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import config_validation as cv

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
from .access_control import async_save_rules

_LOGGER = logging.getLogger(__name__)

SERVICE_SET_RULE = "set_rule"
SERVICE_DELETE_RULE = "delete_rule"
SERVICE_CLEAR_USER_RULES = "clear_user_rules"

SET_RULE_SCHEMA = vol.Schema({
    vol.Required("user_id"): cv.string,
    vol.Required("scope_type"): vol.In([SCOPE_ENTITY, SCOPE_DOMAIN, SCOPE_AREA, SCOPE_DEVICE, SCOPE_LABEL]),
    vol.Required("scope_value"): cv.string,
    vol.Required("action"): vol.In([ACTION_ALLOW, ACTION_DENY, ACTION_READONLY]),
    vol.Optional("rule_id"): cv.string,
    vol.Optional("name"): cv.string,
})

DELETE_RULE_SCHEMA = vol.Schema({
    vol.Required("rule_id"): cv.string,
})

CLEAR_USER_SCHEMA = vol.Schema({
    vol.Required("user_id"): cv.string,
})


async def async_setup_services(hass: HomeAssistant) -> None:
    """Register Device Access Control services."""

    async def handle_set_rule(call: ServiceCall) -> None:
        import uuid
        rules = dict(hass.data[DOMAIN].get("rules", {}))
        default_policy = hass.data[DOMAIN].get("default_policy", "allow")

        rule_id = call.data.get("rule_id") or str(uuid.uuid4())
        rules[rule_id] = {
            "rule_id": rule_id,
            "user_id": call.data["user_id"],
            "scope_type": call.data["scope_type"],
            "scope_value": call.data["scope_value"],
            "action": call.data["action"],
            "name": call.data.get("name", ""),
        }
        await async_save_rules(hass, rules, default_policy)
        _LOGGER.info("Rule %s set via service call", rule_id)

    async def handle_delete_rule(call: ServiceCall) -> None:
        rules = dict(hass.data[DOMAIN].get("rules", {}))
        default_policy = hass.data[DOMAIN].get("default_policy", "allow")
        rule_id = call.data["rule_id"]

        if rule_id in rules:
            del rules[rule_id]
            await async_save_rules(hass, rules, default_policy)
            _LOGGER.info("Rule %s deleted via service call", rule_id)
        else:
            _LOGGER.warning("Rule %s not found", rule_id)

    async def handle_clear_user_rules(call: ServiceCall) -> None:
        user_id = call.data["user_id"]
        rules = {
            k: v for k, v in hass.data[DOMAIN].get("rules", {}).items()
            if v.get("user_id") != user_id
        }
        default_policy = hass.data[DOMAIN].get("default_policy", "allow")
        await async_save_rules(hass, rules, default_policy)
        _LOGGER.info("All rules cleared for user %s", user_id)

    hass.services.async_register(DOMAIN, SERVICE_SET_RULE, handle_set_rule, schema=SET_RULE_SCHEMA)
    hass.services.async_register(DOMAIN, SERVICE_DELETE_RULE, handle_delete_rule, schema=DELETE_RULE_SCHEMA)
    hass.services.async_register(DOMAIN, SERVICE_CLEAR_USER_RULES, handle_clear_user_rules, schema=CLEAR_USER_SCHEMA)
