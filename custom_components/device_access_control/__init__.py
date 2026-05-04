"""Device Access Control - Restrict HA entity access per user."""
from __future__ import annotations

import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store

from .const import DOMAIN, STORAGE_KEY, STORAGE_VERSION
from .panel import async_register_panel, async_unregister_panel
from .websocket_api import async_setup_websocket_api
from .service import async_setup_services
from .middleware import DeviceAccessMiddleware

_LOGGER = logging.getLogger(__name__)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up the Device Access Control component."""
    hass.data.setdefault(DOMAIN, {})
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Device Access Control from a config entry."""
    store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
    data = await store.async_load() or {"rules": {}, "default_policy": "allow"}

    hass.data[DOMAIN] = {
        "store": store,
        "rules": data.get("rules", {}),
        "default_policy": data.get("default_policy", "allow"),
        "entry_id": entry.entry_id,
    }

    # Register the admin panel
    await async_register_panel(hass)

    # Register WebSocket API
    async_setup_websocket_api(hass)

    # Register services
    await async_setup_services(hass)

    # Install access middleware
    middleware = DeviceAccessMiddleware(hass)
    hass.data[DOMAIN]["middleware"] = middleware
    middleware.async_install()

    _LOGGER.info("Device Access Control integration loaded")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    middleware = hass.data[DOMAIN].get("middleware")
    if middleware:
        middleware.async_uninstall()

    await async_unregister_panel(hass)

    hass.data.pop(DOMAIN, None)
    return True
