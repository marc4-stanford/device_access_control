"""Constants for Device Access Control."""

DOMAIN = "device_access_control"
STORAGE_KEY = "device_access_control"
STORAGE_VERSION = 1

PANEL_URL = "device-access-control"
PANEL_TITLE = "Device Access Control"
PANEL_ICON = "mdi:shield-account"

# Rule actions
ACTION_ALLOW = "allow"
ACTION_DENY = "deny"
ACTION_READONLY = "readonly"  # Can see state, cannot call services

# Rule scope types
SCOPE_ENTITY = "entity"
SCOPE_DOMAIN = "domain"
SCOPE_AREA = "area"
SCOPE_DEVICE = "device"
SCOPE_LABEL = "label"

# WebSocket commands
WS_GET_RULES = "device_access_control/get_rules"
WS_SET_RULE = "device_access_control/set_rule"
WS_DELETE_RULE = "device_access_control/delete_rule"
WS_GET_USERS = "device_access_control/get_users"
WS_GET_ENTITIES = "device_access_control/get_entities"
WS_SET_DEFAULT_POLICY = "device_access_control/set_default_policy"
WS_GET_CONFIG = "device_access_control/get_config"
WS_CHECK_ACCESS = "device_access_control/check_access"
