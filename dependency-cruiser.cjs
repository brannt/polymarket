/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "domain-no-infrastructure",
      comment: "Domain models cannot import Next.js, SQLite, HTTP clients, or infrastructure.",
      severity: "error",
      from: {
        path: "^src/server/modules/.*/domain/"
      },
      to: {
        path: "(^src/server/db/|^src/server/modules/.*/infrastructure/|node_modules/(next|better-sqlite3))"
      }
    },
    {
      name: "application-no-concrete-infra",
      comment: "Application services cannot import concrete infrastructure implementations.",
      severity: "error",
      from: {
        path: "^src/server/modules/.*/application/"
      },
      to: {
        path: "^src/server/modules/.*/infrastructure/"
      }
    },
    {
      name: "api-routes-no-direct-sqlite",
      comment: "API route handlers cannot import SQLite repositories directly.",
      severity: "error",
      from: {
        path: "^src/app/api/"
      },
      to: {
        path: "^src/server/db/"
      }
    },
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
      name: "feature-no-cross-import",
      comment: "Features cannot import other features' private internals.",
      severity: "error",
      from: {
        path: "^src/features/([^/]+)/"
      },
      to: {
        path: "^src/features/([^/]+)/",
        pathNot: "^src/features/$1/"
      }
    },
    {
      name: "shared-must-stay-generic",
      comment: "Shared code must stay domain agnostic — no market-specific server imports.",
      severity: "error",
      from: {
        path: "^src/shared/"
      },
      to: {
        path: "^src/(features|server)/"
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
