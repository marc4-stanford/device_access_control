"""Register the Device Access Control admin panel."""
from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.components import frontend
from homeassistant.components.panel_custom import async_register_panel as _register_panel

from .const import DOMAIN, PANEL_URL, PANEL_TITLE, PANEL_ICON


async def async_register_panel(hass: HomeAssistant) -> None:
    """Register the admin panel."""
    await _register_panel(
        hass,
        webcomponent_name="device-access-control-panel",
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        frontend_url_path=PANEL_URL,
        module_url="/local/device_access_control/panel.mjs",
        embed_iframe=False,
        require_admin=True,
    )


async def async_unregister_panel(hass: HomeAssistant) -> None:
    """Unregister the admin panel."""
    try:
        frontend.async_remove_panel(hass, PANEL_URL)
    except Exception:
        pass
