"""WebSocket API for Device Access Control."""
from __future__ import annotations

import uuid
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er, area_registry as ar, device_registry as dr

from .const import (
    DOMAIN,
    WS_GET_RULES,
    WS_SET_RULE,
    WS_DELETE_RULE,
    WS_GET_USERS,
    WS_GET_ENTITIES,
    WS_SET_DEFAULT_POLICY,
    WS_GET_CONFIG,
    WS_CHECK_ACCESS,
    SCOPE_ENTITY,
    SCOPE_DOMAIN,
    SCOPE_AREA,
    SCOPE_DEVICE,
    SCOPE_LABEL,
    ACTION_ALLOW,
    ACTION_DENY,
    ACTION_READONLY,
)
from .access_control import async_save_rules, evaluate_access

_LOGGER = logging.getLogger(__name__)


@callback
def async_setup_websocket_api(hass: HomeAssistant) -> None:
    """Register WebSocket commands."""

    @websocket_api.require_admin
    @websocket_api.websocket_command({vol.Required("type"): WS_GET_CONFIG})
    @callback
    def ws_get_config(hass, connection, msg):
        rules = hass.data[DOMAIN].get("rules", {})
        default_policy = hass.data[DOMAIN].get("default_policy", "allow")
        connection.send_result(msg["id"], {
            "rules": rules,
            "default_policy": default_policy,
        })

    @websocket_api.require_admin
    @websocket_api.websocket_command({vol.Required("type"): WS_GET_RULES})
    @callback
    def ws_get_rules(hass, connection, msg):
        rules = hass.data[DOMAIN].get("rules", {})
        connection.send_result(msg["id"], {"rules": rules})

    @websocket_api.require_admin
    @websocket_api.websocket_command({
        vol.Required("type"): WS_SET_RULE,
        vol.Required("user_id"): str,
        vol.Required("scope_type"): vol.In([SCOPE_ENTITY, SCOPE_DOMAIN, SCOPE_AREA, SCOPE_DEVICE, SCOPE_LABEL]),
        vol.Required("scope_value"): str,
        vol.Required("action"): vol.In([ACTION_ALLOW, ACTION_DENY, ACTION_READONLY]),
        vol.Optional("rule_id"): str,
        vol.Optional("name"): str,
    })
    @websocket_api.async_response
    async def ws_set_rule(hass, connection, msg):
        rules = dict(hass.data[DOMAIN].get("rules", {}))
        default_policy = hass.data[DOMAIN].get("default_policy", "allow")

        rule_id = msg.get("rule_id") or str(uuid.uuid4())
        rules[rule_id] = {
            "rule_id": rule_id,
            "user_id": msg["user_id"],
            "scope_type": msg["scope_type"],
            "scope_value": msg["scope_value"],
            "action": msg["action"],
            "name": msg.get("name", ""),
        }

        await async_save_rules(hass, rules, default_policy)
        connection.send_result(msg["id"], {"rule_id": rule_id, "rule": rules[rule_id]})

    @websocket_api.require_admin
    @websocket_api.websocket_command({
        vol.Required("type"): WS_DELETE_RULE,
        vol.Required("rule_id"): str,
    })
    @websocket_api.async_response
    async def ws_delete_rule(hass, connection, msg):
        rules = dict(hass.data[DOMAIN].get("rules", {}))
        default_policy = hass.data[DOMAIN].get("default_policy", "allow")

        rule_id = msg["rule_id"]
        if rule_id in rules:
            del rules[rule_id]
            await async_save_rules(hass, rules, default_policy)
            connection.send_result(msg["id"], {"deleted": rule_id})
        else:
            connection.send_error(msg["id"], "not_found", f"Rule {rule_id} not found")

    @websocket_api.require_admin
    @websocket_api.websocket_command({vol.Required("type"): WS_GET_USERS})
    @websocket_api.async_response
    async def ws_get_users(hass, connection, msg):
        users = await hass.auth.async_get_users()
        user_list = [
            {
                "id": u.id,
                "name": u.name,
                "is_admin": u.is_admin,
                "is_active": u.is_active,
                "system_generated": u.system_generated,
            }
            for u in users
            if not u.system_generated
        ]
        connection.send_result(msg["id"], {"users": user_list})

    @websocket_api.require_admin
    @websocket_api.websocket_command({vol.Required("type"): WS_GET_ENTITIES})
    @callback
    def ws_get_entities(hass, connection, msg):
        entity_reg = er.async_get(hass)
        area_reg = ar.async_get(hass)
        device_reg = dr.async_get(hass)

        entities = []
        for entry in entity_reg.entities.values():
            area_id = entry.area_id
            if not area_id and entry.device_id:
                dev = device_reg.async_get(entry.device_id)
                if dev:
                    area_id = dev.area_id

            area_name = None
            if area_id:
                area = area_reg.async_get_area(area_id)
                if area:
                    area_name = area.name

            state = hass.states.get(entry.entity_id)
            entities.append({
                "entity_id": entry.entity_id,
                "name": entry.name or (state.attributes.get("friendly_name") if state else None) or entry.entity_id,
                "domain": entry.domain,
                "device_id": entry.device_id,
                "area_id": area_id,
                "area_name": area_name,
                "platform": entry.platform,
                "labels": list(entry.labels or []),
            })

        # Collect domains, areas, devices for scope options
        domains = sorted(set(e["domain"] for e in entities))
        areas = [
            {"id": a.id, "name": a.name}
            for a in area_reg.async_list_areas()
        ]
        devices = [
            {
                "id": d.id,
                "name": d.name_by_user or d.name or d.id,
                "area_id": d.area_id,
            }
            for d in device_reg.devices.values()
        ]

        connection.send_result(msg["id"], {
            "entities": entities,
            "domains": domains,
            "areas": areas,
            "devices": devices,
        })

    @websocket_api.require_admin
    @websocket_api.websocket_command({
        vol.Required("type"): WS_SET_DEFAULT_POLICY,
        vol.Required("policy"): vol.In([ACTION_ALLOW, ACTION_DENY, ACTION_READONLY]),
    })
    @websocket_api.async_response
    async def ws_set_default_policy(hass, connection, msg):
        rules = hass.data[DOMAIN].get("rules", {})
        await async_save_rules(hass, rules, msg["policy"])
        connection.send_result(msg["id"], {"default_policy": msg["policy"]})

    @websocket_api.require_admin
    @websocket_api.websocket_command({
        vol.Required("type"): WS_CHECK_ACCESS,
        vol.Required("user_id"): str,
        vol.Required("entity_id"): str,
    })
    @callback
    def ws_check_access(hass, connection, msg):
        rules = hass.data[DOMAIN].get("rules", {})
        default_policy = hass.data[DOMAIN].get("default_policy", "allow")
        access = evaluate_access(hass, msg["user_id"], msg["entity_id"], rules, default_policy)
        connection.send_result(msg["id"], {"access": access})

    # Register all commands
    for cmd in [
        ws_get_config, ws_get_rules, ws_set_rule, ws_delete_rule,
        ws_get_users, ws_get_entities, ws_set_default_policy, ws_check_access,
    ]:
        websocket_api.async_register_command(hass, cmd)
