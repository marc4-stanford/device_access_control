# Device Access Control for Home Assistant

Restrict which Home Assistant users can **view or control** specific entities, devices, areas, and domains — all managed from a built-in admin panel.

---

## Features

- **Per-user rules** — define allow / deny / read-only access for any user
- **Multiple scope types** — target a single entity, an entire domain (e.g. all `light.*`), a room/area, a specific device, or a label
- **Specificity-based priority** — more specific rules win (entity > device > area > domain > label)
- **Default policy** — set a global fallback (allow all, deny all, or read-only for all)
- **Admin exempt** — admins always bypass rules
- **Admin panel** — manage everything from a dedicated sidebar panel (no YAML editing required)
- **HA Services** — automate rule changes via `device_access_control.set_rule` / `delete_rule`

---

## Installation

### Via HACS (recommended)

1. In HACS → Integrations → ⋮ → Custom repositories
2. Add: `https://github.com/your-repo/ha-device-access-control` (type: Integration)
3. Search "Device Access Control" → Install
4. Restart Home Assistant

### Manual

1. Copy `custom_components/device_access_control/` into your HA `config/custom_components/` directory
2. Copy `www/device_access_control/` into your HA `config/www/` directory
3. Restart Home Assistant

---

## Setup

1. Go to **Settings → Devices & Services → Add Integration**
2. Search for **Device Access Control**
3. Click through the setup (no configuration needed)
4. The **Device Access Control** panel appears in your sidebar (admin-only)

---

## How Rules Work

### Scope Types

| Scope | Targets | Example value |
|-------|---------|---------------|
| `entity` | A single entity | `light.kitchen_ceiling` |
| `domain` | All entities in a domain | `light`, `switch`, `climate` |
| `area` | All entities in a room | Area ID from HA area registry |
| `device` | All entities on a device | Device ID from HA device registry |
| `label` | All entities with a label | `restricted`, `kids-safe` |

### Actions

| Action | Effect |
|--------|--------|
| `allow` | Explicitly allow (useful to carve out exceptions from a deny policy) |
| `deny` | Block service calls; entity state may still be visible in raw state machine |
| `readonly` | User can see the entity's state but cannot call any write services |

### Priority (highest wins)

```
entity (100) > device (80) > area (60) > domain (40) > label (20) > default policy
```

If multiple rules match at the same specificity, the first one wins. Use the admin panel to manage ordering.

---

## Example Scenarios

### Kids Profile — No Locks or Alarms
```yaml
# Via service call in an automation
service: device_access_control.set_rule
data:
  user_id: "abc123"         # kids account user ID
  scope_type: domain
  scope_value: lock
  action: deny
  name: "Kids can't control locks"
```

### Guest Account — Read Only Everything
Set the default policy to `readonly`, then add `allow` rules for specific things guests can control (e.g. a guest room light).

### Teenager — Can Control Their Room Only
1. Set default policy to `deny`
2. Add an `allow` rule scoped to the teenager's bedroom area

---

## Services

### `device_access_control.set_rule`

| Field | Required | Description |
|-------|----------|-------------|
| `user_id` | ✅ | HA user ID |
| `scope_type` | ✅ | `entity`, `domain`, `area`, `device`, `label` |
| `scope_value` | ✅ | The target value for the scope |
| `action` | ✅ | `allow`, `deny`, `readonly` |
| `rule_id` | ❌ | Omit to create new; provide to update existing |
| `name` | ❌ | Friendly label shown in the panel |

### `device_access_control.delete_rule`

| Field | Required | Description |
|-------|----------|-------------|
| `rule_id` | ✅ | Rule ID to delete |

### `device_access_control.clear_user_rules`

| Field | Required | Description |
|-------|----------|-------------|
| `user_id` | ✅ | Delete all rules for this user |

---

## Finding User IDs

Go to **Settings → People → [User] → User ID** (at the bottom of the user page).

Or use Developer Tools → Template:
```yaml
{{ (states | map(attribute='context') | selectattr('user_id', 'defined') | map(attribute='user_id') | list) }}
```

Or call the WebSocket API: `device_access_control/get_users`

---

## Limitations

- Rules block **service calls** — the HA state machine itself is not filtered. A denied user who queries the raw WebSocket API could still read entity states. For full state hiding, combine with HA's built-in user permissions (Settings → People → Permissions).
- System-generated users and automations running as `system` bypass all rules.
- This integration uses service call interception. If another integration also monkey-patches `hass.services.async_call`, conflicts may arise.

---

## Architecture

```
custom_components/device_access_control/
├── __init__.py          # Integration setup & teardown
├── manifest.json        # Integration metadata
├── config_flow.py       # UI-based setup flow
├── const.py             # Constants
├── access_control.py    # Rules engine (evaluate_access)
├── middleware.py        # Service call interceptor
├── websocket_api.py     # WebSocket commands for the panel
├── service.py           # HA service definitions
├── panel.py             # Frontend panel registration
├── services.yaml        # Service documentation
└── strings.json         # UI strings

www/device_access_control/
└── panel.js             # Admin panel web component
```

---

## License

MIT
