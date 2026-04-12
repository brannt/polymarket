/** @type {import('dependency-cruiser').CruiseOptions} */
module.exports = {
  forbidden: [
    {
      name: "feature-to-server",
      comment: "UI features must not import server modules directly.",
      severity: "error",
      from: {
        path: "^src/features/"
      },
      to: {
        path: "^src/server/"
      }
    },
    {
      name: "shared-must-stay-generic",
      comment: "Shared code must stay domain agnostic.",
      severity: "error",
      from: {
        path: "^src/shared/"
      },
      to: {
        path: "^src/(features|server)/"
      }
    },
    {
      name: "app-pages-to-infrastructure",
      comment: "Route shells must not reach infrastructure directly.",
      severity: "error",
      from: {
        path: "^src/app/(?!api/)"
      },
      to: {
        path: "^src/server/.*/infrastructure/"
      }
    }
  ],
  options: {
    tsConfig: {
      fileName: "tsconfig.json"
    },
    includeOnly: "^src",
    doNotFollow: {
      path: "node_modules"
    },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"]
    }
  }
};
