"""Middleware to intercept and enforce access control on service calls."""
from __future__ import annotations

import logging

from homeassistant.core import HomeAssistant, callback, Event
from homeassistant.const import EVENT_CALL_SERVICE

from .const import DOMAIN, ACTION_DENY, ACTION_READONLY
from .access_control import evaluate_access

_LOGGER = logging.getLogger(__name__)

READ_SERVICES = {"get_state"}


class DeviceAccessMiddleware:
    """Listens to call_service events and logs access violations.

    Important limitation: EVENT_CALL_SERVICE fires after the service is
    already queued, so this approach logs violations rather than hard-blocking
    them. For hard enforcement, use HA's built-in user permission system
    (Settings -> People -> Permissions) alongside this integration.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._unsub = None

    @callback
    def async_install(self) -> None:
        """Register the call_service event listener."""
        if self._unsub is not None:
            return
        self._unsub = self.hass.bus.async_listen(
            EVENT_CALL_SERVICE, self._async_handle_call_service
        )
        _LOGGER.debug("Device Access Control listener installed")

    @callback
    def async_uninstall(self) -> None:
        """Remove the event listener."""
        if self._unsub:
            self._unsub()
            self._unsub = None
            _LOGGER.debug("Device Access Control listener removed")

    async def _async_handle_call_service(self, event: Event) -> None:
        """Handle a call_service event and log access violations."""
        if DOMAIN not in self.hass.data:
            return

        dac_data = self.hass.data[DOMAIN]
        rules = dac_data.get("rules", {})
        default_policy = dac_data.get("default_policy", "allow")

        if not rules and default_policy == "allow":
            return

        user_id = event.context.user_id if event.context else None
        if not user_id:
            return

        try:
            user = await self.hass.auth.async_get_user(user_id)
            if user and user.is_admin:
                return
        except Exception:
            return

        domain = event.data.get("domain", "")
        service = event.data.get("service", "")
        service_data = event.data.get("service_data") or {}
        entity_ids = self._extract_entity_ids(service_data)

        if not entity_ids:
            return

        is_write = service not in READ_SERVICES

        for entity_id in entity_ids:
            access = evaluate_access(
                self.hass, user_id, entity_id, rules, default_policy
            )
            if access == ACTION_DENY:
                _LOGGER.warning(
                    "ACCESS VIOLATION -- user %s called %s.%s on denied entity %s",
                    user_id, domain, service, entity_id,
                )
            elif access == ACTION_READONLY and is_write:
                _LOGGER.warning(
                    "ACCESS VIOLATION -- user %s attempted write via %s.%s on "
                    "read-only entity %s",
                    user_id, domain, service, entity_id,
                )

    def _extract_entity_ids(self, service_data: dict) -> list[str]:
        """Extract entity IDs from service data."""
        val = service_data.get("entity_id", [])
        if isinstance(val, str):
            val = [val]
        return [e for e in (val or []) if "." in e]
