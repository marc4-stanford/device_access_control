/**
 * Device Access Control — Lovelace Dashboard Strategy
 *
 * Automatically generates a dashboard that only shows entities
 * the current user is allowed to see, based on DAC rules.
 *
 * Usage in dashboard YAML:
 *
 *   strategy:
 *     type: custom:dac-strategy
 *
 * Or with options:
 *
 *   strategy:
 *     type: custom:dac-strategy
 *     options:
 *       group_by: area        # area | domain | none
 *       show_readonly: true   # show read-only entities (greyed out)
 *       hide_denied: true     # hide denied entities entirely (default true)
 */

const STRATEGY_NAME = "dac-strategy";

class DacDashboardStrategy {
  static async generate(config, hass) {
    const options = config?.options ?? {};
    const groupBy = options.group_by ?? "area";
    const showReadonly = options.show_readonly !== false;
    const hideDenied = options.hide_denied !== false;

    // Fetch all entities and rules from the DAC websocket API
    const [entitiesRes, configRes] = await Promise.all([
      hass.connection.sendMessagePromise({ type: "device_access_control/get_entities" }),
      hass.connection.sendMessagePromise({ type: "device_access_control/get_config" }),
    ]).catch(() => [{ entities: [], areas: [], domains: [] }, { rules: {}, default_policy: "allow" }]);

    const rules = configRes?.rules ?? {};
    const defaultPolicy = configRes?.default_policy ?? "allow";
    const allEntities = entitiesRes?.entities ?? [];
    const areas = entitiesRes?.areas ?? [];

    // Check access for each entity for the current user
    const userId = hass.user?.id;
    const isAdmin = hass.user?.is_admin;

    const entityAccess = {};
    for (const entity of allEntities) {
      if (isAdmin) {
        entityAccess[entity.entity_id] = "allow";
        continue;
      }
      entityAccess[entity.entity_id] = evaluateAccess(
        userId, entity, rules, defaultPolicy
      );
    }

    // Filter entities based on access
    const visibleEntities = allEntities.filter(e => {
      const access = entityAccess[e.entity_id];
      if (access === "deny" && hideDenied) return false;
      if (access === "readonly" && !showReadonly) return false;
      return true;
    });

    // Build views
    const views = [];

    if (groupBy === "area") {
      // One view per area + ungrouped
      const areaMap = {};
      const noArea = [];

      for (const entity of visibleEntities) {
        if (entity.area_id) {
          (areaMap[entity.area_id] = areaMap[entity.area_id] || []).push(entity);
        } else {
          noArea.push(entity);
        }
      }

      for (const area of areas) {
        const areaEntities = areaMap[area.id] ?? [];
        if (areaEntities.length === 0) continue;
        views.push({
          title: area.name,
          path: `area_${area.id}`,
          icon: "mdi:home-floor-1",
          cards: buildCards(areaEntities, entityAccess),
        });
      }

      if (noArea.length > 0) {
        views.push({
          title: "Other",
          path: "other",
          icon: "mdi:dots-horizontal",
          cards: buildCards(noArea, entityAccess),
        });
      }

    } else if (groupBy === "domain") {
      const domainMap = {};
      for (const entity of visibleEntities) {
        const d = entity.domain;
        (domainMap[d] = domainMap[d] || []).push(entity);
      }
      for (const [domain, entities] of Object.entries(domainMap).sort()) {
        views.push({
          title: capitalize(domain),
          path: `domain_${domain}`,
          icon: domainIcon(domain),
          cards: buildCards(entities, entityAccess),
        });
      }

    } else {
      // No grouping — single view
      views.push({
        title: "Home",
        path: "home",
        icon: "mdi:home",
        cards: buildCards(visibleEntities, entityAccess),
      });
    }

    if (views.length === 0) {
      views.push({
        title: "Home",
        path: "home",
        cards: [{
          type: "markdown",
          content: "## No accessible devices\n\nYou don't have access to any devices on this dashboard.",
        }],
      });
    }

    return { views };
  }
}


class DacViewStrategy {
  static async generate(config, hass) {
    // Can be used for per-view strategies if needed
    return { cards: [] };
  }
}


