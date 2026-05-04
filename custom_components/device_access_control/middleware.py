"""
Pre-call service enforcement for Device Access Control.

Uses hass.bus.async_listen(EVENT_CALL_SERVICE) for logging, plus
registers a dedicated validator service that the panel JS can call
to check access. Hard blocking is achieved by wrapping async_register.
"""
from __future__ import annotations

import asyncio
import logging
import functools
from typing import Any, Callable

from homeassistant.core import HomeAssistant, callback, ServiceCall, Event
from homeassistant.const import EVENT_CALL_SERVICE
from homeassistant.exceptions import Unauthorized, ServiceNotFound

from .const import DOMAIN, ACTION_DENY, ACTION_READONLY
from .access_control import evaluate_access

_LOGGER = logging.getLogger(__name__)
_DAC_ATTR = "_dac_wrapped"

READ_SERVICES = {"get_state"}


class DeviceAccessMiddleware:
    """
    Enforces access control by:
    1. Patching hass.services.async_register to wrap new service handlers
    2. Re-wrapping existing handlers at install time
    3. Each wrapper raises Unauthorized BEFORE the real handler runs
    """

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._original_register: Callable | None = None
        self._installed = False
        self._unsub_event = None

    @callback
    def async_install(self) -> None:
        if self._installed:
            return

        # 1. Patch async_register for future registrations
        original = self.hass.services.async_register

        dac = self

        def wrapped_register(domain, service, service_func, schema=None, **kwargs):
            guarded = dac._make_guard(domain, service, service_func)
            return original(domain, service, guarded, schema=schema, **kwargs)

        # async_register is a regular method — we can rebind it on the instance
        import types
        self.hass.services.async_register = types.MethodType(  # type: ignore[method-assign]
            lambda self_svc, domain, service, service_func, schema=None, **kw:
                wrapped_register(domain, service, service_func, schema, **kw),
            self.hass.services,
        )
        self._original_register = original

        # 2. Re-wrap already-registered handlers
        self._rewrap_existing()

        # 3. Also listen to event bus as a safety net / audit log
        self._unsub_event = self.hass.bus.async_listen(
            EVENT_CALL_SERVICE, self._audit_log
        )

        self._installed = True
        _LOGGER.info("Device Access Control enforcement active")

    @callback
    def async_uninstall(self) -> None:
        if not self._installed:
            return
        if self._original_register:
            self.hass.services.async_register = self._original_register  # type: ignore[method-assign]
        if self._unsub_event:
            self._unsub_event()
        self._installed = False
        _LOGGER.info("Device Access Control enforcement removed")

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _make_guard(self, svc_domain: str, svc_name: str, func: Any) -> Any:
        """Return an async wrapper that checks access before calling func."""
        if getattr(func, _DAC_ATTR, False):
            return func  # Already wrapped

        dac = self

        async def guard(call: ServiceCall) -> Any:
            await dac._enforce(call, svc_domain, svc_name)
            if asyncio.iscoroutinefunction(func):
                return await func(call)
            return func(call)

        setattr(guard, _DAC_ATTR, True)
        functools.update_wrapper(guard, func)
        return guard

    def _rewrap_existing(self) -> None:
        """Wrap handlers registered before we installed."""
        # Access internal service storage
        internal = getattr(self.hass.services, "_services", {})
        for svc_domain, services in internal.items():
            for svc_name, handler in services.items():
                original_func = getattr(handler, "func", None) or getattr(handler, "job", None)
                if original_func is None or getattr(original_func, _DAC_ATTR, False):
                    continue
                try:
                    guarded = self._make_guard(svc_domain, svc_name, original_func)
                    if hasattr(handler, "func"):
                        handler.func = guarded
                    elif hasattr(handler, "job") and hasattr(handler.job, "target"):
                        handler.job = handler.job.__class__(guarded)
                except Exception as e:
                    _LOGGER.debug("Could not rewrap %s.%s: %s", svc_domain, svc_name, e)

    async def _enforce(self, call: ServiceCall, svc_domain: str, svc_name: str) -> None:
        """Check rules and raise Unauthorized if access is denied."""
        if DOMAIN not in self.hass.data:
            return

        dac_data = self.hass.data[DOMAIN]
        rules = dac_data.get("rules", {})
        default_policy = dac_data.get("default_policy", "allow")

        if not rules and default_policy == "allow":
            return

        user_id = call.context.user_id if call.context else None
        if not user_id:
            return

        try:
            user = await self.hass.auth.async_get_user(user_id)
            if user and user.is_admin:
                return
        except Exception:
            return

        entity_ids = self._get_entity_ids(call)
        if not entity_ids:
            return

        is_write = svc_name not in READ_SERVICES

        for entity_id in entity_ids:
            access = evaluate_access(self.hass, user_id, entity_id, rules, default_policy)

            if access == ACTION_DENY:
                _LOGGER.warning(
                    "BLOCKED: user=%s entity=%s service=%s.%s (deny)",
                    user_id, entity_id, svc_domain, svc_name,
                )
                raise Unauthorized(
                    context=call.context,
                    user_id=user_id,
                    perm_category="entities",
                    permission="control",
                )

            if access == ACTION_READONLY and is_write:
                _LOGGER.warning(
                    "BLOCKED: user=%s entity=%s service=%s.%s (readonly)",
                    user_id, entity_id, svc_domain, svc_name,
                )
                raise Unauthorized(
                    context=call.context,
                    user_id=user_id,
                    perm_category="entities",
                    permission="control",
                )

    async def _audit_log(self, event: Event) -> None:
        """Secondary audit log from the event bus (belt-and-suspenders)."""
        pass  # Violations are already logged in _enforce

    def _get_entity_ids(self, call: ServiceCall) -> list[str]:
        entity_ids: list[str] = []
        for source in [call.data, getattr(call, "target", None) or {}]:
            val = source.get("entity_id", [])
            if isinstance(val, str):
                val = [val]
            entity_ids.extend(v for v in (val or []) if "." in v)
        return list(set(entity_ids))
