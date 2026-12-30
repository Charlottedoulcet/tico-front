import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// `import { Add } from "@mui/icons-material"` loads all 10 000+ icon modules in every
// test file. Rewrite it to one import per icon, for tests only (the build tree-shakes).
const muiIconsDeepImports = {
  name: 'mui-icons-deep-imports',
  enforce: 'pre',
  transform(code, id) {
    if (id.includes('node_modules')) return
    return code.replace(
      /import\s*\{([^}]*)\}\s*from\s*['"]@mui\/icons-material['"];?/g,
      (_, names) => names.split(',').map((name) => name.trim()).filter(Boolean).map((name) => {
        const [icon, alias = icon] = name.split(/\s+as\s+/)
        return `import ${alias} from '@mui/icons-material/${icon}';`
      }).join(' '),
    )
  },
}

export default defineConfig({
  plugins: [muiIconsDeepImports, react({ jsxRuntime: 'automatic' })],
  test: {
    environment: "jsdom",
    globals: true,
    testTimeout: 15000,
    setupFiles: "./src/setupTests.js",
    environmentOptions: {
      jsdom: { url: "http://localhost" }
    },
    env: {
      VITE_API_URL: "http://localhost:8080"
    }
  }
})