// ------------------------------------------------------------------
// Access evaluation (mirrors Python logic, client-side)
// ------------------------------------------------------------------
function evaluateAccess(userId, entity, rules, defaultPolicy) {
  if (!userId) return defaultPolicy;

  const candidates = [];

  for (const rule of Object.values(rules)) {
    if (rule.user_id !== userId) continue;

    let specificity = 0;
    let matched = false;

    switch (rule.scope_type) {
      case "entity":
        if (rule.scope_value === entity.entity_id) { matched = true; specificity = 100; }
        break;
      case "device":
        if (rule.scope_value === entity.device_id) { matched = true; specificity = 80; }
        break;
      case "area":
        if (rule.scope_value === entity.area_id) { matched = true; specificity = 60; }
        break;
      case "domain":
        if (rule.scope_value === entity.domain) { matched = true; specificity = 40; }
        break;
      case "label":
        if ((entity.labels || []).includes(rule.scope_value)) { matched = true; specificity = 20; }
        break;
    }

    if (matched) candidates.push({ specificity, action: rule.action });
  }

  if (candidates.length === 0) return defaultPolicy;
  candidates.sort((a, b) => b.specificity - a.specificity);
  return candidates[0].action;
}


// ------------------------------------------------------------------
// Card builders
// ------------------------------------------------------------------
function buildCards(entities, entityAccess) {
  return entities.map(entity => {
    const access = entityAccess[entity.entity_id];
    const isReadonly = access === "readonly";

    // Pick card type by domain
    const card = {
      type: cardTypeForDomain(entity.domain),
      entity: entity.entity_id,
      name: entity.name,
    };

    // For readonly entities — wrap in a custom card style or use tile with tap_action: none
    if (isReadonly) {
      return {
        type: "tile",
        entity: entity.entity_id,
        name: `${entity.name} (view only)`,
        tap_action: { action: "none" },
        hold_action: { action: "none" },
        double_tap_action: { action: "none" },
      };
    }

    return card;
  });
}

function cardTypeForDomain(domain) {
  const map = {
    light: "tile",
    switch: "tile",
    cover: "tile",
    climate: "tile",
    lock: "tile",
    media_player: "media-control",
    camera: "picture-entity",
    sensor: "sensor",
    binary_sensor: "entity",
    alarm_control_panel: "alarm-panel",
    vacuum: "tile",
    fan: "tile",
    humidifier: "tile",
    input_boolean: "tile",
    input_number: "entity",
    input_select: "entity",
    input_text: "entity",
    automation: "tile",
    script: "tile",
    scene: "scene",
  };
  return map[domain] ?? "tile";
}

function domainIcon(domain) {
  const map = {
    light: "mdi:lightbulb",
    switch: "mdi:toggle-switch",
    cover: "mdi:window-shutter",
    climate: "mdi:thermostat",
    lock: "mdi:lock",
    media_player: "mdi:play-circle",
    camera: "mdi:camera",
    sensor: "mdi:chart-line",
    binary_sensor: "mdi:motion-sensor",
    alarm_control_panel: "mdi:shield-home",
    vacuum: "mdi:robot-vacuum",
    fan: "mdi:fan",
    automation: "mdi:robot",
    script: "mdi:script-text",
  };
  return map[domain] ?? "mdi:devices";
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, " ");
}


// ------------------------------------------------------------------
// Register with Lovelace
// ------------------------------------------------------------------
window.customCards = window.customCards || [];
window.customCards.push({
  type: STRATEGY_NAME,
  name: "DAC Strategy",
  description: "Auto-generates a dashboard filtered by Device Access Control rules",
});

customElements.define(
  `ll-strategy-dashboard-${STRATEGY_NAME}`,
  class extends HTMLElement {
    static async generate(config, hass) {
      return DacDashboardStrategy.generate(config, hass);
    }
  }
);

customElements.define(
  `ll-strategy-view-${STRATEGY_NAME}`,
  class extends HTMLElement {
    static async generate(config, hass) {
      return DacViewStrategy.generate(config, hass);
    }
  }
);

console.info(
  "%c DAC-STRATEGY %c Loaded ",
  "background:#1a73e8;color:#fff;padding:2px 6px;border-radius:4px 0 0 4px;font-weight:600",
  "background:#eee;color:#333;padding:2px 6px;border-radius:0 4px 4px 0",
);
